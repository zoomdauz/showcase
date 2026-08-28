import { useState } from 'react'

/**
 * Возвращает true только после того, как `isOpen` хотя бы один раз стал true.
 * Используется для условного монтирования модалок: пока пользователь не открыл
 * модалку — её код не парсится и подписки на сторы не создаются. После первого
 * открытия модалка остаётся в дереве, чтобы анимация закрытия работала и
 * повторное открытие было мгновенным.
 *
 * Реализация через "set state during render" — официально поддерживаемый
 * React паттерн (https://react.dev/reference/react/useState#storing-information-from-previous-renders),
 * избегаем cascading render через useEffect.
 */
export function useLazyMount(isOpen: boolean): boolean {
	const [mounted, setMounted] = useState(isOpen)
	if (!mounted && isOpen) {
		setMounted(true)
	}
	return mounted
}
