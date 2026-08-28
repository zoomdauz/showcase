const express = require('express')
const { Telegraf, Markup, session } = require('telegraf')
const { AsyncLocalStorage } = require('async_hooks')
const { texts } = require('./texts')

const PORT = process.env.PORT || 5505
const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB
const ALLOWED_MEDIA_TYPES = new Set(['photo', 'video', 'voice'])
const MEDIA_GROUP_DELAY = 1500 // ждём альбом перед обработкой

const DEBUG = false
const log = (...args) => DEBUG && console.log('[feedback-bot]', ...args)

const requestContext = new AsyncLocalStorage()
const mediaGroupBuffer = new Map() // media_group_id -> { chatId, botToken, items, timeout }
const chatMediaStore = new Map() // `${botToken}:${chatId}` -> [{id, type}, ...]

function getSubdomain(host) {
	const parts = (host || '').split('.')
	return parts.length > 2 ? parts[0] : ''
}

function getApiUrl(subdomain) {
	const base = process.env.API_BASE_URL || `https://{subdomain}.zoomda.uz`
	return base.replace('{subdomain}', subdomain) + '/backend/api/bot-complaint/'
}

const STEPS = {
	LANG: 'lang',
	NAME: 'name',
	PHONE: 'phone',
	COMPLAINT: 'complaint',
}

const langKeyboard = () =>
	Markup.keyboard([
		[Markup.button.text("🇺🇿 O'zbekcha")],
		[Markup.button.text('🇷🇺 Русский')],
		[Markup.button.text('🇬🇧 English')],
	]).resize()

const phoneKeyboard = lang =>
	Markup.keyboard([Markup.button.contactRequest(texts[lang].sharePhone)])
		.oneTime()
		.resize()

function t(lang, key) {
	return texts[lang]?.[key] ?? texts.en[key]
}

