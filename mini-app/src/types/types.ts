import { CalendarDate, TimeInputValue } from '@heroui/react'

export interface IAuthor {
	id: string
	name: string
}
export interface IBase {
	id: string
	created: IAuthor
	created_at: string
	updated: IAuthor
	updated_at: string
	is_active: boolean
	is_deleted: boolean
}
export interface IRegionsList {
	id: string
	name_ru: string
}
export interface ICountryList {
	id: string
	name_ru: string
}

export interface IUser {
	id: string
	name: string
	phone: string
	lang: string
	birthday: string
	gender: string
	system: string
}

export interface ISlider {
	id: number
	url: string
	name_ru: string
	name_uz: string
	name_en: string
	description_ru: string
	description_uz: string
	description_en: string
	image_ru: string
	image_uz: string
	image_en: string
	mobile_image_ru: string
	mobile_image_uz: string
	mobile_image_en: string
	position: number
}

export interface IGallery {
	id: number
	cover: string
	name_ru: string
	name_uz: string
	name_en: string
	description_ru: string
	description_uz: string
	description_en: string
}

export interface IPage {
	id: number
	url: string
	image: string
	title_ru: string
	title_uz: string
	title_en: string
	text_ru: string
	text_uz: string
	text_en: string
	position: number
}

export interface INews {
	id: number
	url: string
	image: string
	mobile_image: string
	title_ru: string
	title_uz: string
	title_en: string
	description_ru: string
	description_uz: string
	description_en: string
	text_ru: string
	text_uz: string
	text_en: string
}

export interface IStatus {
	id: number
	code: string
	description_ru: string
	description_uz: string
	description_en: string
}

export interface IPayment {
	id: string
	code: string
	type: string
	logo: string
	name_ru: string
	name_uz: string
	name_en: string
	position: number
	is_active_delivery: boolean
	is_active_pickup: boolean
	is_active_table: boolean
}

export interface ITerminal {
	id: string
	url: string
	name_ru: string
	name_uz: string
	name_en: string
	address_ru: string
	address_uz: string
	address_en: string
	description_ru: string
	description_uz: string
	description_en: string
	latitude: number
	longitude: number
	phone: string
	open_time: string
	close_time: string
	su_open_time: string
	su_close_time: string
	time: string
	self_time: string
}

export interface IGroup {
	id: string
	parent_id: string
	url: string
	smile: string
	name_ru: string
	name_uz: string
	name_en: string
	description_ru: string
	description_uz: string
	description_en: string
	image: string
	position: number
	price: number
}

export interface IProduct {
	id: string
	parent_id: string
	url: string
	smile: string
	name_ru: string
	name_uz: string
	name_en: string
	description_ru: string
	description_uz: string
	description_en: string
	image: string
	unit: string
	position: number
	price: number
	old_price: number
	from_price: number
	min_order_amount: number
	in_stop_list: boolean
	has_modifier: boolean
	calories: number
	proteins: number
	fats: number
	carbohydrates: number
	food_energy: number
	fiber: number
	sugars: number
	measure: number
	measure_unit: string
	is_new: boolean
	is_recommended: boolean
	group_modifiers: IProductModifierGroup[]
	modifiers: IProductModifier[]
	sizes: IProductSize[]
}

export interface IProductSize {
	id: string
	name_ru: string
	name_uz: string
	name_en: string
	price: number
	image: string
	position: number
	is_default: boolean
}
export interface IModifierGroup {
	id: string
	parent_id: string
	organization_id: string
	url: string
	name_ru: string
	name_uz: string
	name_en: string
	description_ru: string
	description_uz: string
	description_en: string
}

export interface IModifier {
	id: string
	parent_id: string
	organization_id: string
	url: string
	smile: string
	name_ru: string
	name_uz: string
	name_en: string
	description_ru: string
	description_uz: string
	description_en: string
	image: string
	position: number
	price: number
}

