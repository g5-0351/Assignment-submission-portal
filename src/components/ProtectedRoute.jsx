import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import AsyncState from './AsyncState.jsx'

// Layout-style route guard: renders the child routes via <Outlet/> only if allowed.
export default function ProtectedRoute({ role }) {
  const { user, loading } = useAuth()
  if (loading) return <AsyncState status="loading" rows={3} />
  if (!user) return <Navigate to="/" replace />
  if (role && user.role !== role) return <Navigate to="/dashboard" replace />
  return <Outlet />
}
