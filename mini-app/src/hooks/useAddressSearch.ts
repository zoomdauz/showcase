import { YmapsSuggestResult } from '@/types/yandex-maps'
import { logger } from '@/utils/logger'
import axios from 'axios'
import { useCallback, useEffect, useRef, useState } from 'react'

interface SearchState {
	isLoading: boolean
	canSearchAddress: boolean
	results: YmapsSuggestResult[]
	error: string
}

// Минимальная длина запроса, задержка дебаунса и окно/лимит подсказок.
const MIN_QUERY_LENGTH = 3
const SEARCH_DEBOUNCE_MS = 400
const SEARCH_RESULTS_LIMIT = 10
const SEARCH_SPAN = '0.35,0.35'

const EMPTY_STATE: SearchState = {
	isLoading: false,
	canSearchAddress: false,
	results: [],
	error: '',
}

export const useAddressSearch = (center: number[]) => {
	const [searchState, setSearchState] = useState<SearchState>(EMPTY_STATE)

	// Держим актуальный центр в ref, чтобы колбэки поиска оставались стабильными
	// и не пересоздавались на каждое перемещение карты (центр меняется при драге).
	const centerRef = useRef(center)
	useEffect(() => {
		centerRef.current = center
	}, [center])

	const searchAbortControllerRef = useRef<AbortController | null>(null)
	const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null)
	const blurTimeoutRef = useRef<NodeJS.Timeout | null>(null)

	const searchAddress = useCallback(
		async (query: string, controller: AbortController) => {
			try {
				const [lat, lng] = centerRef.current
				const response = await axios.get(
					`https://geocode-maps.yandex.ru/1.x/`,
					{
						params: {
							apikey: import.meta.env.VITE_YANDEX_GEOCODER_API_KEY,
							format: 'json',
							geocode: query,
							region: 'uz',
							lang: 'ru_RU',
							rspn: 1,
							ll: `${lng},${lat}`,
							spn: SEARCH_SPAN,
							results: SEARCH_RESULTS_LIMIT,
							origin: 'suggest-maps',
						},
						signal: controller.signal,
					},
				)

				if (controller.signal.aborted) return
				const results: YmapsSuggestResult[] =
					response.data?.response?.GeoObjectCollection?.featureMember ?? []
				setSearchState(prev => ({ ...prev, results, isLoading: false }))
			} catch (error) {
				if (axios.isCancel(error)) return
				logger.error('Search error:', error)
				setSearchState(prev => ({ ...prev, results: [], isLoading: false }))
			}
		},
		[],
	)

	const debouncedSearch = useCallback(
		(query: string) => {
			searchAbortControllerRef.current?.abort()
			if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)

			const trimmed = query.trim()
			if (trimmed.length < MIN_QUERY_LENGTH) {
				setSearchState(prev => ({ ...prev, results: [], isLoading: false }))
				return
			}

			// Спиннер показываем сразу на время дебаунса — без «мигания» пустого списка.
			setSearchState(prev => ({ ...prev, isLoading: true }))
			const controller = new AbortController()
			searchAbortControllerRef.current = controller
			searchTimeoutRef.current = setTimeout(() => {
				searchAddress(trimmed, controller)
			}, SEARCH_DEBOUNCE_MS)
		},
		[searchAddress],
	)

	const handleInputChange = useCallback(
		(value: string) => {
			if (!value) {
				searchAbortControllerRef.current?.abort()
				if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
				setSearchState(prev => ({
					...prev,
					results: [],
					isLoading: false,
					error: '',
				}))
				return
			}

			setSearchState(prev => ({ ...prev, canSearchAddress: true, error: '' }))
			debouncedSearch(value)
		},
		[debouncedSearch],
	)

	const handleInputFocus = useCallback(() => {
		if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current)
		setSearchState(prev => ({
			...prev,
			canSearchAddress: true,
			results: [],
			isLoading: false,
		}))
	}, [])

	const handleInputBlur = useCallback(() => {
		blurTimeoutRef.current = setTimeout(() => {
			setSearchState(prev => ({ ...prev, canSearchAddress: false }))
		}, 200)
	}, [])

	const resetSearch = useCallback(() => {
		searchAbortControllerRef.current?.abort()
		if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
		setSearchState(EMPTY_STATE)
	}, [])

	// Cleanup при размонтировании
	const cleanup = useCallback(() => {
		searchAbortControllerRef.current?.abort()
		if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
		if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current)
	}, [])

	return {
		searchState,
		handleInputChange,
		handleInputFocus,
		handleInputBlur,
		resetSearch,
		cleanup,
	}
}