export interface IProductModifierGroup {
	id: string
	group_id: string
	organization_id: string
	modifier_id: string
	product_id: string
	name_ru: string
	name_uz: string
	name_en: string
	image: string
	default_amount: number
	max_amount: number
	min_amount: number
	required: number
	child: IProductModifierChild[]
}
export interface IProductModifierChild {
	id: string
	group_id: string
	organization_id: string
	modifier_id: string
	product_id: string
	name_ru: string
	name_uz: string
	name_en: string
	image: string
	default_amount: number
	max_amount: number
	min_amount: number
	position: number
	price: number
	required: number
}
export interface IProductModifier {
	id: string
	group_id: string
	organization_id: string
	modifier_id: string
	product_id: string
	name_ru: string
	name_uz: string
	name_en: string
	image: string
	default_amount: number
	max_amount: number
	min_amount: number
	position: number
	price: number
	required: number
}

export interface IProductRequirement {
	product_id: string
	required_id: string
	min_amount: number
	max_amount: number
	amount: number
	is_equal_amount: boolean
}

export interface IMenuRequirement {
	product_id: string
	min_amount: number
	max_amount: number
	amount: number
}
export interface IRequirement {
	id: string
	amount: number
}

export interface IDeliveryTariffs {
	id: number
	type: string
	base_price: number
	min_distance_km: number
	price_per_km: number
	detail: IDeliveryTariffsDetail[]
	terminals: IDeliveryTariffsTerminal[]
}

export interface IDeliveryTariffsDetail {
	id: number
	delivery_price: number
	distance_from: number
	distance_to: number
	order_price_from: number
	order_price_to: number
}

export interface IDeliveryTariffsTerminal {
	terminal_id: string
}

export interface IData {
	brand: string
	multi_brand: string
	brands: IBrand[]
	cashback_enabled: string
	cashback_telegram: string
	cashback_max_percent: string
	cdn_url: string
	primary_color: string
	secondary_color: string
	checkByPolygon: string
	delivery_available: string
	pickup_available: string
	yandex_map_key: string
	map_center_latitude: string
	map_center_longitude: string
	hide_delivery_price: string
	min_order_price: string
	min_order_price_pickup: string
	telegram_google_analytics: string
	telegram_google_tag_manager: string
	telegram_yandex_metrika: string
	to_the_door_enabled: string
	to_the_door_price: string
	allow_pre_order_on_another_day: string
	access_modifier_quantity: string

	pages: IPage[]
	news: INews[]
	galleries: IGallery[]
	sliders: ISlider[]

	payments: IPayment[]
	statuses: IStatus[]
	confirms: string[][]
	terminals: ITerminal[]
	socialLinks: string[][]
}

export interface IBrand {
	id: number
	name: string
	brand: string
}

export interface IMenu {
	menu_id: string
	groups: IGroup[]
	products: IProduct[]
	requirements: IProductRequirement[]
	menu_requirements: IMenuRequirement[]
}

export interface IStopList {
	product_id: string
	amount: number
}

export interface IAuthForm {
	phone: string
	code: string
	name: string
	birthdate: string
	gender: string
}
export interface IFavorites {
	id: string
	time: number
}
export interface ICartModifierGroup {
	id?: string
	modifier: ICartModifier[]
}
export interface ICartModifier {
	modifier_id: string
	quantity: number
}
export interface ICartItem {
	cart_item_id: string
	product_id: string
	size_id: string
	quantity: number
	modifiers: ICartModifierGroup[]
	editable: boolean
}

export interface ICartModifierView {
	group_id: string
	modifier_id: string
	name: string
	price: number
	quantity: number
}

export interface ICartView {
	cart_item_id: string
	product_id: string
	size_id: string
	name: string
	url: string
	image: string
	price: number
	quantity: number
	min_order_amount: number
	editable: boolean
	size: IProductSize | null
	modifiers: ICartModifierView[]
}

export interface IAddress {
	id: number
	name: string
	address: string
	home: string
	entrance: string
	floor: string
	apartment: string
	point: string
	latitude: string
	longitude: string
	system: string
}

export interface INotification {
	id: number
	type: string
	language: string
	file: string
	title: string
	text: string
	date: string
	system: string
}

