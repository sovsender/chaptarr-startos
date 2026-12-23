import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'

const shape = z.looseObject({
  apiKey: z.string(),
  adminPassword: z.string().nullable().catch(null),
  prowlarrConnected: z.boolean().catch(false),
  prowlarrIndexers: z.record(z.string(), z.number()).catch({}),
  audiobookshelfConnected: z.boolean().catch(false),
  audiobookshelfNotificationId: z.number().nullable().catch(null),
  qbittorrentConnected: z.boolean().catch(false),
  qbittorrentClientId: z.number().nullable().catch(null),
  nzbgetConnected: z.boolean().catch(false),
  nzbgetClientId: z.number().nullable().catch(null),
})

export type Store = z.infer<typeof shape>

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: '/store.json' },
  shape,
)
