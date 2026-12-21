import { sdk } from '../sdk'
import { connectNzbget } from './connectNzbget'
import { connectQbittorrent } from './connectQbittorrent'
import { setAdminPassword } from './setAdminPassword'

export const actions = sdk.Actions.of()
  .addAction(setAdminPassword)
  .addAction(connectQbittorrent)
  .addAction(connectNzbget)
