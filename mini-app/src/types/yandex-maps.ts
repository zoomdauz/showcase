/**
 * Минимальные типы для Yandex Maps API, которые мы используем в mini-app.
 * Полный SDK не покрываем — только подмножество, нужное для геокодирования и
 * получения центра карты. Если нужна работа с метками/коллекциями — добавляй
 * методы по доке: https://yandex.ru/dev/jsapi-v2-1/doc/
 */

export interface YmapsGeoObject {
	getAddressLine(): string
	getLocalities(): string[]
	getThoroughfare(): string
	getPremise(): string
	getPremiseNumber(): string
}

export interface YmapsGeocodeResult {
	geoObjects: { get(index: number): YmapsGeoObject }
}

/** Глобальный объект Yandex Maps SDK (window.ymaps). */
export interface YmapsApi {
	geocode(coords: number[]): Promise<YmapsGeocodeResult>
}

/** Инстанс карты, который react-yandex-maps отдаёт через ref. */
export interface YmapMapInstance {
	setCenter(coords: number[]): void
	setZoom(zoom: number): void
	getCenter(): number[]
}

/** Событие boundschange в react-yandex-maps. */
export interface YmapBoundsChangeEvent {
	originalEvent: {
		map: YmapMapInstance
	}
}

/** Результат прямого геокодирования (подсказка адреса в поиске). */
export interface YmapsSuggestResult {
	GeoObject: {
		name: string
		description: string
		Point: { pos: string }
	}
}
