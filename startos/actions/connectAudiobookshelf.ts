import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'

export const connectAudiobookshelf = sdk.Action.withoutInput(
  'connect-audiobookshelf',
  async ({ effects }) => {
    const connected = await storeJson
      .read((s) => s.audiobookshelfConnected)
      .const(effects)
    return {
      name: connected
        ? i18n('Disconnect Audiobookshelf')
        : i18n('Connect Audiobookshelf'),
      description: i18n(
        'Notify Audiobookshelf about library changes. Changing this restarts Chaptarr.',
      ),
      warning: connected
        ? i18n(
            'Remove the Audiobookshelf connection managed by StartOS from Chaptarr.',
          )
        : i18n(
            'Enable Service Integrations so Chaptarr can request library scans with administrator access.',
          ),
      allowedStatuses: 'any',
      group: null,
      visibility: 'enabled',
    }
  },
  async ({ effects }) =>
    storeJson.update(
      effects,
      (s) => s && { ...s, audiobookshelfConnected: !s.audiobookshelfConnected },
    ),
)
