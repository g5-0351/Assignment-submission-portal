import { memo } from 'react'
import { Link } from 'react-router-dom'

export function formatDue(dateStr) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

// whole days from today until the due date (negative = overdue)
export function daysUntil(dateStr) {
  const today = new Date(new Date().toDateString())
  return Math.round((new Date(dateStr + 'T00:00:00') - today) / 86400000)
}

// React.memo: this row only re-renders when its own props change (not when the
// search box or page number changes). That only works because the parent passes
// stable callbacks created with useCallback.
function AssignmentRow({ a, role, inPlan, onPlan, onEdit, onDelete, currentUserId }) {
  const d = daysUntil(a.due)
  const dueText = d < 0 ? `Overdue ${-d}d` : d === 0 ? 'Due today' : d <= 7 ? `Due in ${d}d` : `Due ${formatDue(a.due)}`
  const isTeacher = role === 'teacher'
  const submitted = !isTeacher && !!a.mySubmission
  const mine = isTeacher && a.teacherId === currentUserId

  return (
    <li className="ledger-item">
      <Link to={`/assignments/${a.id}`} className="ledger-row">
        <div className="ledger-main">
          <span className="ledger-title">
            {a.title}
            {mine && <span className="tag-custom">your own</span>}
          </span>
          <span className="ledger-summary">{a.summary}</span>
        </div>
        <div className="ledger-meta">
          <span className="ledger-points">{a.points} pts</span>
          <span className={d < 0 ? 'ledger-due late' : d <= 3 ? 'ledger-due soon' : 'ledger-due'}>{dueText}</span>
          {isTeacher ? (
            <span className={a.submissionCount ? 'pill pill-done' : 'pill'}>
              {a.submissionCount} submission{a.submissionCount === 1 ? '' : 's'}
            </span>
          ) : (
            <span className={submitted ? 'pill pill-done' : 'pill'}>{submitted ? 'Submitted' : 'Not submitted'}</span>
          )}
        </div>
      </Link>
      {!isTeacher && !submitted && (
        <button type="button" className={inPlan ? 'plan-btn in' : 'plan-btn'} disabled={inPlan} onClick={() => onPlan(a)}>
          {inPlan ? 'In plan' : '+ Plan'}
        </button>
      )}
      {mine && (
        <div className="row-actions">
          <button type="button" className="btn-text" onClick={() => onEdit(a)}>Edit</button>
          <button type="button" className="btn-text danger" onClick={() => onDelete(a)}>Delete</button>
        </div>
      )}
    </li>
  )
}

export default memo(AssignmentRow)
