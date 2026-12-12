import { request } from './http'
import type { components } from './schema.gen'

export type AppConfig = components['schemas']['AppConfig']

/** The installation's public settings: here, the home page's title and blurb from initial.json. */
export function fetchAppConfig() {
  return request<AppConfig>('/app/config', { auth: false })
}
