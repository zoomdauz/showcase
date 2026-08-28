import { useData } from '@/contexts/DataContext'
import logger from '@/utils/logger'
import { useEffect } from 'react'

declare global {
	interface Window {
		ym?: (id: number, action: string, ...params: unknown[]) => void
	}
}

export const useYandexMetrika = () => {
	const { data } = useData()

	useEffect(() => {
		// Проверяем, есть ли ID счетчика
		if (!data?.telegram_yandex_metrika) {
			return
		}

		const counterId = parseInt(data.telegram_yandex_metrika, 10)
		// Проверяем валидность ID
		if (isNaN(counterId) || counterId <= 0) {
			logger.warn(
				'Invalid Yandex Metrika counter ID:',
				data.telegram_yandex_metrika
			)
			return
		}

		// Проверяем, не загружен ли уже скрипт
		if (document.querySelector('script[src*="mc.yandex.ru"]')) {
			return
		}

		// Инициализируем Yandex Metrika
		const script = document.createElement('script')
		script.type = 'text/javascript'
		script.async = true
		script.innerHTML = `
			(function(m,e,t,r,i,k,a){
				m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
				m[i].l=1*new Date();
				k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
			})(window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");

			ym(${counterId}, "init", {
				clickmap:true,
				trackLinks:true,
				accurateTrackBounce:true,
				webvisor:true
			});
		`

		// Добавляем скрипт в head
		document.head.appendChild(script)

		// Добавляем noscript-версию
		const noscript = document.createElement('noscript')
		noscript.innerHTML = `
			<div><img src="https://mc.yandex.ru/watch/${counterId}" style="position:absolute; left:-9999px;" alt="" /></div>
		`
		document.head.appendChild(noscript)

		// Cleanup функция
		return () => {
			// Удаляем скрипты при размонтировании
			const existingScript = document.querySelector(
				'script[src*="mc.yandex.ru"]'
			)
			if (existingScript) {
				existingScript.remove()
			}

			const existingInlineScript = document.querySelector('script:not([src])')
			if (
				existingInlineScript &&
				existingInlineScript.innerHTML.includes('ym(')
			) {
				existingInlineScript.remove()
			}

			const existingNoscript = document.querySelector('noscript')
			if (
				existingNoscript &&
				existingNoscript.innerHTML.includes('mc.yandex.ru')
			) {
				existingNoscript.remove()
			}
		}
	}, [data?.telegram_yandex_metrika])

	// Функция для отправки событий
	const trackEvent = (action: string, params?: Record<string, unknown>) => {
		if (!data?.telegram_yandex_metrika || !window.ym) {
			return
		}

		const counterId = parseInt(data.telegram_yandex_metrika, 10)
		if (isNaN(counterId)) return

		window.ym(counterId, 'reachGoal', action, params)
	}

	// Функция для отправки параметров пользователя
	const setUserParams = (params: Record<string, unknown>) => {
		if (!data?.telegram_yandex_metrika || !window.ym) {
			return
		}

		const counterId = parseInt(data.telegram_yandex_metrika, 10)
		if (isNaN(counterId)) return

		window.ym(counterId, 'userParams', params)
	}

	return {
		trackEvent,
		setUserParams,
		isEnabled: !!data?.telegram_yandex_metrika,
	}
}
