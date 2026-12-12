import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('rsms_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle 401 globally: an expired or invalid session sends the user back to
// the login page. A 401 from the login request itself only means "wrong email
// or password", so it is left for the login form to show; redirecting there
// would reload the page and wipe the error message before it can be read.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = String(error.config?.url ?? '').includes('/auth/login')
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('rsms_token')
      localStorage.removeItem('rsms_user')
      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  }
)

export default api
/**
 * The API's error message for a failed request, or the fallback when the
 * request never got a response or the response carries no message.
 */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const data: unknown = axios.isAxiosError(err) ? err.response?.data : undefined
  const message = (data as { message?: string } | undefined)?.message
  return message ?? fallback
}
