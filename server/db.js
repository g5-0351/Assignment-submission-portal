// Database layer: Postgres hosted on Supabase.
// The connection string comes from the DATABASE_URL variable in the .env file.
import 'dotenv/config'
import pg from 'pg'

if (!process.env.DATABASE_URL) {
  console.error('\nDATABASE_URL is missing. Copy .env.example to .env and paste your Supabase connection string.\n')
  process.exit(1)
}

const isLocal = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)

// A Pool keeps a few connections open and reuses them for every request.
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocal ? false : { rejectUnauthorized: false }, // Supabase needs SSL
  max: 5,
})

// Helpers. Placeholders are $1, $2, ... (Postgres style).
export const all = async (sql, params = []) => (await pool.query(sql, params)).rows // -> array of rows
export const get = async (sql, params = []) => (await all(sql, params))[0] // -> first row or undefined
export const run = async (sql, params = []) => {
  await pool.query(sql, params)
} // INSERT / UPDATE / DELETE without needing the result

// Check the connection first so a wrong URL gives a clear message instead of a long error.
try {
  await pool.query('SELECT 1')
  console.log('Connected to the database.')
} catch (err) {
  console.error('\nCould not connect to the database: ' + err.message)
  console.error('Check DATABASE_URL in .env: use the Supabase "Session pooler" string and the correct password.\n')
  process.exit(1)
}

// ---- tables (created automatically the first time the server starts) -----------
const tables = ['users', 'assignments', 'submissions', 'plan_items']

await pool.query(`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student','teacher'))
  );
  CREATE TABLE IF NOT EXISTS assignments (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    due TEXT NOT NULL,
    points INTEGER NOT NULL,
    summary TEXT NOT NULL,
    instructions TEXT NOT NULL,
    issued_by TEXT NOT NULL,
    teacher_id INTEGER            -- NULL for the sample assignments
  );
  CREATE TABLE IF NOT EXISTS submissions (
    id SERIAL PRIMARY KEY,
    assignment_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    submitted_at TEXT NOT NULL,
    UNIQUE (assignment_id, student_id)   -- one submission per student per assignment
  );
  CREATE TABLE IF NOT EXISTS plan_items (
    user_id INTEGER NOT NULL,
    assignment_id INTEGER NOT NULL,
    hours INTEGER NOT NULL,
    PRIMARY KEY (user_id, assignment_id)
  );
`)

// Supabase exposes public tables through its own web API. We don't use that API (our Express
// server talks to Postgres directly), so we switch on Row Level Security with no policies:
// this locks the public API completely, while our server connection still works.
for (const t of tables) await pool.query(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`)

// ---- sample data (only when the table is empty) ------------------------------------
if ((await get('SELECT COUNT(*)::int AS n FROM assignments')).n === 0) {
  const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
  const samples = [
    ['Semantic HTML Practice', 5, 10, 'Mark up the sample resume using landmark elements, no divs.',
      'Rebuild the provided resume markup using semantic elements: header, nav, main, section, article, footer. Every image needs alt text, and every form field needs a label.'],
    ['Flexbox Layout: Card Row', 9, 15, 'Build a responsive row of three cards that stacks on mobile.',
      'Use Flexbox to lay out three cards in a row on desktop and stacked on screens under 600px. Cards should have equal height regardless of content length.'],
    ['React State & Forms', 14, 20, 'A controlled form that validates an email and password.',
      'Build a controlled sign-up form with useState. Show an inline error if the email is missing an "@" or the password is under 8 characters.'],
    ['Fetch & Render a List', 18, 15, 'Call a public API and render the results as a list.',
      'Use fetch inside useEffect to load data from a public API. Render a loading state, an error state, and the final list.'],
    ['Context API Theme Switcher', 22, 10, 'Build a light/dark theme switch using Context.',
      'Create a ThemeContext, wrap your app in a provider, and let any component toggle the theme.'],
    ['Redux Toolkit Counter', 26, 10, 'Build a counter with a Redux Toolkit slice.',
      'Create a slice with increment, decrement and reset actions and show the value using useSelector.'],
  ]
  for (const [title, days, points, summary, instructions] of samples) {
    await run('INSERT INTO assignments (title, due, points, summary, instructions, issued_by) VALUES ($1,$2,$3,$4,$5,$6)',
      [title, inDays(days), points, summary, instructions, 'Ms. Alvarez'])
  }
}
