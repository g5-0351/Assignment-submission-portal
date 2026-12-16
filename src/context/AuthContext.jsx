import { createContext, useContext, useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import api, { TOKEN_KEY } from '../lib/api'
import { loadPlan, resetAssignments, resetPlan } from '../store/slices'

// Context API: "who is signed in" is needed almost everywhere (nav, guards, every page),
// so it is global state. Passing it through props would mean drilling it through every layer.
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const dispatch = useDispatch()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY)) // true while we check a saved login

  // On page refresh: if a token is saved, ask the server who it belongs to.
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user)
        dispatch(loadPlan())
      })
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false))
  }, [dispatch])

  // Shared by login and register: both return { token, user } on success.
  async function authenticate(path, body) {
    try {
      const res = await api.post(path, body)
      localStorage.setItem(TOKEN_KEY, res.data.token)
      setUser(res.data.user)
      dispatch(loadPlan()) // each user has their own study plan
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  }

  const value = {
    user,
    loading,
    login: (creds) => authenticate('/auth/login', creds),
    register: (data) => authenticate('/auth/register', data),
    logout() {
      localStorage.removeItem(TOKEN_KEY)
      setUser(null)
      dispatch(resetPlan())
      dispatch(resetAssignments())
    },
    async updateProfile(changes) {
      try {
        const res = await api.put('/auth/me', changes)
        setUser(res.data.user)
        return { ok: true }
      } catch (err) {
        return { ok: false, error: err.message }
      }
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
