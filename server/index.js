// Express REST API on top of Supabase Postgres. Start it with `npm run server` (or `npm run dev` for API + website).
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { run, all, get } from './db.js'

const PORT = process.env.PORT || 5000
const SECRET = process.env.JWT_SECRET || 'change-this-secret-in-production'

const app = express()
app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }))
app.use(express.json())

// ---- helpers ---------------------------------------------------------------

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role })
const makeToken = (u) => jwt.sign({ id: u.id }, SECRET, { expiresIn: '7d' })

// Middleware: reads "Authorization: Bearer <token>" and puts the user on req.user
async function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '')
  try {
    const { id } = jwt.verify(token, SECRET)
    const user = await get('SELECT * FROM users WHERE id = $1', [id])
    if (!user) throw new Error('no user')
    req.user = user
    next()
  } catch {
    res.status(401).json({ error: 'Please sign in again.' })
  }
}

const teacherOnly = (req, res, next) =>
  req.user.role === 'teacher' ? next() : res.status(403).json({ error: 'Only teachers can do that.' })

// Turn a DB row into the shape the React app uses
const toAssignment = (a) => ({
  id: a.id, title: a.title, due: a.due, points: a.points, summary: a.summary,
  instructions: a.instructions, issuedBy: a.issued_by, teacherId: a.teacher_id,
})

function validateAssignment(b) {
  if (!b.title || b.title.trim().length < 3) return 'Title must be at least 3 characters.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.due || '')) return 'Due date is required.'
  if (!(Number(b.points) > 0)) return 'Points must be greater than 0.'
  if (!b.summary || b.summary.trim().length < 10) return 'Summary must be at least 10 characters.'
  return ''
}

// ---- auth ------------------------------------------------------------------
// Note: every route is `async` and uses `await` for database calls.
// (Express 5 automatically sends a 500 error if an awaited call throws.)

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role } = req.body
  if (!name || !email || !password || password.length < 8) return res.status(400).json({ error: 'Please fill in all fields (password 8+ characters).' })
  if (await get('SELECT id FROM users WHERE email = $1', [email.toLowerCase()])) {
    return res.status(409).json({ error: 'An account with that email already exists.' })
  }
  // RETURNING * gives us the new row back, so no second query is needed
  const user = await get(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING *',
    [name.trim(), email.toLowerCase(), bcrypt.hashSync(password, 10), role === 'teacher' ? 'teacher' : 'student']
  )
  res.status(201).json({ token: makeToken(user), user: publicUser(user) })
})

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body
  const user = await get('SELECT * FROM users WHERE email = $1', [String(email || '').toLowerCase()])
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' })
  }
  res.json({ token: makeToken(user), user: publicUser(user) })
})

app.get('/api/auth/me', auth, async (req, res) => res.json({ user: publicUser(req.user) }))

app.put('/api/auth/me', auth, async (req, res) => {
  const { name, password } = req.body
  if (name) await run('UPDATE users SET name = $1 WHERE id = $2', [name.trim(), req.user.id])
  if (password) await run('UPDATE users SET password_hash = $1 WHERE id = $2', [bcrypt.hashSync(password, 10), req.user.id])
  res.json({ user: publicUser(await get('SELECT * FROM users WHERE id = $1', [req.user.id])) })
})

// ---- assignments (CRUD) ------------------------------------------------------

// READ all. Each item also carries the info each role needs on the list pages:
//   teacher -> submissionCount, student -> their own submission (or null)
app.get('/api/assignments', auth, async (req, res) => {
  const rows = await all('SELECT * FROM assignments ORDER BY due ASC, id ASC')
  const items = []
  for (const a of rows) {
    const item = toAssignment(a)
    if (req.user.role === 'teacher') {
      item.submissionCount = (await get('SELECT COUNT(*)::int AS n FROM submissions WHERE assignment_id = $1', [a.id])).n
    } else {
      const s = await get('SELECT text, submitted_at FROM submissions WHERE assignment_id = $1 AND student_id = $2', [a.id, req.user.id])
      item.mySubmission = s ? { text: s.text, submittedAt: s.submitted_at } : null
    }
    items.push(item)
  }
  res.json(items)
})

// CREATE
app.post('/api/assignments', auth, teacherOnly, async (req, res) => {
  const error = validateAssignment(req.body)
  if (error) return res.status(400).json({ error })
  const { title, due, points, summary, instructions } = req.body
  const row = await get(
    'INSERT INTO assignments (title, due, points, summary, instructions, issued_by, teacher_id) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [title.trim(), due, Number(points), summary.trim(), (instructions || summary).trim(), req.user.name, req.user.id]
  )
  res.status(201).json({ ...toAssignment(row), submissionCount: 0 })
})

