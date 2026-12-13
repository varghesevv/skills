import { useQuery } from '@tanstack/react-query'

import { fetchAppConfig } from '../api/app'

/** The one currency of every price in Skills, from initial.json (GET /app/config). */
export function useCurrency(): string {
  const config = useQuery({ queryKey: ['app-config'], queryFn: fetchAppConfig, staleTime: 300_000 })
  return config.data?.currency ?? 'AED'
}
