import { Input } from '@heroui/react'
import React from 'react'
import { Control, Controller, FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

// Распознаём ZOD-ключ (UPPER_SNAKE_CASE) и переводим его. Иначе считаем, что
// сообщение уже локализовано (legacy-формы передают t('...') в rules.message).
const ZOD_KEY_RE = /^[A-Z][A-Z0-9_]*$/
const localizeError = (
	msg: string | undefined,
	t: (k: string) => string,
): string => {
	if (!msg) return ''
	return ZOD_KEY_RE.test(msg) ? t(msg) : msg
}

const formatPhoneNumber = (input: string): string => {
	const digits = input.replace(/\D/g, '') // Remove non-digits
	const formatted = digits.replace(
		/^(\d{1,3})(\d{0,2})(\d{0,3})(\d{0,2})(\d{0,2})/,
		(_match, g1, g2, g3, g4, g5) => {
			let result = `+${g1}`
			if (g2) result += ` ${g2}`
			if (g3) result += ` ${g3}`
			if (g4) result += `-${g4}`
			if (g5) result += `-${g5}`
			return result
		}
	)

	return formatted.slice(0, 17)
}

interface PhoneComponentProps {
	name: string
	label: string
	isRequired: boolean
	isReadOnly: boolean
	// Контролы у нас типизированы под разные формы (ICheckoutForm, IAuthForm и т.п.).
	// Здесь нужен universal-control для встраивания в любую — оставляем FieldValues.
	control: Control<FieldValues>
	value?: string
	/** Ссылка на нативный input (для programmatic focus после открытия модалки и т.п.) */
	inputRef?: React.Ref<HTMLInputElement | null>
}

const PhoneComponent: React.FC<PhoneComponentProps> = ({
	name,
	label,
	isRequired,
	isReadOnly,
	control,
	value,
	inputRef: inputRefProp,
}) => {
	const { t } = useTranslation()

	return (
		<Controller
			name={name}
			control={control}
			defaultValue={formatPhoneNumber(value || '+998')}
			rules={{
				required: isRequired ? t('PHONE_NUMBER_REQUIRED') : false,
				pattern: {
					value: /^\+998 \d{2} \d{3}-\d{2}-\d{2}$/,
					message: t('PHONE_NUMBER_INCORRECT'),
				},
			}}
			render={({ field, fieldState }) => {
				const { ref: rhfRef, ...fieldRest } = field
				return (
					<div>
						<Input
							isReadOnly={isReadOnly}
							isRequired={isRequired}
							{...fieldRest}
							ref={(el: HTMLInputElement | null) => {
								rhfRef(el)
								if (typeof inputRefProp === 'function') {
									inputRefProp(el)
								} else if (inputRefProp) {
									;(inputRefProp as React.MutableRefObject<HTMLInputElement | null>).current =
										el
								}
							}}
							autoComplete='off'
							inputMode='numeric'
							label={label}
							placeholder='+998 99 123-45-67'
							variant='bordered'
							onChange={e => field.onChange(formatPhoneNumber(e.target.value))}
							type='tel'
							onBlur={field.onBlur}
							isInvalid={!!fieldState?.error}
							errorMessage={localizeError(fieldState?.error?.message, t)}
						/>
					</div>
				)
			}}
		/>
	)
}

export default PhoneComponent
