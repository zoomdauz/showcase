import { useData } from '@/contexts/DataContext'
import { analytics } from '@/utils/analytics'
import { useEffect } from 'react'

export const useAnalytics = () => {
	const { data } = useData()

	useEffect(() => {
		if (data?.telegram_google_analytics || data?.telegram_google_tag_manager) {
			analytics.initialize(
				data.telegram_google_analytics || undefined,
				data.telegram_google_tag_manager || undefined
			)
		}
	}, [data])

	return {
		pageView: (path?: string) => analytics.pageView(path),
		event: (eventName: string, parameters?: Record<string, unknown>) =>
			analytics.event(eventName, parameters),
		trackEvent: (
			action: string,
			category: string,
			label?: string,
			value?: number
		) => analytics.trackEvent(action, category, label, value),
	}
}
