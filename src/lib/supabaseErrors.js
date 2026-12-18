export function isMissingSetupError(error) {
  const code = error?.code || ''
  const message = error?.message || ''
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    /could not find the table/i.test(message) ||
    /bucket not found/i.test(message)
  )
}

export function createSetupAwareError(error, fallbackMessage, setupMessage) {
  const setupMissing = isMissingSetupError(error)
  const wrapped = new Error(
    setupMissing ? setupMessage : error?.message || fallbackMessage,
  )
  wrapped.isSetupMissing = setupMissing
  return wrapped
}
