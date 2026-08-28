import {
	QUERY_GC_TIME,
	QUERY_RETRY_ATTEMPTS,
	QUERY_RETRY_BASE_DELAY,
	QUERY_RETRY_MAX_DELAY,
	QUERY_STALE_TIME,
} from '@/constants/config'
import { QueryClient } from '@tanstack/react-query'
import { fetchAddress } from './requests'

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: QUERY_STALE_TIME,
			gcTime: QUERY_GC_TIME,
			retry: QUERY_RETRY_ATTEMPTS,
			retryDelay: attempt =>
				Math.min(
					QUERY_RETRY_BASE_DELAY * 2 ** attempt,
					QUERY_RETRY_MAX_DELAY
				),
		},
	},
})

/** Prefetch при наведении на критичные маршруты (профиль → адреса и т.д.). */
export const prefetchOnHover = {
	profile: () =>
		queryClient.prefetchQuery({
			queryKey: ['addresses'],
			queryFn: () => fetchAddress(),
			staleTime: QUERY_STALE_TIME,
		}),
}
