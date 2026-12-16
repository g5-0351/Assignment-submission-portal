import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { addToPlan, createAssignment, deleteAssignment, loadAssignments, selectAssignments, updateAssignment } from '../store/slices'
import useForm from '../hooks/useForm.js'
import useDebounce from '../hooks/useDebounce.js'
import { required, minLen, positiveNumber } from '../lib/validators'
import { TextField, TextAreaField } from '../components/forms/Field.jsx'
import AsyncState from '../components/AsyncState.jsx'
import AssignmentRow from '../components/AssignmentRow.jsx'
import Modal from '../components/Modal.jsx'
import Pagination from '../components/Pagination.jsx'

const PAGE_SIZE = 5

const rules = {
  title: [required('Title'), minLen(3, 'Title')],
  due: [required('Due date')],
  points: [positiveNumber('Points')],
  summary: [required('Summary'), minLen(10, 'Summary')],
  instructions: [],
}
const empty = { title: '', due: '', points: 10, summary: '', instructions: '' }

// One form used for both "create" and "edit".
function AssignmentForm({ initial = empty, submitLabel, onSubmit }) {
  const form = useForm(initial, rules)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.validateAll()) return
    setSaving(true)
    await onSubmit(form.values)
    setSaving(false)
  }

  return (
    <form onSubmit={handleSubmit} className="new-assignment-form" noValidate>
      <TextField label="Title" placeholder="e.g. CSS Grid Gallery" {...form.bind('title')} />
      <div className="two-col">
        <TextField label="Due date" type="date" {...form.bind('due')} />
        <TextField label="Points" type="number" min="1" {...form.bind('points')} />
      </div>
      <TextField label="Short summary" placeholder="One line describing the task" {...form.bind('summary')} />
      <TextAreaField label="Full instructions (optional)" rows={4} hint="Falls back to the summary if left empty." {...form.bind('instructions')} />
      <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : submitLabel}</button>
    </form>
  )
}

export default function Assignments() {
  const { user } = useAuth()
  const dispatch = useDispatch()
  const notify = useToast()
  const { status, error } = useSelector((s) => s.assignments)
  const assignments = useSelector(selectAssignments)
  const plan = useSelector((s) => s.plan)
  const isTeacher = user.role === 'teacher'

  // local UI state: only this page cares about these
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all') // all | open | submitted
  const [sort, setSort] = useState('due') // due | points | title
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null) // null | { type: 'create' | 'edit' | 'delete', assignment? }

  const debouncedQuery = useDebounce(query, 300)

  // Search -> filter -> sort. useMemo = only redo this work when one of the inputs changes.
  const visible = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase()
    const list = assignments.filter((a) => {
      const matches = `${a.title} ${a.summary}`.toLowerCase().includes(q)
      if (isTeacher || filter === 'all') return matches
      return matches && (filter === 'submitted' ? !!a.mySubmission : !a.mySubmission)
    })
    const sorters = {
      due: (a, b) => a.due.localeCompare(b.due),
      points: (a, b) => b.points - a.points,
      title: (a, b) => a.title.localeCompare(b.title),
    }
    return [...list].sort(sorters[sort])
  }, [assignments, debouncedQuery, filter, sort, isTeacher])

  // go back to page 1 whenever the list changes shape
  useEffect(() => setPage(1), [debouncedQuery, filter, sort])

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const pageItems = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  // useCallback keeps these functions the same between renders so React.memo on the rows works.
  const handlePlan = useCallback((a) => {
    dispatch(addToPlan(a.id))
    notify(`Added "${a.title}" to your study plan`)
  }, [dispatch, notify])
  const handleEdit = useCallback((a) => setModal({ type: 'edit', assignment: a }), [])
  const handleDelete = useCallback((a) => setModal({ type: 'delete', assignment: a }), [])
  const closeModal = useCallback(() => setModal(null), [])

  async function run(action, successMessage) {
    try {
      await action.unwrap()
      notify(successMessage)
      closeModal()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  return (
    <div className="dashboard">
      <div className="dashboard-head">
        <div>
          <h1>{isTeacher ? "Assignments you've issued" : 'Your assignments'}</h1>
          <p className="muted">{assignments.length} in total</p>
        </div>
        {isTeacher && (
          <button className="btn-add" onClick={() => setModal({ type: 'create' })} type="button">+ New assignment</button>
        )}
      </div>

      <div className="toolbar">
        <input
          type="search"
          className="search"
          placeholder="Search assignments"
          aria-label="Search assignments"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {!isTeacher && (
          <div className="segmented" role="group" aria-label="Filter">
            {['all', 'open', 'submitted'].map((f) => (
              <button key={f} type="button" className={filter === f ? 'seg active' : 'seg'} onClick={() => setFilter(f)}>
                {f[0].toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        )}
        <select className="sort-select" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="due">Sort: Due date</option>
          <option value="points">Sort: Points (high first)</option>
          <option value="title">Sort: Title (A–Z)</option>
        </select>
      </div>

      <AsyncState
        status={status}
        error={error}
        onRetry={() => dispatch(loadAssignments())}
        isEmpty={visible.length === 0}
        empty={assignments.length === 0 ? 'Nothing assigned yet.' : 'No assignments match that search.'}
      >
        <ul className="ledger">
          {pageItems.map((a) => (
            <AssignmentRow
              key={a.id}
              a={a}
              role={user.role}
              currentUserId={user.id}
              inPlan={plan.some((p) => p.id === a.id)}
              onPlan={handlePlan}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </ul>
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      </AsyncState>

      <Modal open={modal?.type === 'create'} title="New assignment" onClose={closeModal}>
        <AssignmentForm submitLabel="Assign to class" onSubmit={(form) => run(dispatch(createAssignment(form)), 'Assignment posted to the class')} />
      </Modal>

      <Modal open={modal?.type === 'edit'} title="Edit assignment" onClose={closeModal}>
        {modal?.type === 'edit' && (
          <AssignmentForm
            initial={{ ...modal.assignment }}
            submitLabel="Save changes"
            onSubmit={(form) => run(dispatch(updateAssignment({ id: modal.assignment.id, form })), 'Assignment updated')}
          />
        )}
      </Modal>

      <Modal open={modal?.type === 'delete'} title="Delete assignment?" onClose={closeModal}>
        <p className="muted">
          “{modal?.assignment?.title}” and all of its submissions will be permanently deleted.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={closeModal}>Cancel</button>
          <button type="button" className="btn-danger" onClick={() => run(dispatch(deleteAssignment(modal.assignment.id)), 'Assignment deleted')}>
            Delete
          </button>
        </div>
      </Modal>
    </div>
  )
}
