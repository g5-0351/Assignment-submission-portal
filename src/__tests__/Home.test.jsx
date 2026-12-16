// INTEGRATION test: the real Home page + real useForm + real validators working together.
// Only the network-facing AuthContext is replaced with a fake.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Home from '../pages/Home.jsx'

const mockLogin = jest.fn().mockResolvedValue({ ok: true })
jest.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: null, loading: false, login: mockLogin, register: jest.fn() }),
}))

const setup = () => render(<MemoryRouter><Home /></MemoryRouter>)
// the page has a "Sign in" tab AND a "Sign in" submit button, so pick the submit one
const submitButton = () => document.querySelector('button[type="submit"]')

describe('Home sign-in form', () => {
  beforeEach(() => mockLogin.mockClear())

  test('shows validation errors and does not call login when the form is empty', async () => {
    setup()
    await userEvent.click(submitButton())
    expect(await screen.findByText('Email is required.')).toBeInTheDocument()
    expect(screen.getByText('Password is required.')).toBeInTheDocument()
    expect(mockLogin).not.toHaveBeenCalled()
  })

  test('calls login with the typed values when valid', async () => {
    setup()
    await userEvent.type(screen.getByLabelText('Email'), 'asha@college.edu')
    await userEvent.type(screen.getByLabelText('Password'), 'Secret123')
    await userEvent.click(submitButton())
    expect(mockLogin).toHaveBeenCalledWith({ email: 'asha@college.edu', password: 'Secret123' })
  })

  test('switching to "Create account" shows the sign-up fields', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByLabelText('Name')).toBeInTheDocument()
    expect(screen.getByLabelText('Confirm password')).toBeInTheDocument()
  })
})
