const express = require('express')
const { Telegraf, Markup } = require('telegraf')
const { texts } = require('./constants')
const { buildEntryUrl } = require('./link')

const port = 5504
const app = express()
app.use(express.json())

app.post('/webhook/:botToken', (req, res) => {
	const host = req.hostname
	const botToken = req.params.botToken
	const update = req.body

	console.error('[webhook] host=%s update_id=%s', host, (update || {}).update_id)

	const webAppUrl = `https://${host}:3003/`
	const text = texts[host] || texts.default

	const bot = new Telegraf(botToken)
	bot.use((ctx, next) => {
		if (ctx.chat && ctx.chat.type !== 'private') {
			if ((ctx.message || {}).text == '/chat_id') {
				ctx.reply(ctx.chat.id)
			}
			return
		}

		return next(ctx)
	})

	bot.on('message', async ctx => {
		// Рекламный deep-link (t.me/<bot>?start=z<clickId>) прокидывает click-id в mini-app
		// через URL кнопки. Меню-кнопка остаётся без payload — она постоянная, вне клика.
		const entryUrl = buildEntryUrl(webAppUrl, ctx.startPayload)
		try {
			await ctx.reply(
				'Hush kelibsiz!\nДобро пожаловать!\nWelcome!',
				Markup.removeKeyboard(),
			)
			await ctx.reply(
				text,
				Markup.inlineKeyboard([
					Markup.button.webApp('Ochish / Открыть / Open', entryUrl),
				]),
			)
		} catch (err) {
			console.error('Error in handling message:', err)
		}

		try {
			await ctx.setChatMenuButton({
				type: 'web_app',
				text: 'Menu',
				web_app: {
					url: webAppUrl,
				},
			})
		} catch (err) {
			console.error('Error in setting chat menu button:', err)
		}
	})

	bot.handleUpdate(update).catch(err => {
		console.error('Error in handleUpdate:', err)
	})
	res.status(200).send('OK')
})

process.on('unhandledRejection', err => {
	console.error('Unhandled rejection:', err)
})
process.on('uncaughtException', err => {
	console.error('Uncaught exception:', err)
})

app.listen(port, () => {
	console.log(`Express server is listening on port ${port}`)
})
