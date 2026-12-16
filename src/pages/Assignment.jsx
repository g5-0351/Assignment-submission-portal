import { useEffect, useState } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { addToPlan, loadAssignments, selectAssignments, submitAssignment } from '../store/slices'
import api from '../lib/api'
import useForm from '../hooks/useForm.js'
import { required, minLen, maxLen } from '../lib/validators'
import { TextAreaField } from '../components/forms/Field.jsx'
import AsyncState from '../components/AsyncState.jsx'
import Tabs from '../components/Tabs.jsx'

function formatDateTime(iso) {
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

// Teacher: loads the list of submissions for this assignment straight from the API.
function TeacherView({ assignment }) {
  const [state, setState] = useState({ status: 'loading', items: [], error: null })
  const [attempt, setAttempt] = useState(0) // bump to retry

  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, status: 'loading' }))
    api
      .get(`/assignments/${assignment.id}/submissions`)
      .then((res) => !cancelled && setState({ status: 'succeeded', items: res.data, error: null }))
      .catch((err) => !cancelled && setState({ status: 'failed', items: [], error: err.message }))
    return () => { cancelled = true } // ignore the answer if the user already left the page
  }, [assignment.id, attempt])

  return (
    <AsyncState
      status={state.status}
      error={state.error}
      onRetry={() => setAttempt((n) => n + 1)}
      isEmpty={state.items.length === 0}
      empty="No one has submitted this yet."
      rows={2}
    >
      <ul className="submission-list">
        {state.items.map((s) => (
          <li key={s.studentEmail} className="submission-card">
            <div className="submission-card-head">
              <span className="avatar avatar-sm">{s.studentName?.[0]?.toUpperCase() ?? '?'}</span>
              <div>
                <p className="submission-name">{s.studentName}</p>
                <p className="muted submission-time">Submitted {formatDateTime(s.submittedAt)}</p>
              </div>
            </div>
            <p className="submission-text">{s.text}</p>
          </li>
        ))}
      </ul>
    </AsyncState>
  )
}

function StudentView({ assignment }) {
  const notify = useToast()
  const dispatch = useDispatch()
  const inPlan = useSelector((s) => s.plan.some((p) => p.id === assignment.id))
  const submission = assignment.mySubmission
  const [saving, setSaving] = useState(false)
  const form = useForm(
    { answer: submission?.text ?? '' },
    { answer: [required('Your submission'), minLen(20, 'Your submission'), maxLen(4000, 'Your submission')] }
  )

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.validateAll()) return
    setSaving(true)
    try {
      await dispatch(submitAssignment({ id: assignment.id, text: form.values.answer.trim() })).unwrap()
      notify(submission ? 'Resubmitted' : 'Submitted — nice work')
    } catch (err) {
      notify(err.message, 'error')
    }
    setSaving(false)
  }

  return (
    <form onSubmit={handleSubmit} className="submit-form" noValidate>
      <TextAreaField
        label="Your submission"
        rows={8}
        placeholder="Paste a link, write your answer, or describe your approach..."
        hint={`${form.values.answer.length}/4000 characters · at least 20 to submit`}
        {...form.bind('answer')}
      />
      <div className="submit-row">
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : submission ? 'Resubmit' : 'Submit'}</button>
        {!submission && !inPlan && (
          <button type="button" className="btn-ghost" onClick={() => { dispatch(addToPlan(assignment.id)); notify('Added to your study plan') }}>
            Add to study plan
          </button>
        )}
        {submission && <span className="muted">Last submitted {formatDateTime(submission.submittedAt)}</span>}
      </div>
    </form>
  )
}

export default function Assignment() {
  const { id } = useParams()
  const { user } = useAuth()
  const dispatch = useDispatch()
  const { status, error } = useSelector((s) => s.assignments)
  const assignment = useSelector(selectAssignments).find((a) => String(a.id) === id)
  const isTeacher = user.role === 'teacher'

  // once the list has loaded, an unknown id means a bad link
  if (status === 'succeeded' && !assignment) return <Navigate to="/assignments" replace />

  return (
    <div className="assignment">
      <Link to="/assignments" className="back-link">← All assignments</Link>
      <AsyncState status={assignment ? 'succeeded' : status} error={error} onRetry={() => dispatch(loadAssignments())} rows={3}>
        {assignment && (
          <>
            <h1>{assignment.title}</h1>
            <p className="assignment-meta">
              Due{' '}
              {new Date(assignment.due + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
              {' · '}{assignment.points} points
              {assignment.issuedBy && ` · Issued by ${assignment.issuedBy}`}
            </p>
            <Tabs
              tabs={[
                { id: 'details', label: 'Instructions', content: <p className="assignment-instructions">{assignment.instructions}</p> },
                isTeacher
                  ? { id: 'subs', label: `Submissions (${assignment.submissionCount})`, content: <TeacherView assignment={assignment} /> }
                  : { id: 'mine', label: assignment.mySubmission ? 'My submission' : 'Submit work', content: <StudentView assignment={assignment} /> },
              ]}
            />
          </>
        )}
      </AsyncState>
    </div>
  )
}
