'use strict'

// Юнит-тесты buildEntryUrl без внешних зависимостей: node --test link.test.js
const test = require('node:test')
const assert = require('node:assert')
const { buildEntryUrl } = require('./link')

const base = 'https://cakelab.uz:3003/'

test('без payload — URL не меняется', () => {
	assert.strictEqual(buildEntryUrl(base, undefined), base)
	assert.strictEqual(buildEntryUrl(base, ''), base)
})

test('рекламный payload — добавляет ?z=<clickId> (префикс снят)', () => {
	assert.strictEqual(buildEntryUrl(base, 'zABC123'), `${base}?z=ABC123`)
})

test('пустой clickId после префикса — URL не меняется', () => {
	assert.strictEqual(buildEntryUrl(base, 'z'), base)
})

test('не наш payload (без префикса z) — не трогаем', () => {
	assert.strictEqual(buildEntryUrl(base, 'other'), base)
})

test('clickId, начинающийся с z — снимается только префикс', () => {
	assert.strictEqual(buildEntryUrl(base, 'zzABC'), `${base}?z=zABC`)
})

test('URL с существующим query — используется &', () => {
	assert.strictEqual(
		buildEntryUrl('https://x.uz/?a=1', 'zABC'),
		'https://x.uz/?a=1&z=ABC',
	)
})
