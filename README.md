<p align="center">
  <img src="icon.png" alt="Chaptarr Logo" width="21%">
</p>

# Chaptarr on StartOS

> Everything not listed in this document should behave the same as upstream Chaptarr.
> If a feature, setting, or behavior is not mentioned here, the upstream
> documentation is accurate and fully applicable — see the Documentation section of
> `instructions.md` for links.

[Chaptarr](https://github.com/Chaptarr/chaptarr) is a Readarr fork that manages audiobooks and eBooks in one instance: it watches for the books you want, sends releases to a download client, and imports the finished files into a library. This package owns Chaptarr's API key and admin login, closes the open first-run UI, manages optional connections to Prowlarr, Audiobookshelf, qBittorrent and NZBGet, and keeps the library on StartOS shared volumes.

- **Upstream repo:** <https://github.com/Chaptarr/chaptarr>
- **Wrapper repo:** <https://github.com/sovsender/chaptarr-startos>

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

The Dockerfile uses upstream’s Docker Hub image and entrypoint. It replaces only the managed `Chaptarr.Mono` assembly and its debug symbols, built from the matching `upstream` submodule. Run `git submodule update --init` before building.

StartOS mounts a shared volume over a read-only placeholder. The patch in `patches/visible-mounts.patch` uses Linux mount IDs and parent IDs from `/proc/self/mountinfo` to skip covered mounts at the same path. It reads the visible mount’s own flags, so a read-only grant still triggers Chaptarr’s author-path check. The upstream `/proc/mounts` parser remains the fallback.

| Property      | Value                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| Image         | `chaptarr/chaptarr`                                                                                    |
| Architectures | x86_64, aarch64                                                                                        |
| Command       | The image's `/entrypoint.sh` and default command (`dotnet /app/Chaptarr.dll -nobrowser -data=/config`) |
| Environment   | `PUID=1000`, `PGID=1000`, `TZ=Etc/UTC`                                                                 |

| Subcontainer   | Purpose                                       |
| -------------- | --------------------------------------------- |
| `chaptarr-sub` | The `primary` daemon — the one to `attach` to |

The entrypoint starts as root, uses UID and GID 1000, fixes the owner of `/config` itself and of Chaptarr's databases, `logs/`, `MediaCover/` and `Backups/`, then drops to that user with `gosu`. It does not touch `config.xml`, which the package writes as root on every start, so the `chown` oneshot hands it to uid 1000 before `primary` starts; without it Chaptarr exits with "does not have access to config file". ffmpeg, ffprobe and m4b-tool ship in the image. Chaptarr is updated by updating the package. Its own updater reports `builtIn`, and resets an `UpdateMechanism` set in `config.xml` back to that on every start, because the image declares nothing else; it has nothing to install, since upstream publishes no update packages and lists every release as not installable.

The `reconcile` oneshot runs in the package's JavaScript context once `primary` is ready, on every start, against Chaptarr's API on `127.0.0.1:8789` with the stored API key:

- **Login.** If the stored password no longer logs in, it reads `GET /api/v1/config/host` and `PUT`s it back with Forms authentication, authentication required, username `admin` and the stored password, so a credential changed in Chaptarr's settings is reverted at the next start.
- **qBittorrent download client.** While qBittorrent is connected, it creates or updates a QBittorrent download client named `qBittorrent (StartOS)` at qBittorrent's bridge address, authenticating with qBittorrent's Web API key and no username or password, and records its id in `store.json` as `qbittorrentClientId`. It finds that client by the recorded id, or by name when no id was recorded. Creation sets the audiobook and eBook categories to `chaptarr`; later category changes are yours. Disconnected, it deletes that one client. A new client is created disabled and then enabled with `forceSave`, because Chaptarr tests an enabled client on create even with `forceSave`.
- **NZBGet download client.** The shared `reconcileArrDownloadClient` primitive, imported from `nzbget-startos`, manages `NZBGet (StartOS)` the same way, using NZBGet's restricted username and password, never its admin password, and tracks it as `nzbgetClientId`. Creation sets both categories to `chaptarr`. **NZBGet does not define that category out of the box**, and Chaptarr's connection test fails with "Category does not exist" until it is added in NZBGet (see `instructions.md`).

Two independent oneshots, `sync-audiobookshelf` and `sync-prowlarr`, run as soon as the API is ready. Each retries on failure without blocking the other.

- **Audiobookshelf.** The package creates an `AudioBookShelf` notification with import, upgrade, rename and book-file deletion events. Subsequent starts update its bridge address and API key while preserving library mappings and event choices. Chaptarr tests the connection on creation and requires an existing library.
- **Prowlarr.** Chaptarr reads `/api/v1/indexer` and `/api/v1/appprofile` on startup. Each enabled book indexer gets a Torznab or Newznab entry pointing to the Prowlarr bridge at `/<id>/api`. It uses audiobook (3030) and ebook (7020) categories, falling back to general books (7000) when 7020 is absent. The package applies Prowlarr’s priority and RSS and search settings. New entries are created disabled, recorded, then updated with `forceSave` so an offline indexer does not block other feeds. After enabling feeds the package requests a health refresh to clear stale startup warnings. An unsuccessful catalog request leaves existing entries intact. The next successful sync removes managed entries whose sources are disabled, removed or no longer eligible.

## Volume and Data Layout

Two volumes of its own, plus every shared volume granted to it and a read-only mount of each connected and installed dependency's `public` volume.

| Volume                    | Mount Point           | Purpose                                                                                                      |
| ------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `main`                    | `/config`             | `config.xml`, `chaptarr.db`, `logs.db`, `cache.db`, `staging.db`, `asp/`, `MediaCover/`, `logs/`, `Backups/` |
| `startos`                 | not mounted           | `store.json`                                                                                                 |
| shared volumes            | `/mnt/volumes/<name>` | Book library and downloads; every shared volume granted to Chaptarr, read-write or read-only as granted      |
| `qbittorrent` `public`    | `/mnt/qbittorrent`    | Read-only while connected and installed; qBittorrent's `api-key`                                             |
| `nzbget` `public`         | `/mnt/nzbget`         | Read-only while connected and installed; NZBGet's restricted username/password in `credentials.json`         |
| `prowlarr` `public`       | `/mnt/prowlarr`       | Read-only Prowlarr API key                                                                                   |
| `audiobookshelf` `public` | `/mnt/audiobookshelf` | Read-only service integration API key                                                                        |

**The shared-volume mount point is a contract with qBittorrent and NZBGet.** Both mount their own grants at `/mnt/volumes/<volume name>`, so a path either reports for a finished download is the path Chaptarr sees: no remote path mapping is needed, and a root folder on the same volume as the download lets Chaptarr hardlink instead of copy. Grants do not pass through a dependency, so Chaptarr and the download client each need their own access to a volume. A volume that is offline at start leaves an empty read-only folder in its place and fails the Shared Volumes check; Chaptarr runs, and root folders on it show as missing until it is back.

**A rename moves the mount point, and nothing follows it.** Renaming a shared volume mounts it at the new name on the next start, while Chaptarr's root folders and author paths still name the old one. The repair is manual (see `instructions.md`).

## File Models

Two models.

| File         | Format | Modelled                | Written by                                           |
| ------------ | ------ | ----------------------- | ---------------------------------------------------- |
| `store.json` | JSON   | Yes — `FileHelper.json` | Install init (`apiKey`), the actions, `reconcile`    |
| `config.xml` | XML    | Yes — `FileHelper.xml`  | `setupMain` on every start, before Chaptarr launches |

| `store.json` key               | Set by                 | Notes                                                       |
| ------------------------------ | ---------------------- | ----------------------------------------------------------- |
| `apiKey`                       | Install                | 32 hex characters                                           |
| `adminPassword`                | Set Admin Password     | Plaintext, because Chaptarr's API takes the password itself |
| `qbittorrentConnected`         | Connect qBittorrent    | Whether qBittorrent is connected                            |
| `qbittorrentClientId`          | `reconcile`            | Chaptarr's id for `qBittorrent (StartOS)`                   |
| `nzbgetConnected`              | Connect NZBGet         | Whether NZBGet is connected                                 |
| `nzbgetClientId`               | `reconcile`            | Chaptarr's id for `NZBGet (StartOS)`                        |
| `prowlarrConnected`            | Connect Prowlarr       | Whether to sync book indexers                               |
| `prowlarrIndexers`             | `sync-prowlarr`        | Prowlarr indexer ID to Chaptarr indexer ID                  |
| `audiobookshelfConnected`      | Connect Audiobookshelf | Whether to manage the notification                          |
| `audiobookshelfNotificationId` | `sync-audiobookshelf`  | Chaptarr notification ID                                    |

`config.xml` is Chaptarr's own file and Chaptarr rewrites it whenever settings are saved. The package merges only these keys, on every start:

| Key                      | Value                 |
| ------------------------ | --------------------- |
| `ApiKey`                 | `store.json` `apiKey` |
| `AuthenticationMethod`   | `Forms`               |
| `AuthenticationRequired` | `Enabled`             |
| `BindAddress`            | `*`                   |
| `Port`                   | `8789`                |
| `UrlBase`                | empty                 |
| `LaunchBrowser`          | `False`               |

**Writing these before Chaptarr's first boot closes the first-run UI.** Out of the box Chaptarr starts with authentication method `None`. With Forms authentication and no user yet, every request goes to a login page nobody can pass until `reconcile` creates the user, and Chaptarr does not start at all until Set Admin Password has run.

**`AuthenticationRequired=Enabled` is forced because every proxied request comes from a private address.** Chaptarr's "disabled for local addresses" option would otherwise open the UI to anyone who can reach the interface. `AllowedHosts` is left empty, which Chaptarr treats as any host; it does not warn about that while authentication is on. Chaptarr trusts `X-Forwarded-*` headers from private ranges on its own, which covers the StartOS proxy.

Everything else in `config.xml`, and every setting in the UI, is yours. Regenerating the API key in the UI does not stick: the next start restores the stored one.

## Dependencies

All four dependencies are optional.

| Dependency       | Kind                                                  | Declared while              |
| ---------------- | ----------------------------------------------------- | --------------------------- |
| `qbittorrent`    | `running`, health check `primary`                     | qBittorrent is connected    |
| `nzbget`         | `running`, health check `primary`                     | NZBGet is connected         |
| `prowlarr`       | `running`, health check `primary`                     | Prowlarr is connected       |
| `audiobookshelf` | `running`, health checks `primary` and `integrations` | Audiobookshelf is connected |

The package watches both bridge addresses and API key files. A missing address or key preserves existing records. Explicit disconnection removes the records tracked by ID. Chaptarr stores credentials in its database, so protect service backups accordingly.

qBittorrent's bridge address is resolved with `getBridgeAddress` from the host id and internal port exported by `qbittorrent-startos`; a change to it restarts Chaptarr, which re-points the download client. The key is read from `/mnt/qbittorrent/api-key` and watched the same way, so when qBittorrent's key changes Chaptarr restarts and `reconcile` updates the client. While qBittorrent is uninstalled its address resolves to nothing, so Chaptarr mounts nothing of it, starts normally and leaves the client as it is.

NZBGet's bridge address is resolved through its exported `uiHostId` and `uiPort` in the same way. Only username and password in `/mnt/nzbget/credentials.json` are watched: a change restarts Chaptarr and updates the managed client. While NZBGet is uninstalled, its volume is not mounted and the existing client remains unchanged.

## Network Access and Interfaces

One HTTP interface, serving both the web UI and the API.

| Interface | Id   | Type | Port | Masked | Description                        |
| --------- | ---- | ---- | ---- | ------ | ---------------------------------- |
| Web UI    | `ui` | ui   | 8789 | No     | The Chaptarr web interface and API |

The API is under `/api/v1` and takes the `X-Api-Key` header; the web UI uses a session cookie.

Chaptarr needs the internet. Author and book metadata come from Chaptarr's hosted metadata server (`api2.chaptarr.com`), so adding or refreshing authors fails without it, and it checks `services.chaptarr.com` for updates. It sends no analytics or crash reports.

## Installation and First-Run Flow

Install generates the API key and raises a critical Set Admin Password task. Chaptarr does not start until it has run. On every start, `setupMain` merges `config.xml`, then `reconcile` applies the admin login. Set up root folders and profiles in Chaptarr. Indexers can be entered manually or synced from Prowlarr.

## Actions

Five actions, all available whether or not Chaptarr is running. Each writes `store.json`, and the restart that triggers applies it.

### Set Admin Password / Reset Admin Password

- **When:** once at setup; again to rotate the password.
- **What it changes:** `adminPassword` in `store.json`; `reconcile` applies it to Chaptarr on the restart.
- **Cost:** seconds, then a restart.
- **Repeat safety:** safe; each run replaces the password, the old one stops working, and StartOS asks for confirmation once a password exists.
- **Outputs:** username `admin` and the password, masked and copyable.

### Connect qBittorrent / Disconnect qBittorrent

- **When:** once, to connect; again to disconnect. Nothing to redo when qBittorrent's key changes.
- **What it changes:** toggles `qbittorrentConnected` in `store.json`, which declares the dependency, mounts qBittorrent's `public` volume while qBittorrent is installed, and has `reconcile` create or delete the managed client. StartOS asks for confirmation before disconnecting.
- **Cost:** a restart.
- **Repeat safety:** each run reverses the selection; connecting again reuses the one package-managed client.

### Connect NZBGet / Disconnect NZBGet

- **When:** once to connect, again to disconnect. No reconnection is needed after NZBGet's admin password changes.
- **What it changes:** toggles `nzbgetConnected` in `store.json`, which declares the dependency, mounts NZBGet's `public` volume while connected and installed, and has `reconcile` create, update or delete `NZBGet (StartOS)`.
- **Cost:** a restart.
- **Repeat safety:** each run reverses the selection. Disconnecting leaves qBittorrent and clients you added yourself untouched.

### Connect Prowlarr / Disconnect Prowlarr

Toggles indexer sync and restarts Chaptarr. Restart Chaptarr after changing sources in Prowlarr. Disconnecting removes the managed indexers from Chaptarr and leaves Prowlarr unchanged.

### Connect Audiobookshelf / Disconnect Audiobookshelf

Toggles a managed notification and restarts Chaptarr. Choose the root-to-library mappings in **Settings → Connect**. Chaptarr sends the path relative to its root, which Audiobookshelf resolves under the mapped folder. Use matching roots for targeted updates. With a shared parent library, disable the watcher in that library’s settings to use Chaptarr’s full scan fallback. A server-wide watcher setting alone does not advertise this to Chaptarr. Disconnecting removes the notification including those mappings. It leaves Audiobookshelf’s other integrations enabled.

## Tasks

| Task                 | Raised when                                         | Severity | Cleared by                            |
| -------------------- | --------------------------------------------------- | -------- | ------------------------------------- |
| Set Admin Password   | No password in `store.json`                         | critical | Running the action                    |
| Service Integrations | Audiobookshelf connected without credential sharing | critical | Enable integrations in Audiobookshelf |

## Health Checks

| Check          | Probes                                                              | Failure means                                                                                                         |
| -------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Web Interface  | `GET /ping` on port 8789                                            | Chaptarr is starting, migrating its database, or has crashed                                                          |
| Shared Volumes | Whether any shared volume is granted, and each one mounted at start | No volume is granted yet (Chaptarr has nowhere to keep books), or a granted volume is offline; the message says which |

`/ping` answers without authentication. Check the service log for errors from the individual oneshots. The web check only probes the web server.

## Backups and Restore

The `startos` and `main` volumes, excluding `MediaCover/` (cover cache, re-downloaded), `logs/`, `logs.db*`, `cache.db*` (metadata cache), `staging.db*` (the import queue, which upstream's own backups also leave out; the next library scan rechecks files), `Backups/` (Chaptarr's own scheduled database copies), and the `*.pid` and `*.lock` files. Chaptarr is stopped during the backup, so `chaptarr.db` is copied quiescent.

The book files live on shared volumes and are backed up with them, not with this service: a shared volume is its own item in a StartOS backup, and a restored one is a new volume that has to be granted again. A restore brings back the library database, settings, download clients, the API key and the admin password.

## Limitations and Differences

1. **Authentication cannot be turned off.** The package always applies Forms login with user `admin` on start; a different username or method set in the UI is reverted.
2. **The API key is fixed by the package.** Regenerating it in the UI lasts only until the next start.
3. **Library storage is shared volumes only.** Chaptarr's own volume holds only its configuration and database.
4. **Renaming a shared volume is not followed.** Root folders and author paths keep the old name until fixed by hand.
5. **Prowlarr sync runs at startup.** No Readarr application is registered in Prowlarr. Use **Settings → Indexers** in Chaptarr to test the feeds.
6. **The `qBittorrent (StartOS)` and `NZBGet (StartOS)` clients' name, enabled state, host, port, SSL, username and password, and qBittorrent's API key, are reset on every start.** Other settings, including categories, remain user-owned.
7. **SQLite only.** Chaptarr's optional PostgreSQL backend is not offered.
8. **Audiobookshelf requires setup.** Create a library first, enable Service Integrations and configure the mappings in Chaptarr.
9. **System → Updates announces upstream releases, pre-releases included.** The image reports branch `develop`, the only branch this Chaptarr release accepts, and its updater has nothing to install; the service is updated through StartOS.
10. **Chaptarr is beta upstream.** Its own README says so; keep its recycling bin on.

---

## Quick Reference for AI Consumers

```yaml
package_id: 'chaptarr'
image: 'chaptarr/chaptarr with patched Chaptarr.Mono'
architectures: [x86_64, aarch64]
subcontainers: [chaptarr-sub]
volumes:
  main: '/config'
  startos: 'store.json (not mounted)'
dependency_mounts:
  prowlarr: '/mnt/prowlarr (public, read-only)'
  audiobookshelf: '/mnt/audiobookshelf (public, read-only)'
  qbittorrent: '/mnt/qbittorrent (public, read-only)'
  nzbget: '/mnt/nzbget (public, read-only)'
shared_volumes: '/mnt/volumes/<name>, every granted one, read-write or read-only as granted'
file_models: [store.json, config.xml]
startos_managed_env_vars: [PUID, PGID, TZ]
dependencies:
  - { id: prowlarr, kind: running, optional: true }
  - { id: audiobookshelf, kind: running, optional: true }
  - { id: qbittorrent, kind: running, optional: true }
  - { id: nzbget, kind: running, optional: true }
interfaces:
  ui: { host_id: ui, port: 8789, type: ui, protocol: http }
actions:
  [
    set-admin-password,
    connect-qbittorrent,
    connect-nzbget,
    connect-prowlarr,
    connect-audiobookshelf,
  ]
tasks:
  - { action: audiobookshelf:service-integrations, severity: critical }
  - { action: set-admin-password, severity: critical }
health_checks: [primary, shared-volumes]
oneshots: [chown, reconcile, sync-prowlarr, sync-audiobookshelf]
api_key: 'store.json apiKey (startos volume); enforced into config.xml ApiKey on every start'
api: '/api/v1, X-Api-Key header'
```
