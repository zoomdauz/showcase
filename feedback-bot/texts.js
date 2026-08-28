/** @type {Record<'uz'|'ru'|'en', Record<string, string>>} */
const texts = {
	uz: {
		welcome:
			'Assalomu alaykum! \n\nBu bot orqali shikoyatlaringizni yuborishingiz mumkin. Shikoyat yuborish uchun tilni tanlang.',
		langChoose: 'Tilni tanlang / Выберите язык / Choose language',
		askName: 'Iltimos, ismingizni kiriting:',
		askPhone: 'Telefon raqamingizni yuborish uchun tugmani bosing:',
		sharePhone: '📱 Raqamni yuborish',
		askComplaint:
			'Shikoyat matnini yozing yoki foto, video yoki audio yuboring. Tayyor bo\'lgach "Yuborish" tugmasini bosing:',
		submitBtn: '✅ Yuborish',
		thanks:
			"Rahmat! Shikoyatingiz qabul qilindi. Tez orada siz bilan bog'lanamiz.",
		invalidPhone: 'Iltimos, telefon raqamingizni tugma orqali yuboring.',
		sendTextOrMedia: 'Iltimos, matn yozing yoki fayl yuboring.',
		fileTooBig: 'Fayl juda katta (maks. 20MB).',
		added: "Qo'shildi. Yuborish uchun tugmani bosing.",
		newComplaintBtn: '🔄 Yangi shikoyat',
	},
	ru: {
		welcome:
			'Здравствуйте!\n\nЧерез этого бота вы можете отправить жалобу. Выберите язык для продолжения.',
		langChoose: 'Выберите язык:',
		askName: 'Пожалуйста, введите ваше имя:',
		askPhone: 'Нажмите кнопку, чтобы поделиться номером телефона:',
		sharePhone: '📱 Поделиться номером',
		askComplaint:
			'Напишите текст жалобы или прикрепите фото, видео или аудио. Когда будет готово — нажмите "Отправить":',
		submitBtn: '✅ Отправить',
		thanks:
			'Спасибо! Ваша жалоба принята. Мы свяжемся с вами в ближайшее время.',
		invalidPhone: 'Пожалуйста, поделитесь номером через кнопку.',
		sendTextOrMedia: 'Пожалуйста, напишите текст или прикрепите файл.',
		fileTooBig: 'Файл слишком большой (макс. 20MB).',
		added: 'Добавлено. Нажмите кнопку для отправки.',
		newComplaintBtn: '🔄 Новая жалоба',
	},
	en: {
		welcome:
			'Hello!\n\nYou can submit a complaint through this bot. Choose your language to continue.',
		langChoose: 'Choose language:',
		askName: 'Please enter your name:',
		askPhone: 'Press the button to share your phone number:',
		sharePhone: '📱 Share phone number',
		askComplaint:
			'Write your complaint or attach a photo, video or audio. When ready, press "Submit":',
		submitBtn: '✅ Submit',
		thanks:
			'Thank you! Your complaint has been received. We will contact you soon.',
		invalidPhone: 'Please share your number via the button.',
		sendTextOrMedia: 'Please write text or attach a file.',
		fileTooBig: 'File too large (max 20MB).',
		added: 'Added. Press the button to submit.',
		newComplaintBtn: '🔄 New complaint',
	},
}

module.exports = { texts }
