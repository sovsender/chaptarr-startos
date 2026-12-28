import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.9.1000:1',
  releaseNotes: {
    en_US: 'Connect Prowlarr and Audiobookshelf from StartOS.',
    es_ES: 'Conecta Prowlarr y Audiobookshelf desde StartOS.',
    de_DE: 'Prowlarr und Audiobookshelf über StartOS verbinden.',
    pl_PL: 'Połącz Prowlarr i Audiobookshelf z poziomu StartOS.',
    fr_FR: 'Connectez Prowlarr et Audiobookshelf depuis StartOS.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
