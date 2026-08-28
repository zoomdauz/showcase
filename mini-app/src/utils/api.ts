import { useAuthStore } from '@/stores/useAuthStore'
import logger from '@/utils/logger'
import { refreshToken } from '@/utils/requests'
import axios, {
	AxiosError,
	AxiosResponse,
	InternalAxiosRequestConfig,
} from 'axios'

const BASE_URL = import.meta.env.DEV
	? import.meta.env.VITE_API_BASE_URL_DEV
	: `https://${window.location.hostname}/backend/api`

// Define interfaces for better type safety
interface AuthTokenResponse {
	access_token: string
	refresh_token?: string
}

interface AuthState {
	access_token: string | null
	refresh_token: string | null
	logIn: (tokens: { access_token: string; refresh_token: string }) => void
	logOut: () => void
}

const api = axios.create({
	baseURL: BASE_URL,
	timeout: 10000, // 10 second timeout for better UX
	headers: {
		Accept: 'application/json',
		'Content-Type': 'application/json',
	},
	// Enable cookies for CSRF protection if needed
	// withCredentials: true,
})

// Request interceptor with proper typing
api.interceptors.request.use(
	async (
		config: InternalAxiosRequestConfig,
	): Promise<InternalAxiosRequestConfig> => {
		const { access_token } = useAuthStore.getState() as AuthState
		if (access_token && config.headers) {
			config.headers.Authorization = `Bearer ${access_token}`
		}
		return config
	},
	(error: AxiosError) => Promise.reject(error),
)

// Response interceptor with enhanced error handling
api.interceptors.response.use(
	(response: AxiosResponse) => response,
	async (error: AxiosError) => {
		const originalRequest = error.config as InternalAxiosRequestConfig & {
			_retry?: boolean
		}

		// Handle 401 errors with token refresh
		if (
			error.response?.status === 401 &&
			originalRequest &&
			!originalRequest._retry
		) {
			originalRequest._retry = true
			return handleTokenRefresh(originalRequest)
		}

		// Enhanced error logging
		logger.error('API Error:', {
			status: error.response?.status,
			statusText: error.response?.statusText,
			data: error.response?.data,
			url: error.config?.url,
		})

		return Promise.reject(error)
	},
)

// Очередь refresh: параллельные 401 ждут одного запроса /refresh/.
// Это устраняет race condition, при котором N просроченных запросов
// триггерили N независимых вызовов refresh.
let refreshPromise: Promise<string | null> | null = null

async function performRefresh(): Promise<string | null> {
	const { refresh_token, logIn, logOut } = useAuthStore.getState() as AuthState

	if (!refresh_token) {
		logOut()
		window.location.href = '/'
		return null
	}

	try {
		// refreshToken() из requests.ts возвращает уже res.data.
		// Поддерживаем оба формата на случай, если backend меняет схему:
		// прямой { access_token, ... } или { data: { access_token, ... } }.
		const raw = (await refreshToken(refresh_token)) as unknown
		const data: AuthTokenResponse | undefined =
			raw && typeof raw === 'object'
				? 'access_token' in (raw as object)
					? (raw as AuthTokenResponse)
					: (raw as { data?: AuthTokenResponse }).data
				: undefined

		if (data?.access_token) {
			logIn({
				access_token: data.access_token,
				refresh_token: data.refresh_token || refresh_token,
			})
			return data.access_token
		}

		throw new Error('Invalid token response')
	} catch (error) {
		logger.error('Token refresh failed:', error)
		logOut()
		window.location.href = '/'
		return null
	}
}

function getFreshToken(): Promise<string | null> {
	if (!refreshPromise) {
		refreshPromise = performRefresh().finally(() => {
			refreshPromise = null
		})
	}
	return refreshPromise
}

const handleTokenRefresh = async (
	originalRequest: InternalAxiosRequestConfig,
): Promise<AxiosResponse> => {
	const token = await getFreshToken()
	if (!token) {
		return Promise.reject(new Error('Token refresh failed'))
	}

	if (originalRequest.headers) {
		originalRequest.headers.Authorization = `Bearer ${token}`
	}
	return api(originalRequest)
}

export default api
