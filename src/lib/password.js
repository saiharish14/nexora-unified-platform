export function validateStrongPassword(value) {
  if (value.length < 10) {
    return 'Use at least 10 characters for your new password.'
  }
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) {
    return 'Use at least one uppercase letter, one lowercase letter, and one number.'
  }
  return ''
}
