import { T, z } from '@start9labs/start-sdk'
import {
  ArrApi,
  downloadClientAddressFields,
} from 'nzbget-startos/startos/utils'
import { Store, storeJson } from './fileModels/store.json'

export type Connection = { address: string; apiKey: string }

type Provider = {
  id: number
  implementation: string
  name: string
  fields: { name: string; value?: unknown }[]
}

function withFields(provider: Provider, values: Record<string, unknown>) {
  return {
    ...provider,
    fields: provider.fields.map((field) =>
      Object.hasOwn(values, field.name)
        ? { ...field, value: values[field.name] }
        : field,
    ),
  }
}

export async function reconcileAudiobookshelf(
  effects: T.Effects,
  api: ArrApi,
  store: Store,
  connection: Connection | null,
) {
  const storedId = store.audiobookshelfNotificationId
  if (store.audiobookshelfConnected && !connection) return
  if (!connection && storedId === null) return
  const path = '/notification'
  const implementation = 'AudioBookShelf'
  const current = (await api<Provider[]>(path)).find(
    (item) => item.id === storedId && item.implementation === implementation,
  )
  if (!connection) {
    if (current) await api(`${path}/${current.id}`, 'DELETE')
    await storeJson.merge(effects, { audiobookshelfNotificationId: null })
    return
  }

  // Start with the saved notification so library mappings and trigger choices survive.
  const template =
    current ??
    (await api<Provider[]>(path + '/schema')).find(
      (item) => item.implementation === implementation,
    )
  if (!template) throw new Error('Missing Audiobookshelf schema')
  const provider = withFields(template, {
    ...downloadClientAddressFields(connection.address),
    urlBase: '',
    apiKey: connection.apiKey,
  })
  if (current) {
    await api(`${path}/${current.id}?forceSave=true`, 'PUT', provider)
  } else {
    const created = await api<Provider>(path, 'POST', {
      ...provider,
      name: 'Audiobookshelf (StartOS)',
      onReleaseImport: true,
      onUpgrade: true,
      onRename: true,
      onBookFileDelete: true,
    })
    await storeJson.merge(effects, { audiobookshelfNotificationId: created.id })
  }
}

const category = z.looseObject({ id: z.number() })
const indexers = z.array(
  z.looseObject({
    id: z.number().int(),
    name: z.string(),
    protocol: z.enum(['torrent', 'usenet']),
    enable: z.boolean(),
    supportsRss: z.boolean(),
    supportsSearch: z.boolean(),
    appProfileId: z.number(),
    priority: z.number(),
    capabilities: z.looseObject({
      categories: z.array(
        category.extend({ subCategories: z.array(category).optional() }),
      ),
    }),
  }),
)
const profiles = z.array(
  z.looseObject({
    id: z.number(),
    enableRss: z.boolean(),
    enableAutomaticSearch: z.boolean(),
    enableInteractiveSearch: z.boolean(),
  }),
)

// Pull feeds directly. No Readarr application or Chaptarr credentials in Prowlarr.
async function getFeeds({ address, apiKey }: Connection) {
  const get = async (path: string) => {
    const res = await fetch(`http://${address}/api/v1/${path}`, {
      headers: { 'X-Api-Key': apiKey },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) throw new Error(`Prowlarr ${path}: ${res.status}`)
    return res.json()
  }
  const sources = indexers.parse(await get('indexer'))
  const settings = profiles.parse(await get('appprofile'))
  const feeds = []
  for (const source of sources) {
    if (!source.enable) continue
    const ids = source.capabilities.categories.flatMap((c) => [
      c.id,
      ...(c.subCategories ?? []).map((sub) => sub.id),
    ])
    const categories = [3030, 7020].filter((id) => ids.includes(id))
    if (!ids.includes(7020) && ids.includes(7000)) categories.push(7000)
    if (!categories.length) continue
    const profile = settings.find((p) => p.id === source.appProfileId)
    if (!profile)
      throw new Error(`Missing Prowlarr profile ${source.appProfileId}`)
    feeds.push({
      id: String(source.id),
      implementation: source.protocol === 'torrent' ? 'Torznab' : 'Newznab',
      name: `${source.name} (Prowlarr #${source.id} · StartOS)`,
      categories,
      priority: source.priority,
      enableRss: source.supportsRss && profile.enableRss,
      enableAutomaticSearch:
        source.supportsSearch && profile.enableAutomaticSearch,
      enableInteractiveSearch:
        source.supportsSearch && profile.enableInteractiveSearch,
    })
  }
  return feeds
}

export async function reconcileProwlarr(
  effects: T.Effects,
  api: ArrApi,
  store: Store,
  connection: Connection | null,
) {
  const owned = { ...store.prowlarrIndexers }
  if (store.prowlarrConnected && !connection) return
  if (!connection && !Object.keys(owned).length) return
  // Validate the complete response before pruning any previously managed feeds.
  const feeds = connection ? await getFeeds(connection) : []
  const existing = await api<Provider[]>('/indexer')
  const schemas = feeds.length ? await api<Provider[]>('/indexer/schema') : []
  // Replace this map rather than deep-merging removed IDs back into it.
  const save = () =>
    storeJson.update(effects, (s) => s && { ...s, prowlarrIndexers: owned })
  for (const [sourceId, id] of Object.entries(owned)) {
    const current = existing.find((i) => i.id === id)
    if (
      current &&
      feeds.some(
        (f) => f.id === sourceId && f.implementation === current.implementation,
      )
    )
      continue
    if (current && ['Newznab', 'Torznab'].includes(current.implementation))
      await api(`/indexer/${id}`, 'DELETE')
    delete owned[sourceId]
    await save()
  }
  if (!connection) return
  for (const { id, implementation, name, categories, ...options } of feeds) {
    const current = existing.find(
      (i) => i.id === owned[id] && i.implementation === implementation,
    )
    const template =
      current ?? schemas.find((i) => i.implementation === implementation)
    if (!template) throw new Error(`Missing ${implementation} schema`)
    const provider = withFields(template, {
      baseUrl: `http://${connection.address}/${id}`,
      apiPath: '/api',
      apiKey: connection.apiKey,
      categories,
    })
    // Enabled creates always run a test, even with forceSave. An offline tracker
    // must not block provisioning the other feeds. Save ownership before enabling.
    const record =
      current ??
      (await api<Provider>('/indexer', 'POST', {
        ...provider,
        name,
        enableRss: false,
        enableAutomaticSearch: false,
        enableInteractiveSearch: false,
      }))
    if (!current) {
      owned[id] = record.id
      await save()
    }
    await api(`/indexer/${record.id}?forceSave=true`, 'PUT', {
      ...provider,
      id: record.id,
      name,
      ...options,
    })
  }

  // Chaptarr can cache the initial "no indexers" check while the new feeds
  // are still disabled. Refresh after the final enable, including on retries.
  if (feeds.length) await api('/command', 'POST', { name: 'CheckHealth' })
}
