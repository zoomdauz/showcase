import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

export const useGeolocation = () => {
	const { t } = useTranslation()
	const [isLocationLoading, setIsLocationLoading] = useState<boolean>(false)
	const [locationError, setLocationError] = useState<string>('')

	const checkGeolocationPermission = useCallback(async (): Promise<boolean> => {
		try {
			const status = await navigator.permissions.query({ name: 'geolocation' })
			if (status.state === 'denied') {
				return false
			}
			return true
		} catch {
			return false
		}
	}, [])

	const getCurrentLocation = useCallback(async (): Promise<number[] | null> => {
		setLocationError('')

		if (isLocationLoading) return null

		if (!('geolocation' in navigator)) {
			setLocationError(t('ACCESS_LOCATION_INCOMLETE'))
			return null
		}

		const hasPermission = await checkGeolocationPermission()
		if (!hasPermission) {
			setLocationError(t('ACCESS_LOCATION_DENIED'))
			return null
		}

		setIsLocationLoading(true)

		return new Promise(resolve => {
			navigator.geolocation.getCurrentPosition(
				position => {
					const coords = [position.coords.latitude, position.coords.longitude]
					setIsLocationLoading(false)
					resolve(coords)
				},
				() => {
					setLocationError(t('ACCESS_LOCATION_RETRY'))
					setIsLocationLoading(false)
					resolve(null)
				}
			)
		})
	}, [isLocationLoading, t, checkGeolocationPermission])

	return {
		isLocationLoading,
		locationError,
		getCurrentLocation,
	}
}
