import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SystemState {
	primary_color: string
	secondary_color: string
	language_selected: boolean
	brand_selected: string | null
	setPrimaryColor: (color: string) => void
	setSecondaryColor: (color: string) => void
	setLanguageSelected: (value: boolean) => void
	setBrandSelected: (brand: string) => void
}

type LegacySystemState = Partial<SystemState> & {
	langualge_selected?: boolean
}

export const useSystemStore = create<SystemState>()(
	persist(
		set => ({
			primary_color: '#409c58',
			secondary_color: '#676767',
			language_selected: false,
			brand_selected: null,

			setPrimaryColor: color => {
				set(() => ({ primary_color: color }))
			},
			setSecondaryColor: color => {
				set(() => ({ secondary_color: color }))
			},
			setLanguageSelected: value => {
				set(() => ({ language_selected: value }))
			},
			setBrandSelected: brandId => {
				set(() => ({ brand_selected: brandId }))
			},
		}),
		{
			name: '_zs',
			version: 2,
			// v1: { langualge_selected: boolean } (опечатка)
			// v2: { language_selected: boolean }
			migrate: (persistedState, version): SystemState => {
				const legacy = persistedState as LegacySystemState | undefined
				if (version < 2 && legacy && 'langualge_selected' in legacy) {
					const { langualge_selected, ...rest } = legacy
					return {
						...(rest as SystemState),
						language_selected: langualge_selected ?? false,
					}
				}
				return persistedState as SystemState
			},
		},
	),
)
