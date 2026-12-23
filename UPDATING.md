# Updating the upstream version

The application is upstream's own image `chaptarr/chaptarr` on Docker Hub, pinned by its version tag. Upstream publishes the same version as a GitHub release of [Chaptarr/chaptarr](https://github.com/Chaptarr/chaptarr); releases marked pre-release come from its `develop` channel.

## Determining the upstream version

The image tag in `Dockerfile` must match the `upstream` submodule tag. The latest stable release, and the image tags:

```bash
gh release list -R Chaptarr/chaptarr --exclude-pre-releases --limit 1
curl -s "https://hub.docker.com/v2/repositories/chaptarr/chaptarr/tags?page_size=20" | jq -r '.results[] | "\(.name) \(.digest)"'
```

Bump only to a stable (non-pre-release) version, using its bare version tag (`X.Y.Z`, never `latest`, `main` or `develop`). Confirm the tag lists both `amd64` and `arm64`, and that its digest is the one `main` points at. Read the release notes for changes to `/api/v1/config/host`, `/api/v1/downloadclient` or the `QBittorrent` and `Nzbget` client fields (`audiobookCategory`, `ebookCategory`, `apiKey`), which `startos/utils.ts` uses.

## Applying the bump

Update the final `FROM chaptarr/chaptarr:<X.Y.Z>` in `Dockerfile`. Check out the matching upstream tag and verify the patch.

```bash
git submodule update --init
git -C upstream fetch --tags
git -C upstream checkout vX.Y.Z
git -C upstream apply --check ../patches/visible-mounts.patch
git add upstream
```

Check the .NET SDK against upstream’s target framework. Retire the patch and custom assembly build when upstream selects the visible mount for stacked paths. Verify both read-only and writable grants with an author on a shared volume. Recheck the `/api/v1/indexer` and `/api/v1/notification` schemas against `startos/integrations.ts`.

Set `version` to `<X.Y.Z>:0` in `startos/versions/current.ts`, with `releaseNotes` in all five locales.

## Releasing

Push `master` with the bumped `version`. The **Tag and Release** workflow publishes any `version` the registry in `REFERENCE_REGISTRY` does not have yet; a push that keeps the version publishes nothing. Keep `version` a quoted string literal, because the workflow reads it from the file's text.
