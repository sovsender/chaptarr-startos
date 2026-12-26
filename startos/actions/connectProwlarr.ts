import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'

export const connectProwlarr = sdk.Action.withoutInput(
  'connect-prowlarr',
  async ({ effects }) => {
    const connected = await storeJson
      .read((s) => s.prowlarrConnected)
      .const(effects)
    return {
      name: connected ? i18n('Disconnect Prowlarr') : i18n('Connect Prowlarr'),
      description: i18n(
        'Sync book indexers from Prowlarr each time Chaptarr starts. Changing this restarts Chaptarr.',
      ),
      warning: connected
        ? i18n('Remove the indexers managed by StartOS from Chaptarr.')
        : null,
      allowedStatuses: 'any',
      group: null,
      visibility: 'enabled',
    }
  },
  async ({ effects }) =>
    storeJson.update(
      effects,
      (s) => s && { ...s, prowlarrConnected: !s.prowlarrConnected },
    ),
)
