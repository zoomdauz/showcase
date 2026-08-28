/**
 * Тесты requestWriteAccess: разрешение спрашиваем только у тех, кто не начинал чат с ботом
 * (вход по прямой ссылке из QR), и падение метода в старых клиентах не роняет оформление заказа.
 *
 * `tg` в useTelegram вычисляется на уровне модуля, поэтому window.Telegram подменяем
 * до импорта и сбрасываем модуль между тестами.
 */

import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface WebAppStub {
	requestWriteAccess: ReturnType<typeof vi.fn>
}

const makeWebApp = (
	allowsWriteToPm: boolean,
	requestWriteAccess = vi.fn(),
): WebAppStub => {
	const base: Record<string, unknown> = {
		initData: 'auth_date=1&hash=fake',
		initDataUnsafe: { user: { id: 1, allows_write_to_pm: allowsWriteToPm } },
		requestWriteAccess,
		HapticFeedback: { impactOccurred: vi.fn() },
		BackButton: { isVisible: false },
		safeAreaInset: { top: 0, bottom: 0, left: 0, right: 0 },
		contentSafeAreaInset: { top: 0, bottom: 0, left: 0, right: 0 },
	}
	// Всё, чего нет в base (ready/expand/onEvent/...), отдаём заглушкой — хук зовёт много методов.
	return new Proxy(base, {
		get: (target, prop) => (prop in target ? target[prop as string] : vi.fn()),
	}) as unknown as WebAppStub
}

const renderWithWebApp = async (webApp: WebAppStub) => {
	vi.stubGlobal('Telegram', { WebApp: webApp })
	const { useTelegram } = await import('./useTelegram')
	return renderHook(() => useTelegram())
}

beforeEach(() => {
	vi.resetModules()
})

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('useTelegram: requestWriteAccess', () => {
	it('спрашивает разрешение, если клиент не начинал чат с ботом', async () => {
		const spy = vi.fn()
		const { result } = await renderWithWebApp(makeWebApp(false, spy))

		result.current.requestWriteAccess?.()

		expect(spy).toHaveBeenCalledTimes(1)
	})

	it('молчит, если клиент уже разрешил боту писать', async () => {
		const spy = vi.fn()
		const { result } = await renderWithWebApp(makeWebApp(true, spy))

		result.current.requestWriteAccess?.()

		expect(spy).not.toHaveBeenCalled()
	})

	it('переживает отсутствие метода в старых клиентах', async () => {
		const spy = vi.fn(() => {
			throw new Error('not supported in version 6.0')
		})
		const { result } = await renderWithWebApp(makeWebApp(false, spy))

		expect(() => result.current.requestWriteAccess?.()).not.toThrow()
	})
})
