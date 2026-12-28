import { sdk } from '../sdk'
import { connectProwlarr } from './connectProwlarr'
import { connectAudiobookshelf } from './connectAudiobookshelf'
import { connectNzbget } from './connectNzbget'
import { connectQbittorrent } from './connectQbittorrent'
import { setAdminPassword } from './setAdminPassword'

export const actions = sdk.Actions.of()
  .addAction(setAdminPassword)
  .addAction(connectProwlarr)
  .addAction(connectAudiobookshelf)
  .addAction(connectQbittorrent)
  .addAction(connectNzbget)
