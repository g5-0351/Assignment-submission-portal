// UI tests with React Testing Library: render, interact like a user, check what is on screen.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Modal from '../components/Modal.jsx'

describe('Modal', () => {
  test('renders nothing when closed', () => {
    render(<Modal open={false} title="Hello" onClose={() => {}}>content</Modal>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  test('shows title and content when open', () => {
    render(<Modal open title="Delete?" onClose={() => {}}>Are you sure?</Modal>)
    expect(screen.getByRole('dialog', { name: 'Delete?' })).toBeInTheDocument()
    expect(screen.getByText('Are you sure?')).toBeInTheDocument()
  })

  test('calls onClose when the X button is clicked or Escape is pressed', async () => {
    const onClose = jest.fn()
    render(<Modal open title="Hi" onClose={onClose}>body</Modal>)
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
