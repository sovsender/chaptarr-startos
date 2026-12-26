import { setupManifest } from '@start9labs/start-sdk'
import { long, short } from './i18n'

export const manifest = setupManifest({
  id: 'chaptarr',
  title: 'Chaptarr',
  license: 'GPL-3.0',
  packageRepo: 'https://github.com/sovsender/chaptarr-startos',
  upstreamRepo: 'https://github.com/Chaptarr/chaptarr',
  marketingUrl: 'https://wiki.chaptarr.com',
  donationUrl: 'https://ko-fi.com/chaptarr',
  description: { short, long },
  volumes: ['startos', 'main'],
  sharedVolumes: true,
  images: {
    chaptarr: {
      source: { dockerTag: 'chaptarr/chaptarr:0.9.1000' },
      arch: ['x86_64', 'aarch64'],
    },
  },
})