export interface ICheckoutForm {
	type: string | null
	name: string | null
	phone: string | null
	secondPhone: string | null
	addressId: number | null
	addressName: string | null
	address: string | null
	home: string | null
	entrance: string | null
	floor: string | null
	apartment: string | null
	point: string | null
	deliveryDate: CalendarDate | null
	deliveryTime: TimeInputValue | null
	items: ICartItem[]
	payment: string | null
	cashback: number | null
	comment: string | null
	promocode: string | null
	to_the_door: boolean | null
	system: string
}

export interface ITelegramUser {
	id: number
	first_name: string
	last_name: string
	username: string
	language_code: string
	is_premium: boolean
	allows_write_to_pm: boolean
	photo_url: string
	text: string
	date: string
	system: string
}

// Yandex Metrika типы
export interface IYandexMetrikaEvent {
	action: string
	params?: Record<string, unknown>
}

export interface IYandexMetrikaUserParams {
	[key: string]: string | number | boolean
}

export interface ICheckoutRequest {
	order_type: string
	language: string
	platform: string
	account_id: number | null
	menu_id: string
	terminal_id: string
	latitude: string | null
	longitude: string | null
	payment_type: string | null
	cashback: number
	promocode: string | null
	items: ICheckoutItem[]
	to_the_door: boolean | null
	comment: string | null
}
export interface ICheckoutItem {
	cart_item_id: string
	product_id: string
	size_id: string
	quantity: number
	modifiers: ICheckoutModifier[]
	comment: string | null
}
export interface ICheckoutModifier {
	modifier_id: string
	quantity: number
}
export interface ICheckoutError {
	code: string
	message: string
}
export interface ICheckoutResponse {
	summary: ICheckoutSummary
	items: ICheckoutResponseItem[]
	errors: ICheckoutError[]
	promotions: string[]
	delivery_info: ICheckoutDeliveryInfo | null
	promo_code_status: IPromoCodeStatus | null
	can_proceed: boolean
}

export interface ICheckoutSummary {
	terminal_id: string
	menu_id: string
	subtotal: number
	discount: number
	cashback: number
	total: number
}
export interface ICheckoutResponseModifier {
	modifier_id: string
	name: string
	unit_price: number
	quantity: number
	subtotal: number
	is_available: boolean
}
export interface ICheckoutResponseItem {
	cart_item_id: string
	category_id: string
	product_id: string
	size_id: string
	url: string
	image: string
	name: string
	size: string
	description: string
	category: string
	unit_price: number
	quantity: number
	subtotal: number
	discount_amount: number
	min_order_amount: number
	final_price: number
	modifiers: ICheckoutResponseModifier[]
	comment: string | null
	is_available: boolean
	is_editable: boolean
	applied_promotions: string[]
}
export interface ICheckoutDeliveryInfo {
	distance: number
	delivery_price: number
	delivery_minutes: number
}
export interface IPromoCodeStatus {
	code: string
	is_valid: boolean
	is_applied: boolean
	error: string
}

export interface IOrder {
	id: number
	has_feedback?: boolean
	terminal: ITerminal
	order_type: IOrderType
	number: string
	date: string
	name: string
	phone: string
	second_phone: string
	commentary: string
	is_self_service: boolean
	is_paid: boolean
	status: number
	discount: number
	cashback: number
	total: number
	delivery_price: number
	distance: number
	promo_code: string
	longitude: string
	latitude: string
	city: string
	district: string
	street: string
	home: string
	entrance: string
	floor: string
	apartment: string
	point: string
	comment: string
	system: string
	items: IOrderItem[]
	payment_type: IPayment
	courier: ICourier
	statuses: IStatus
	cancel_reason: string
	payment_url: string
}

export interface IOrderItem {
	id: number
	menu_id: string
	product_id: string
	image: string
	name: string
	price: number
	discount: number
	amount: number
	status: number
	editable: boolean
	comment: string
	size?: IOrderSize
	modifiers?: IOrderModifier[]
}
export interface IOrderSize {
	id: string
	name_ru: string
	name_uz: string
	name_en: string
}
export interface IOrderModifier {
	id: string
	name: string
	price: number
	amount: number
}

export interface ICourier {
	id: string
	name: string
	phone: string
	latitude: string
	longitude: string
}

export interface IOrderType {
	id: string
	name: string
}