// UPDATE (only the teacher who created it)
app.put('/api/assignments/:id', auth, teacherOnly, async (req, res) => {
  const a = await get('SELECT * FROM assignments WHERE id = $1', [req.params.id])
  if (!a) return res.status(404).json({ error: 'Assignment not found.' })
  if (a.teacher_id !== req.user.id) return res.status(403).json({ error: 'You can only edit assignments you created.' })
  const error = validateAssignment(req.body)
  if (error) return res.status(400).json({ error })
  const { title, due, points, summary, instructions } = req.body
  const row = await get(
    'UPDATE assignments SET title=$1, due=$2, points=$3, summary=$4, instructions=$5 WHERE id=$6 RETURNING *',
    [title.trim(), due, Number(points), summary.trim(), (instructions || summary).trim(), a.id]
  )
  const updated = toAssignment(row)
  updated.submissionCount = (await get('SELECT COUNT(*)::int AS n FROM submissions WHERE assignment_id = $1', [a.id])).n
  res.json(updated)
})

// DELETE
app.delete('/api/assignments/:id', auth, teacherOnly, async (req, res) => {
  const a = await get('SELECT * FROM assignments WHERE id = $1', [req.params.id])
  if (!a) return res.status(404).json({ error: 'Assignment not found.' })
  if (a.teacher_id !== req.user.id) return res.status(403).json({ error: 'You can only delete assignments you created.' })
  await run('DELETE FROM submissions WHERE assignment_id = $1', [a.id])
  await run('DELETE FROM plan_items WHERE assignment_id = $1', [a.id])
  await run('DELETE FROM assignments WHERE id = $1', [a.id])
  res.json({ id: a.id })
})

// ---- submissions -------------------------------------------------------------

// Student turns in (or re-submits) work. ON CONFLICT = "insert, or update if it already exists".
app.put('/api/assignments/:id/submission', auth, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Only students can submit.' })
  const a = await get('SELECT id FROM assignments WHERE id = $1', [req.params.id])
  if (!a) return res.status(404).json({ error: 'Assignment not found.' })
  const text = String(req.body.text || '').trim()
  if (text.length < 20 || text.length > 4000) return res.status(400).json({ error: 'Submission must be 20 to 4000 characters.' })
  const now = new Date().toISOString()
  await run(
    `INSERT INTO submissions (assignment_id, student_id, text, submitted_at) VALUES ($1,$2,$3,$4)
     ON CONFLICT (assignment_id, student_id) DO UPDATE SET text = EXCLUDED.text, submitted_at = EXCLUDED.submitted_at`,
    [a.id, req.user.id, text, now]
  )
  res.json({ text, submittedAt: now })
})

// Teacher sees everyone's submissions for one assignment
app.get('/api/assignments/:id/submissions', auth, teacherOnly, async (req, res) => {
  const rows = await all(
    `SELECT s.text, s.submitted_at, u.name, u.email FROM submissions s
     JOIN users u ON u.id = s.student_id WHERE s.assignment_id = $1 ORDER BY s.submitted_at DESC`,
    [req.params.id]
  )
  res.json(rows.map((r) => ({ studentName: r.name, studentEmail: r.email, text: r.text, submittedAt: r.submitted_at })))
})

// ---- study plan ----------------------------------------------------------------

app.get('/api/plan', auth, async (req, res) => {
  const rows = await all('SELECT assignment_id, hours FROM plan_items WHERE user_id = $1', [req.user.id])
  res.json(rows.map((r) => ({ id: r.assignment_id, hours: r.hours })))
})

// The app sends the whole plan; we replace what is stored.
app.put('/api/plan', auth, async (req, res) => {
  const items = Array.isArray(req.body) ? req.body : []
  await run('DELETE FROM plan_items WHERE user_id = $1', [req.user.id])
  for (const i of items) {
    await run(
      'INSERT INTO plan_items (user_id, assignment_id, hours) VALUES ($1,$2,$3) ON CONFLICT (user_id, assignment_id) DO UPDATE SET hours = EXCLUDED.hours',
      [req.user.id, Number(i.id), Math.min(20, Math.max(1, Number(i.hours) || 1))]
    )
  }
  res.json({ ok: true })
})

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }))

// Any error thrown above (for example the database being unreachable) ends up here.
app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: 'Server error. Please try again.' })
})

export default app

if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`))
}
