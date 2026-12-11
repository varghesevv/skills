import { request } from './http'
import type { LabelCreate, LabelOut, LabelUpdate } from './types'

/** The OWNER also sees the inactive labels. */
export const listAllLabels = () => request<LabelOut[]>('/labels?include_inactive=true')

export const createLabel = (body: LabelCreate) =>
  request<LabelOut>('/labels', { method: 'POST', body })

export const updateLabel = (id: string, body: LabelUpdate) =>
  request<LabelOut>(`/labels/${id}`, { method: 'PATCH', body })