function createBot(botToken) {
	const bot = new Telegraf(botToken)
	bot.use(session())

	bot.use((ctx, next) => {
		const store = requestContext.getStore()
		if (store) {
			ctx.state.subdomain = store.subdomain
			ctx.state.botToken = store.botToken
		}
		return next()
	})

	bot.start(async ctx => {
		ctx.session = { step: STEPS.LANG }
		await ctx.reply(
			'🇺🇿 Assalomu alaykum!\n🇷🇺 Здравствуйте!\n🇬🇧 Hello!\n\n' +
				'Choose your language / Выберите язык / Tilni tanlang:',
			langKeyboard()
		)
	})

	bot.hears(["🇺🇿 O'zbekcha", "O'zbekcha", 'Ozbekcha'], async ctx => {
		if (ctx.session?.step !== STEPS.LANG) return
		ctx.session.lang = 'uz'
		ctx.session.step = STEPS.NAME
		await ctx.reply(t('uz', 'askName'), Markup.removeKeyboard())
	})

	bot.hears(['🇷🇺 Русский', 'Русский', 'Russkiy'], async ctx => {
		if (ctx.session?.step !== STEPS.LANG) return
		ctx.session.lang = 'ru'
		ctx.session.step = STEPS.NAME
		await ctx.reply(t('ru', 'askName'), Markup.removeKeyboard())
	})

	bot.hears(['🇬🇧 English', 'English'], async ctx => {
		if (ctx.session?.step !== STEPS.LANG) return
		ctx.session.lang = 'en'
		ctx.session.step = STEPS.NAME
		await ctx.reply(t('en', 'askName'), Markup.removeKeyboard())
	})

	const newComplaintBtnTexts = [
		t('uz', 'newComplaintBtn'),
		t('ru', 'newComplaintBtn'),
		t('en', 'newComplaintBtn'),
	]
	bot.hears(newComplaintBtnTexts, async ctx => {
		if (ctx.session?.step !== STEPS.LANG) return
		await ctx.reply(
			'Tilni tanlang / Выберите язык / Choose language:',
			langKeyboard()
		)
	})

	bot.on('text', async ctx => {
		const s = ctx.session
		if (!s) return

		if (s.step === STEPS.LANG) {
			await ctx.reply(
				'Tilni tanlang / Выберите язык / Choose language:',
				langKeyboard()
			)
			return
		}

		if (s.step === STEPS.NAME) {
			s.name = ctx.message.text.trim()
			s.step = STEPS.PHONE
			await ctx.reply(t(s.lang, 'askPhone'), phoneKeyboard(s.lang))
			return
		}

		if (s.step === STEPS.PHONE) {
			await ctx.reply(t(s.lang, 'invalidPhone'), phoneKeyboard(s.lang))
			return
		}

		if (s.step === STEPS.COMPLAINT) {
			const btnTexts = [
				t('uz', 'submitBtn'),
				t('ru', 'submitBtn'),
				t('en', 'submitBtn'),
			]
			if (btnTexts.includes(ctx.message.text)) {
				await submitComplaint(ctx, s)
				return
			}
			s.complaintText = (s.complaintText || '') + ctx.message.text + '\n'
			s.mediaIds = s.mediaIds || []
			await ctx.reply(t(s.lang, 'added'))
			return
		}
	})

	bot.on('contact', async ctx => {
		const s = ctx.session
		if (!s || s.step !== STEPS.PHONE) return

		s.phone = ctx.message.contact.phone_number
		s.step = STEPS.COMPLAINT
		s.complaintText = ''
		s.mediaIds = []
		const submitKb = Markup.keyboard([
			[Markup.button.text(t(s.lang, 'submitBtn'))],
		]).resize()
		await ctx.reply(t(s.lang, 'askComplaint'), submitKb)
	})

	function addMediaToSession(s, msg) {
		let fileId, mediaType, fileSize
		if (msg.photo) {
			const largest = msg.photo[msg.photo.length - 1]
			fileId = largest?.file_id
			fileSize = largest?.file_size
			mediaType = 'photo'
		} else if (msg.video) {
			fileId = msg.video.file_id
			mediaType = 'video'
			fileSize = msg.video.file_size
		} else if (msg.voice) {
			fileId = msg.voice.file_id
			mediaType = 'voice'
			fileSize = msg.voice.file_size
		}
		if (!fileId || !ALLOWED_MEDIA_TYPES.has(mediaType)) return false
		if (fileSize != null && fileSize > MAX_FILE_SIZE) return 'tooBig'
		s.mediaIds.push({ id: fileId, type: mediaType })
		if (msg.caption) s.complaintText += msg.caption + '\n'
		return true
	}

	bot.on(['photo', 'video', 'voice'], async ctx => {
		const s = ctx.session
		if (!s || s.step !== STEPS.COMPLAINT) return

		s.complaintText = s.complaintText || ''
		s.mediaIds = s.mediaIds || []
		const msg = ctx.message
		const mgId = msg.media_group_id
		const botToken = ctx.state.botToken || ''

		log('media received:', {
			mgId,
			chatId: ctx.chat?.id,
			botTokenLen: botToken.length,
			hasPhoto: !!msg.photo,
			hasVideo: !!msg.video,
		})

		if (mgId) {
			if (!mediaGroupBuffer.has(mgId)) {
				mediaGroupBuffer.set(mgId, {
					chatId: ctx.chat.id,
					botToken,
					telegram: ctx.telegram,
					items: [],
					timeout: null,
					lang: s.lang,
				})
			}
			const buf = mediaGroupBuffer.get(mgId)
			buf.items.push(msg)
			if (buf.timeout) clearTimeout(buf.timeout)
			buf.timeout = setTimeout(async () => {
				mediaGroupBuffer.delete(mgId)
				const key = `${buf.botToken}:${buf.chatId}`
				const list = chatMediaStore.get(key) || []
				log('media_group timeout:', {
					mgId,
					key,
					itemsCount: buf.items.length,
					existingInStore: list.length,
				})
				for (const m of buf.items) {
					const r = addMediaToSession({ mediaIds: list, complaintText: '' }, m)
					if (r === 'tooBig') {
						log('media_group fileTooBig')
						await buf.telegram.sendMessage(
							buf.chatId,
							t(buf.lang, 'fileTooBig')
						)
						return
					}
				}
				chatMediaStore.set(key, list)
				log('chatMediaStore set:', {
					key,
					count: list.length,
					storeKeys: [...chatMediaStore.keys()],
				})
				await buf.telegram.sendMessage(buf.chatId, t(buf.lang, 'added'))
			}, MEDIA_GROUP_DELAY)
			return
		}

		const r = addMediaToSession(s, msg)
		if (r === 'tooBig') {
			await ctx.reply(t(s.lang, 'fileTooBig'))
			return
		}
		await ctx.reply(t(s.lang, 'added'))
	})

	async function submitComplaint(ctx, s) {
		const botToken = ctx.state.botToken || ''
		const chatKey = `${botToken}:${ctx.chat.id}`
		const pendingMedia = chatMediaStore.get(chatKey) || []
		const allMediaIds = [...(s.mediaIds || []), ...pendingMedia]

		log('submitComplaint:', {
			chatKey,
			sessionMedia: (s.mediaIds || []).length,
			pendingMedia: pendingMedia.length,
			allMediaIds: allMediaIds.length,
			storeKeys: [...chatMediaStore.keys()],
		})

		const hasContent =
			(s.complaintText && s.complaintText.trim()) || allMediaIds.length > 0
		if (!hasContent) {
			await ctx.reply(t(s.lang, 'sendTextOrMedia'))
			return
		}

		chatMediaStore.delete(chatKey)

		const subdomain = ctx.state.subdomain
		const lang = s.lang

		if (subdomain) {
			const apiUrl = getApiUrl(subdomain)

			try {
				const mediaWithUrls = []
				for (const m of allMediaIds) {
					if (!ALLOWED_MEDIA_TYPES.has(m.type)) continue
					try {
						const file = await ctx.telegram.getFile(m.id)
						const fileUrl = `https://api.telegram.org/file/bot${botToken}/${file.file_path}`
						mediaWithUrls.push({ type: m.type, url: fileUrl, file_id: m.id })
					} catch (e) {
						console.error('getFile error:', m.id, e.message)
					}
				}
				const body = {
					name: s.name,
					phone: s.phone,
					text: (s.complaintText || '').trim(),
					media: mediaWithUrls,
				}

				log('API send:', {
					url: apiUrl,
					mediaCount: mediaWithUrls.length,
					bodyMedia: body.media?.length,
				})

				const resp = await fetch(apiUrl, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(body),
				})
				if (!resp.ok) {
					console.error('API complaint error:', resp.status, await resp.text())
				}
			} catch (e) {
				console.error('API complaint fetch error:', e)
			}
		} else {
			console.warn('No subdomain in context, complaint not sent to API')
		}

		ctx.session = { step: STEPS.LANG }
		const newKb = Markup.keyboard([
			[Markup.button.text(t(lang, 'newComplaintBtn'))],
		]).resize()
		await ctx.reply(t(lang, 'thanks'), newKb)
	}

	return bot
}

const botCache = new Map()

function getBot(botToken) {
	let bot = botCache.get(botToken)
	if (!bot) {
		bot = createBot(botToken)
		botCache.set(botToken, bot)
	}
	return bot
}

const app = express()
app.use(express.json())

app.post('/feedback/:botToken', (req, res) => {
	const botToken = req.params.botToken
	const host = req.hostname || req.headers.host?.split(':')[0] || ''
	const subdomain = getSubdomain(host)
	log('webhook:', {
		host,
		subdomain,
		botTokenLen: botToken?.length,
		updateId: req.body?.update_id,
	})

	const bot = getBot(botToken)
	requestContext.run({ subdomain, botToken }, () => {
		bot.handleUpdate(req.body)
	})
	res.status(200).send('OK')
})

app.listen(PORT, () => {
	console.log(`Feedback bot webhook on port ${PORT}`)
})
