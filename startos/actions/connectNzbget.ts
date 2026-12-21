import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'

export const connectNzbget = sdk.Action.withoutInput(
  'connect-nzbget',
  async ({ effects }) => {
    const connected = await storeJson
      .read((s) => s.nzbgetConnected)
      .const(effects)
    return {
      name: connected ? i18n('Disconnect NZBGet') : i18n('Connect NZBGet'),
      description: i18n(
        'Add NZBGet on this server as a download client in Chaptarr, and keep its address and login up to date. Changing it restarts Chaptarr.',
      ),
      warning: connected
        ? i18n('Removes the NZBGet (StartOS) download client from Chaptarr.')
        : null,
      allowedStatuses: 'any',
      group: null,
      visibility: 'enabled',
    }
  },
  async ({ effects }) =>
    storeJson.update(
      effects,
      (s) => s && { ...s, nzbgetConnected: !s.nzbgetConnected },
    ),
)
