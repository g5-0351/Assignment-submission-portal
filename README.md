# Assignment Submission Portal (v3: PE-III update)

Teachers post assignments, students submit work and build a study plan.
**New in v3:** a real backend (Express + Supabase Postgres database), full CRUD, modal/tabs/sort/pagination,
tests, performance optimisation and deployment config.

## How to run it

1. Install Node.js 18 or newer (check with `node -v`).
2. Create a free Supabase project and copy its connection string (see **Supabase setup** below).
3. Open a terminal in this folder (the one with `package.json`).
4. `npm install`
5. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `JWT_SECRET`.
6. `npm run dev` (starts the API on port 5000 **and** the website on port 5173 together)
7. Open http://localhost:5173
8. Create a **Teacher** account, post an assignment. Sign out, create a **Student** account, submit work.

Other commands: `npm test` (Jest tests), `npm run build` (production build), `npm start` (API only).
The tables are created automatically the first time the server starts. You can see the data in Supabase under **Table Editor**.
The Resources page needs internet (Google Books API).

## Supabase setup

1. Go to https://supabase.com, sign up, then **New project**.
2. Give it a name, set a **database password** (letters and numbers only, and save it), choose the region closest to you
   (for India: South Asia / Mumbai), and click **Create**. Wait about 2 minutes.
3. Click the **Connect** button at the top of the dashboard. Choose type **URI** and method **Session pooler**, then copy the string.
   (Use Session pooler, not "Direct connection": direct is IPv6-only and fails on many networks.)
4. Replace `[YOUR-PASSWORD]` in that string with your real password.
5. Paste it into `.env` as `DATABASE_URL=...`.
6. Run `npm run dev`. The terminal should say `Connected to the database.`

Free Supabase projects pause after about a week without use. Open the dashboard and click **Restore** if that happens.

## Architecture

```
React (Vite)  --axios-->  /api  -->  Express server  -->  Supabase (Postgres)
 Redux + Context                      JWT login + bcrypt passwords
```

## Syllabus mapping (PE-I, II and III)

| Topic | Where |
| --- | --- |
| Database + REST API | `server/db.js` (Supabase Postgres, tables, SQL), `server/index.js` (routes) |
| Axios, loading / retry / error states | `src/lib/api.js` (interceptors), `components/AsyncState.jsx`, thunks in `store/slices.js` |
| CRUD workflow | Create / edit / delete assignments (`pages/Assignments.jsx`), submissions, study plan |
| Modal | `components/Modal.jsx` (create, edit, delete-confirm) |
| Tabs | `components/Tabs.jsx` (assignment page) |
| Dropdown, search, filter, sort | `pages/Assignments.jsx` |
| Debounce | `hooks/useDebounce.js` (search box), `lib/debounce.js` (saving the study plan) |
| Pagination | `components/Pagination.jsx` (5 per page) |
| Toast notifications | `context/ToastContext.jsx` |
| Form handling and validation | `hooks/useForm.js`, `lib/validators.js`, `components/forms/Field.jsx` |
| Context API / Redux Toolkit / React Router | `context/*`, `store/*`, `App.jsx`, `ProtectedRoute.jsx` |
| Memoization | `React.memo` on `AssignmentRow`, `useMemo` + `useCallback` in `Assignments.jsx`, `createSelector` |
| Lazy loading / code splitting | `React.lazy` + `Suspense` in `App.jsx` and `layouts/AppLayout.jsx` |
| Testing (Jest + React Testing Library) | `src/__tests__/` (unit, component and integration tests) |
| Environment variables | `.env.example` (`VITE_API_URL`) |
| Deployment | `netlify.toml`, `vercel.json` (see below) |

## Deployment

1. **Backend** (Render / Railway): build command `npm install`, start command `npm start`.
   Set `DATABASE_URL`, `JWT_SECRET` and `CLIENT_ORIGIN` (your frontend URL) in the host's environment settings. Data stays safe in Supabase.
2. **Frontend** (Vercel / Netlify): import the GitHub repo, build command `npm run build`, output `dist`.
   Set `VITE_API_URL` to `https://<your-backend>/api`.

## Git tip

Commit often, for example one commit per feature: `git add . && git commit -m "Add pagination"`.
