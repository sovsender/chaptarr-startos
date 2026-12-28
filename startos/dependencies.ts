import { serviceIntegrations } from 'audiobookshelf-startos/startos/actions/serviceIntegrations'
import { i18n } from './i18n'
import { storeJson } from './fileModels/store.json'
import {
  prowlarrDescription,
  audiobookshelfDescription,
  nzbgetDescription,
  qbittorrentDescription,
} from './manifest/i18n'
import { sdk } from './sdk'

export const dependencies = sdk.Dependencies.of()
  .addDependency(
    sdk.Dependency.optional('prowlarr', {
      description: prowlarrDescription,
      metadata: {
        title: 'Prowlarr',
        icon: 'https://raw.githubusercontent.com/Start9Labs/prowlarr-startos/fe368cd1843c6b7e2b47ef0829341a9d9d45a596/icon.svg',
      },
      versionRange: '>=3.1.0.5799:4',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        !!(await storeJson.read((s) => s.prowlarrConnected).const(effects)),
    }),
  )
  .addDependency(
    sdk.Dependency.optional('audiobookshelf', {
      description: audiobookshelfDescription,
      metadata: {
        title: 'Audiobookshelf',
        icon: 'https://raw.githubusercontent.com/Start9Labs/audiobookshelf-startos/8edf4693584e513a1054966afebf594aaa2d3939/icon.svg',
      },
      versionRange: '>=3.0.0:0',
      kind: 'running',
      healthChecks: ['primary', 'integrations'],
      enabled: async ({ effects }) =>
        !!(await storeJson
          .read((s) => s.audiobookshelfConnected)
          .const(effects)),
    }).withInit(async (effects) => {
      await sdk.action.createTask(
        effects,
        'audiobookshelf',
        serviceIntegrations,
        'critical',
        {
          input: {
            kind: 'partial',
            accept: [{ integrationsEnabled: true }],
            set: { integrationsEnabled: true },
          },
          when: { condition: 'input-not-matches', once: false },
          reason: i18n(
            'Enable Service Integrations so Chaptarr can request library scans with administrator access.',
          ),
        },
      )
    }),
  )
  .addDependency(
    sdk.Dependency.optional('qbittorrent', {
      description: qbittorrentDescription,
      metadata: {
        title: 'qBittorrent',
        icon: 'https://raw.githubusercontent.com/Start9Labs/qbittorrent-startos/144467638ad057ca958661484b0e2f86f24e0ee3/icon.svg',
      },
      versionRange: '>=5.3.0:5',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        (await storeJson.read((s) => s.qbittorrentConnected).const(effects)) ??
        false,
    }),
  )
  .addDependency(
    sdk.Dependency.optional('nzbget', {
      description: nzbgetDescription,
      metadata: {
        title: 'NZBGet',
        icon: 'https://raw.githubusercontent.com/Start9Labs/nzbget-startos/3f124f736163d0fa2e4667d7ef31b37983abb2ca/icon.svg',
      },
      versionRange: '>=26.3:0',
      kind: 'running',
      healthChecks: ['primary'],
      enabled: async ({ effects }) =>
        (await storeJson.read((s) => s.nzbgetConnected).const(effects)) ??
        false,
    }),
  )
