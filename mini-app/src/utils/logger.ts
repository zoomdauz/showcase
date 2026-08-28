import * as Sentry from '@sentry/react'

// В dev — пишем в консоль для удобной разработки.
// В prod — отправляем error/warn в Sentry, чтобы не терять баги пользователей.
// log/info в prod не шумим — это бы засоряло Sentry breadcrumbs.

const isDev = import.meta.env.DEV

const toError = (args: unknown[]): Error => {
	const first = args.find(a => a instanceof Error) as Error | undefined
	if (first) return first
	const message = args
		.map(a => {
			if (a instanceof Error) return a.message
			if (typeof a === 'string') return a
			try {
				return JSON.stringify(a)
			} catch {
				return String(a)
			}
		})
		.join(' ')
	return new Error(message || 'Unknown error')
}

export const logger = {
	log: (...args: unknown[]) => {
		if (isDev) console.log(...args)
	},
	error: (...args: unknown[]) => {
		if (isDev) {
			console.error(...args)
			return
		}
		try {
			Sentry.captureException(toError(args), {
				extra: { args },
			})
		} catch {
			// если Sentry не инициализирован (нет DSN) — просто молчим
		}
	},
	warn: (...args: unknown[]) => {
		if (isDev) {
			console.warn(...args)
			return
		}
		try {
			Sentry.captureMessage(
				args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '),
				'warning'
			)
		} catch {
			// see above
		}
	},
	info: (...args: unknown[]) => {
		if (isDev) console.info(...args)
	},
}

export default logger
