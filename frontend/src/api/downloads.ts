import { request, requestFile } from './http'
import type { components } from './schema.gen'

export type DownloadItem = components['schemas']['DownloadOut']

/** The published test builds of the Android app, newest first (any signed-in person). */
export const listDownloads = () => request<components['schemas']['DownloadList']>('/app/downloads')

/** One build, fetched with the bearer token: there is no public address for a file. */
export const fetchBuild = (item: DownloadItem) =>
  requestFile(`/app/downloads/android/${encodeURIComponent(item.version)}`, item.filename)
