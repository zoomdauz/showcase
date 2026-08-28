import { useEffect } from 'react'

/**
 * В Telegram WebView `usePreventScroll` из react-modal-sheet (особенно iOS-ветка с
 * margin на body и принудительным window.scrollTo(0,0)) ломает window scroll,
 * @tanstack/react-virtual и жесты закрытия sheet.
 *
 * Включаем disableScrollLocking на Sheet и делаем лёгкий lock + disableVerticalSwipes,
 * чтобы свайп Telegram не перехватывал жест закрытия.
 */
export function getTelegramMiniAppDisableModalSheetScrollLock(): boolean {
	return typeof window !== 'undefined' && Boolean(window.Telegram?.WebApp)
}

let telegramSheetOpenLayers = 0

export function useTelegramSheetModalEffects(isOpen: boolean) {
	useEffect(() => {
		if (!isOpen || !getTelegramMiniAppDisableModalSheetScrollLock()) return

		const tg = window.Telegram!.WebApp as {
			disableVerticalSwipes?: () => void
			enableVerticalSwipes?: () => void
		}
		telegramSheetOpenLayers++
		if (telegramSheetOpenLayers === 1) {
			document.documentElement.style.overflow = 'hidden'
			document.body.style.overflow = 'hidden'
			try {
				tg.disableVerticalSwipes?.()
			} catch {
				// старые клиенты Telegram
			}
		}
		return () => {
			telegramSheetOpenLayers = Math.max(0, telegramSheetOpenLayers - 1)
			if (telegramSheetOpenLayers === 0) {
				document.documentElement.style.overflow = ''
				document.body.style.overflow = ''
				try {
					tg.enableVerticalSwipes?.()
				} catch {
					/* ignore */
				}
			}
		}
	}, [isOpen])
}
