// UNIT tests: small pure functions, no React involved.
import { required, email, minLen, matches, passwordScore, strongPassword, runRules } from '../lib/validators'

describe('validators', () => {
  test('required rejects blank and whitespace-only values', () => {
    expect(required('Name')('')).toBe('Name is required.')
    expect(required('Name')('   ')).toBe('Name is required.')
    expect(required('Name')('Asha')).toBe('')
  })

  test('email accepts valid and rejects invalid addresses', () => {
    expect(email('asha@college.edu')).toBe('')
    expect(email('asha@college')).not.toBe('')
    expect(email('not-an-email')).not.toBe('')
  })

  test('minLen checks the trimmed length', () => {
    expect(minLen(3, 'Title')('ab')).toMatch(/at least 3/)
    expect(minLen(3, 'Title')('abc')).toBe('')
  })

  test('matches compares against another field', () => {
    const rule = matches('password', 'No match')
    expect(rule('abc', { password: 'abc' })).toBe('')
    expect(rule('abd', { password: 'abc' })).toBe('No match')
  })

  test('passwordScore and strongPassword', () => {
    expect(passwordScore('abc')).toBe(0)
    expect(passwordScore('Abcdefg1!')).toBe(4)
    expect(strongPassword('weak')).not.toBe('')
    expect(strongPassword('Abcdefg1')).toBe('')
  })

  test('runRules returns only the first error for each failing field', () => {
    const errors = runRules(
      { name: [required('Name')], email: [required('Email'), email] },
      { name: 'Asha', email: 'oops' }
    )
    expect(errors.name).toBeUndefined()
    expect(errors.email).toMatch(/valid email/)
  })
})
