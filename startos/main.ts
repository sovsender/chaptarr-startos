import {
  reconcileAudiobookshelf,
  reconcileProwlarr,
  Connection,
} from './integrations'
import { manifest as prowlarrManifest } from 'prowlarr-startos/startos/manifest'
import {
  uiHostId as prowlarrHostId,
  uiPort as prowlarrPort,
} from 'prowlarr-startos/startos/utils'
import { manifest as audiobookshelfManifest } from 'audiobookshelf-startos/startos/manifest'
import {
  publicApiKeyFile,
  uiPort as audiobookshelfPort,
} from 'audiobookshelf-startos/startos/utils'
import { FileHelper } from '@start9labs/start-sdk'
import { credentialsShape } from 'nzbget-startos/startos/fileModels/credentials'
import { manifest as nzbgetManifest } from 'nzbget-startos/startos/manifest'
import {
  uiHostId as nzbgetHostId,
  uiPort as nzbgetPort,
} from 'nzbget-startos/startos/utils'
import { manifest as qbittorrentManifest } from 'qbittorrent-startos/startos/manifest'
import {
  uiHostId as qbittorrentHostId,
  uiPort as qbittorrentPort,
} from 'qbittorrent-startos/startos/utils'
import { configXml } from './fileModels/config.xml'
import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'
import { sdk } from './sdk'
import {
  api,
  nzbgetMountpoint,
  qbittorrentMountpoint,
  reconcile,
  SharedVolume,
  sharedVolumePath,
  uiPort,
} from './utils'

