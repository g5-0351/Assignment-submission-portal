// All talking to the backend goes through this one axios instance.
// VITE_API_URL comes from the .env file (see .env.example). Locally it is "/api",
// which Vite forwards to the Express server (see vite.config.js).
import axios from 'axios'

export const TOKEN_KEY = 'asp_token'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 10000 })

// Request interceptor: attach the login token to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Response interceptor: turn any failure into an Error with a message a user can read.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    err.message = err.response?.data?.error || (err.request ? 'Cannot reach the server. Is it running?' : err.message)
    return Promise.reject(err)
  }
)

export default api
