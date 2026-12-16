import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AsyncState from '../components/AsyncState.jsx'

describe('AsyncState (loading / error / empty / success)', () => {
  test('shows a loading skeleton', () => {
    render(<AsyncState status="loading">DATA</AsyncState>)
    expect(screen.getByLabelText('Loading')).toBeInTheDocument()
    expect(screen.queryByText('DATA')).not.toBeInTheDocument()
  })

  test('shows the error and a working retry button', async () => {
    const onRetry = jest.fn()
    render(<AsyncState status="failed" error="Server down" onRetry={onRetry}>DATA</AsyncState>)
    expect(screen.getByRole('alert')).toHaveTextContent('Server down')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalled()
  })

  test('shows the empty message', () => {
    render(<AsyncState status="succeeded" isEmpty empty="Nothing here">DATA</AsyncState>)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })

  test('shows children on success', () => {
    render(<AsyncState status="succeeded">DATA</AsyncState>)
    expect(screen.getByText('DATA')).toBeInTheDocument()
  })
})