export const main = sdk.setupMain(async ({ effects }) => {
  console.info(i18n('Starting Chaptarr!'))

  const store = await storeJson
    .read((s) => ({
      apiKey: s.apiKey,
      adminPassword: s.adminPassword,
      prowlarrConnected: s.prowlarrConnected,
      audiobookshelfConnected: s.audiobookshelfConnected,
      qbittorrentConnected: s.qbittorrentConnected,
      nzbgetConnected: s.nzbgetConnected,
    }))
    .const(effects)
  if (!store?.apiKey) throw new Error('store.json has no API key')

  await configXml.merge(effects, {
    Config: {
      ApiKey: store.apiKey,
      AuthenticationMethod: 'Forms',
      AuthenticationRequired: 'Enabled',
      BindAddress: '*',
      Port: String(uiPort),
      UrlBase: '',
      LaunchBrowser: 'False',
    },
  })

  const prowlarrAddress = store.prowlarrConnected
    ? await sdk.host
        .getBridgeAddress(effects, {
          packageId: 'prowlarr',
          hostId: prowlarrHostId,
          internalPort: prowlarrPort,
          ssl: false,
        })
        .const()
    : null
  const audiobookshelfAddress = store.audiobookshelfConnected
    ? await sdk.host
        .getBridgeAddress(effects, {
          packageId: 'audiobookshelf',
          hostId: 'ui-multi',
          internalPort: audiobookshelfPort,
          ssl: false,
        })
        .const()
    : null

  const qbittorrentAddress = store.qbittorrentConnected
    ? await sdk.host
        .getBridgeAddress(effects, {
          packageId: 'qbittorrent',
          hostId: qbittorrentHostId,
          internalPort: qbittorrentPort,
          ssl: false,
        })
        .const()
    : null

  const nzbgetAddress = store.nzbgetConnected
    ? await sdk.host
        .getBridgeAddress(effects, {
          packageId: 'nzbget',
          hostId: nzbgetHostId,
          internalPort: nzbgetPort,
          ssl: false,
        })
        .const()
    : null

  let mounts = sdk.Mounts.of().mountVolume({
    volume: sdk.volumes.main,
    subpath: null,
    mountpoint: '/config',
    readonly: false,
  })

  // The address is null while the client is uninstalled, when its volume can't be mounted.
  if (qbittorrentAddress)
    mounts = mounts.mountDependency<typeof qbittorrentManifest>({
      dependencyId: 'qbittorrent',
      volumeId: 'public',
      subpath: null,
      mountpoint: qbittorrentMountpoint,
      readonly: true,
    })

  if (nzbgetAddress)
    mounts = mounts.mountDependency<typeof nzbgetManifest>({
      dependencyId: 'nzbget',
      volumeId: 'public',
      subpath: null,
      mountpoint: nzbgetMountpoint,
      readonly: true,
    })

  if (prowlarrAddress)
    mounts = mounts.mountDependency<typeof prowlarrManifest>({
      dependencyId: 'prowlarr',
      volumeId: 'public',
      subpath: null,
      mountpoint: '/mnt/prowlarr',
      readonly: true,
    })
  if (audiobookshelfAddress)
    mounts = mounts.mountDependency<typeof audiobookshelfManifest>({
      dependencyId: 'audiobookshelf',
      volumeId: 'public',
      subpath: null,
      mountpoint: '/mnt/audiobookshelf',
      readonly: true,
    })

  const subcontainer = sdk.SubContainer.of(
    effects,
    { imageId: 'chaptarr' },
    mounts,
    'chaptarr-sub',
  )

  // Every granted shared volume is mounted under its name. Granting, revoking,
  // renaming or changing one re-runs main.
  const granted = await sdk.getSharedVolumes(effects).const()
  const sharedVolumes: SharedVolume[] = []
  for (const { id, name, readonly } of granted) {
    const outcome = await subcontainer.tryMountSharedVolume({
      id,
      mountpoint: sharedVolumePath(name),
      readonly,
    })
    sharedVolumes.push({ id, name, mounted: outcome.kind === 'mounted' })
  }

  const connection = async (address: string | null, path: string) => {
    if (!address) return null
    const apiKey = await FileHelper.string(
      `${await subcontainer.rootfs}/mnt/${path}`,
    )
      .read((key) => key.trim())
      .const(effects)
    return apiKey ? { address, apiKey } : null
  }
  const prowlarr = await connection(prowlarrAddress, 'prowlarr/api-key')
  const audiobookshelf = await connection(
    audiobookshelfAddress,
    `audiobookshelf/${publicApiKeyFile}`,
  )

  const qbittorrentApiKey = qbittorrentAddress
    ? await FileHelper.string(
        `${await subcontainer.rootfs}${qbittorrentMountpoint}/api-key`,
      )
        .read(
          (key) => key,
          (prev, next) => next === null || prev === next,
        )
        .const(effects)
    : null

  const nzbgetCredentials = nzbgetAddress
    ? await FileHelper.json(
        `${await subcontainer.rootfs}${nzbgetMountpoint}/credentials.json`,
        credentialsShape,
      )
        .read(({ username, password }) => ({ username, password }))
        .const(effects)
    : null

  // Give each integration its own retry loop. Re-read IDs after partial failures.
  const sync =
    (reconcileService: typeof reconcileProwlarr, target: Connection | null) =>
    async () => {
      const settings = await storeJson.read().once()
      if (!settings) throw new Error('Missing Chaptarr settings')
      await reconcileService(
        effects,
        (path, method, body) => api(store.apiKey, path, method, body),
        settings,
        target,
      )
      return null
    }

  return sdk.Daemons.of(effects)
    .addOneshot('chown', {
      subcontainer,
      // The entrypoint re-owns only /config itself and Chaptarr's databases and folders.
      exec: { command: ['chown', '1000:1000', '/config/config.xml'] },
      requires: [],
    })
    .addDaemon('primary', {
      subcontainer,
      exec: {
        command: sdk.useEntrypoint(),
        env: { PUID: '1000', PGID: '1000', TZ: 'Etc/UTC' },
      },
      ready: {
        display: i18n('Web Interface'),
        fn: () =>
          sdk.healthCheck.checkWebUrl(
            effects,
            `http://127.0.0.1:${uiPort}/ping`,
            {
              successMessage: i18n('The web interface is ready'),
              errorMessage: i18n('The web interface is not ready'),
            },
          ),
      },
      requires: ['chown'],
    })
    .addOneshot('reconcile', {
      subcontainer: null,
      exec: {
        fn: async () => {
          await reconcile(
            effects,
            store.apiKey,
            store.adminPassword,
            {
              connected: store.qbittorrentConnected,
              apiKey: qbittorrentApiKey,
              address: qbittorrentAddress,
            },
            {
              connected: store.nzbgetConnected,
              credentials: nzbgetCredentials,
              address: nzbgetAddress,
            },
          )
          return null
        },
      },
      requires: ['primary'],
    })
    .addOneshot('sync-prowlarr', {
      subcontainer: null,
      exec: { fn: sync(reconcileProwlarr, prowlarr) },
      requires: ['primary'],
    })
    .addOneshot('sync-audiobookshelf', {
      subcontainer: null,
      exec: { fn: sync(reconcileAudiobookshelf, audiobookshelf) },
      requires: ['primary'],
    })
    .addHealthCheck('shared-volumes', {
      ready: {
        display: i18n('Shared Volumes'),
        gracePeriod: 0,
        trigger: sdk.trigger.onceTrigger,
        fn: () => {
          const names = (mounted: boolean) =>
            sharedVolumes
              .filter((v) => v.mounted === mounted)
              .map((v) => v.name)
              .join(', ')
          if (!sharedVolumes.length)
            return {
              result: 'failure' as const,
              message: i18n(
                'No shared volume yet. Give Chaptarr access to the volume that holds your books.',
              ),
            }
          return names(false)
            ? {
                result: 'failure' as const,
                message: i18n('Not available: ${names}', {
                  names: names(false),
                }),
              }
            : {
                result: 'success' as const,
                message: i18n('Available under /mnt/volumes: ${names}', {
                  names: names(true),
                }),
              }
        },
      },
      requires: [],
    })
})
