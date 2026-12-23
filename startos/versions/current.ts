import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.9.1000:1',
  releaseNotes: {
    en_US:
      'Connect Prowlarr and Audiobookshelf from StartOS. Fix false read-only warnings for writable shared volumes.',
    es_ES:
      'Conecta Prowlarr y Audiobookshelf desde StartOS. Se corrigen los avisos de solo lectura en volúmenes compartidos con acceso de escritura.',
    de_DE:
      'Prowlarr und Audiobookshelf über StartOS verbinden. Falsche Schreibschutzwarnungen für beschreibbare gemeinsame Volumes wurden behoben.',
    pl_PL:
      'Połącz Prowlarr i Audiobookshelf z poziomu StartOS. Poprawiono błędne ostrzeżenia o trybie tylko do odczytu dla woluminów współdzielonych z prawem zapisu.',
    fr_FR:
      'Connectez Prowlarr et Audiobookshelf depuis StartOS. Correction des fausses alertes de lecture seule pour les volumes partagés accessibles en écriture.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
