import { useEffect } from 'react'
import { useTelegram } from './useTelegram'

interface Options {
	/** Когда модалка/экран открыт — показываем BackButton; когда закрыт — скрываем. */
	enabled: boolean
	/** Что вызывать при нажатии Telegram BackButton. */
	onBack: () => void
}

/**
 * Управляет Telegram WebApp BackButton поверх любого экрана/модалки.
 *
 * - Показывает кнопку при `enabled = true`, прячет при `false`.
 * - Регистрирует и снимает обработчик через `useTelegram().showBackBtn/hideBackBtn`.
 * - При unmount всегда чистит, даже если `enabled` остался `true` —
 *   иначе BackButton переживёт переход между экранами и будет вызывать
 *   stale-обработчик.
 */
export function useBackNavigation({ enabled, onBack }: Options) {
	const { showBackBtn, hideBackBtn } = useTelegram()

	useEffect(() => {
		if (!enabled) {
			hideBackBtn?.()
			return
		}
		showBackBtn?.(onBack)
		return () => {
			hideBackBtn?.()
		}
	}, [enabled, onBack, showBackBtn, hideBackBtn])
}
