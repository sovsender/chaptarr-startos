export const DEFAULT_LANG = 'en_US'

const dict = {
  // main.ts
  'Starting Chaptarr!': 0,
  'Web Interface': 1,
  'The web interface is ready': 2,
  'The web interface is not ready': 3,
  'Shared Volumes': 4,
  'No shared volume yet. Give Chaptarr access to the volume that holds your books.': 5,
  'Not available: ${names}': 6,
  'Available under /mnt/volumes: ${names}': 7,

  // interfaces.ts
  'Web UI': 8,
  'The Chaptarr web interface and API': 9,

  // actions/setAdminPassword.ts
  'Set Admin Password': 10,
  'Reset Admin Password': 11,
  'Generate a new random password for the Chaptarr admin account.': 12,
  'Replaces the current admin password. The old password stops working, and Chaptarr restarts.': 13,
  'Login Credentials': 14,
  'Use these credentials to sign in to Chaptarr.': 15,
  Username: 16,
  Password: 17,

  // actions/connectQbittorrent.ts
  'Connect qBittorrent': 18,
  'Disconnect qBittorrent': 19,
  'Add qBittorrent on this server as a download client in Chaptarr, and keep its address and login up to date. Changing it restarts Chaptarr.': 20,
  'Removes the qBittorrent (StartOS) download client from Chaptarr.': 21,

  // actions/connectNzbget.ts
  'Connect NZBGet': 22,
  'Disconnect NZBGet': 23,
  'Add NZBGet on this server as a download client in Chaptarr, and keep its address and login up to date. Changing it restarts Chaptarr.': 24,
  'Removes the NZBGet (StartOS) download client from Chaptarr.': 25,

  // init/tasks.ts
  'Set the admin password before signing in': 26,
  'Connect Prowlarr': 27,
  'Disconnect Prowlarr': 28,
  'Sync book indexers from Prowlarr each time Chaptarr starts. Changing this restarts Chaptarr.': 29,
  'Remove the indexers managed by StartOS from Chaptarr.': 30,
  'Connect Audiobookshelf': 31,
  'Disconnect Audiobookshelf': 32,
  'Notify Audiobookshelf about library changes. Changing this restarts Chaptarr.': 33,
  'Remove the Audiobookshelf connection managed by StartOS from Chaptarr.': 34,
  'Enable Service Integrations so Chaptarr can request library scans with administrator access.': 35,
} as const

/**
 * Plumbing. DO NOT EDIT.
 */
export type I18nKey = keyof typeof dict
export type LangDict = Record<(typeof dict)[I18nKey], string>
export default dict
