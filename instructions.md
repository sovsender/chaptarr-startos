# Chaptarr

## Documentation

- [Inside Chaptarr](https://wiki.chaptarr.com/inside-chaptarr/*) — every page and settings screen of Chaptarr explained
- [Setup walkthrough](https://wiki.chaptarr.com/setup-walkthrough/*) — upstream's guide to first setup: root folders, profiles, indexers and download clients
- [FAQ](https://wiki.chaptarr.com/faq/*) — common questions about matching, importing and metadata

## What you get on StartOS

- The Chaptarr web interface, behind a login that is set up for you.
- Optional managed qBittorrent and NZBGet download clients on this server, with connection details kept up to date for you.
- Your audiobook and eBook libraries kept on StartOS shared volumes, where other services such as Audiobookshelf or Kavita, and other devices, can read them.
- Chaptarr's settings, history and library database in StartOS backups. The book files are backed up with the shared volume that holds them.

## Getting set up

1. Run **Set Admin Password** and save the username and password it shows.
2. In StartOS, open **System → Shared Volumes** and create a volume for your books, or pick one you already have. Give Chaptarr **Read/write** access to it, either there or on this service's **Shared Volumes** tab.
3. If you use qBittorrent or NZBGet, give it **Read/write** access to the same volume, then run its **Set Download Location** action and choose that volume. Chaptarr can only import downloads it can see, and moves them fastest when they are on the same volume as your library.
4. Run **Connect qBittorrent**, **Connect NZBGet**, or both. If you use NZBGet, add a category named `chaptarr` in NZBGet under **Settings → Categories**, then save and reload NZBGet; Chaptarr's NZBGet test fails with "Category does not exist" until you do.
5. Start Chaptarr, open the Web UI, and sign in.
6. On the shared volume, create folders for your books, such as `audiobooks` and `ebooks`.
7. In Chaptarr, go to **Settings → Media Management → Root Folders** and add `/mnt/volumes/<volume name>/audiobooks` as an audiobook root folder and `/mnt/volumes/<volume name>/ebooks` as an eBook root folder.
8. Add your indexers under **Settings → Indexers**.
9. Add authors or books with **Add New**.

## Using Chaptarr

- **Reset Admin Password** generates a new password and restarts Chaptarr. The old password stops working.
- **Connect qBittorrent** / **Disconnect qBittorrent** adds qBittorrent as a download client, or removes Chaptarr's `qBittorrent (StartOS)` download client. The connection follows qBittorrent automatically.
- **Connect NZBGet** / **Disconnect NZBGet** does the same for `NZBGet (StartOS)`. Its login follows NZBGet automatically, including after an admin-password reset.
- Downloads are filed under the `chaptarr` category in both clients. If you change it in Chaptarr, change it in the download client too.
- Chaptarr's login is managed by StartOS: changing the username or authentication method in Chaptarr's settings is undone on the next restart. Use **Reset Admin Password** instead.
- Update Chaptarr by updating the service in StartOS. Chaptarr's own **System → Updates** page can show a newer release before the service update arrives; it cannot install it.
- Chaptarr needs internet access to look up authors and books.

Chaptarr contacts your indexers and Chaptarr's metadata server itself, so they see your server's address. If you publish Chaptarr through a tunnel to keep your home IP private, send its outbound traffic through that tunnel too. If you use a tunnel for another reason, there is nothing to change.

## Shared volumes

- **Each service needs its own access.** Chaptarr only imports downloads from a volume it has been given itself.
- **Giving, changing, renaming or removing access restarts Chaptarr**, which takes a few seconds.
- **If a volume is offline** — an unplugged drive, a network share that is down — Chaptarr keeps running, and the **Shared Volumes** health check names what is missing.
- **Renaming a volume moves its folder** from `/mnt/volumes/<old name>` to `/mnt/volumes/<new name>`, and Chaptarr does not follow it. Add the root folders again at the new path, point the affected authors at it (choose **No** if Chaptarr offers to move files), then remove the old root folders.
- **Chaptarr shows a "mounted read-only" error** under **System → Status** even with read/write access. With read/write access it is a false alarm; read-only access really does prevent writes.
- **Back the volume up separately.** A backup of Chaptarr does not include the files on a shared volume; select the volume itself when you create a StartOS backup.
