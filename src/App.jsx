import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import AppLayout from './layouts/AppLayout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
const Home = lazy(() => import('./pages/Home.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Assignments = lazy(() => import('./pages/Assignments.jsx'))
const Assignment = lazy(() => import('./pages/Assignment.jsx'))
const StudyPlan = lazy(() => import('./pages/StudyPlan.jsx'))
const Resources = lazy(() => import('./pages/Resources.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))

// Every page is lazy-loaded (code splitting): the browser downloads a page's code only when
// the user first visits it, so the first load is smaller.
// Multi-page SPA structure with nested routes:
//   AppLayout (nav + footer + <Outlet/>)
//     ├─ "/"                      public landing + sign in
//     ├─ ProtectedRoute           redirects to "/" when signed out
//     │    ├─ /dashboard, /assignments, /assignments/:id, /resources, /profile
//     │    └─ ProtectedRoute role="student" → /study-plan
//     └─ *                        404
export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Home />} />

        <Route element={<ProtectedRoute />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="assignments" element={<Assignments />} />
          <Route path="assignments/:id" element={<Assignment />} />
          <Route path="resources" element={<Resources />} />
          <Route path="profile" element={<Profile />} />
        </Route>

        <Route element={<ProtectedRoute role="student" />}>
          <Route path="study-plan" element={<StudyPlan />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
