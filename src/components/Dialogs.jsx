import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon.jsx'

function validateStrongPassword(value) {
  if (value.length < 10) {
    return 'Use at least 10 characters for your new password.'
  }
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) {
    return 'Use at least one uppercase letter, one lowercase letter, and one number.'
  }
  return ''
}

export function UnderDevelopmentDialog({ module, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()

    return () => {
      if (dialog?.open) dialog.close()
    }
  }, [])

  return (
    <dialog
      aria-labelledby="module-development-title"
      className="auth-dialog module-development-dialog"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose()
      }}
      ref={dialogRef}
    >
      <div className="auth-dialog__header">
        <span className="auth-dialog__icon">
          <Icon name={module.icon} />
        </span>
        <button
          aria-label="Close dialog"
          className="auth-dialog__close"
          onClick={onClose}
          type="button"
        >
          <Icon name="close" />
        </button>
      </div>
      <span className="module-development-eyebrow">NEXORA MODULE</span>
      <h2 id="module-development-title">Under Development</h2>
      <p className="auth-dialog__intro">
        <strong>{module.name}</strong> is currently being developed and will be
        available in a future update.
      </p>
      <button
        autoFocus
        className="auth-submit"
        onClick={onClose}
        type="button"
      >
        Back to dashboard
      </button>
    </dialog>
  )
}

export function AuthDialog({
  mode,
  module,
  recoveryReady,
  onClose,
  onModeChange,
  onAuthenticate,
  onForgotPassword,
  onResetPassword,
  onAuthenticationSuccess,
  onNotify,
  authenticationError,
  clearAuthRedirect,
}) {
  const dialogRef = useRef(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [confirmationEmail, setConfirmationEmail] = useState('')
  const [blockedModuleUrl, setBlockedModuleUrl] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [requestSent, setRequestSent] = useState(false)
  const [resetComplete, setResetComplete] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isRegistration = mode === 'register'
  const isForgotPassword = mode === 'forgot'
  const isPasswordReset = mode === 'reset'

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()

    return () => {
      if (dialog?.open) dialog.close()
    }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setBlockedModuleUrl('')

    if (isRegistration && password !== confirmPassword) {
      setError('Passwords do not match. Please check and try again.')
      return
    }

    if ((isRegistration || isPasswordReset) && password.length < 8) {
      setError('Use at least 8 characters for your password.')
      return
    }

    if (isPasswordReset && password !== confirmPassword) {
      setError('Passwords do not match. Please check and try again.')
      return
    }

    if (isPasswordReset) {
      const strengthError = validateStrongPassword(password)
      if (strengthError) {
        setError(strengthError)
        return
      }
    }

    setIsSubmitting(true)
    const pendingModuleTab =
      !isForgotPassword && !isPasswordReset && module?.url
        ? window.open('about:blank', '_blank')
        : null

    if (pendingModuleTab) {
      pendingModuleTab.opener = null
      pendingModuleTab.document.title = 'Nexora'
    }

    try {
      if (isForgotPassword) {
        await onForgotPassword(email)
        setRequestSent(true)
        setMessage(
          'If an account exists for this email, password reset instructions will be sent.',
        )
        onNotify(
          'success',
          'Password reset request submitted. Check your email if an account is registered.',
        )
        return
      }

      if (isPasswordReset) {
        await onResetPassword(password)
        setPassword('')
        setConfirmPassword('')
        setResetComplete(true)
        onNotify('success', 'Your password has been updated successfully.')
        return
      }

      const result = await onAuthenticate({
        email,
        password,
        mode,
      })

      if (result.type === 'confirmation') {
        pendingModuleTab?.close()
        setConfirmationEmail(result.email)
        onNotify(
          'success',
          'Registration instructions are ready. Check your email to activate your account.',
        )
        return
      }

      if (!result.session?.access_token) {
        pendingModuleTab?.close()
        setMessage(result.message)
        if (result.message) onNotify('info', result.message)
        return
      }

      const completed = onAuthenticationSuccess(
        result.session,
        pendingModuleTab,
        mode,
      )
      if (!completed) {
        pendingModuleTab?.close()
        if (result.session && module?.url) {
          setBlockedModuleUrl(module.url)
          setMessage(
            'You are signed in, but the browser blocked the new tab. Use the link below to open your module.',
          )
        } else {
          setMessage('You are signed in.')
        }
      }
    } catch (authError) {
      pendingModuleTab?.close()
      setError(authError.message || 'Authentication failed. Please try again.')
      onNotify(
        'error',
        authError.message || 'Authentication failed. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  function switchMode(nextMode) {
    setError('')
    setMessage('')
    setBlockedModuleUrl('')
    setConfirmationEmail('')
    setRequestSent(false)
    setResetComplete(false)
    setPassword('')
    setConfirmPassword('')
    setPasswordVisible(false)
    setConfirmPasswordVisible(false)
    if (nextMode !== 'reset') clearAuthRedirect()
    onModeChange(nextMode)
  }

  return (
    <dialog
      aria-labelledby="auth-dialog-title"
      className="auth-dialog"
      onCancel={(event) => {
        if (isSubmitting) {
          event.preventDefault()
        } else {
          event.preventDefault()
          onClose()
        }
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !isSubmitting) onClose()
      }}
      ref={dialogRef}
    >
      <div className="auth-dialog__header">
        <span className="auth-dialog__icon">
          <Icon name="account" />
        </span>
        <button
          aria-label="Close dialog"
          className="auth-dialog__close"
          disabled={isSubmitting}
          onClick={onClose}
          type="button"
        >
          <Icon name="close" />
        </button>
      </div>
      {confirmationEmail ? (
        <div className="auth-feedback-screen">
          <h2 id="auth-dialog-title">Check your email!</h2>
          <p className="auth-dialog__intro">
            We&apos;ve sent a confirmation link to your email address. Please
            verify your email to activate your account and access the Nexora
            dashboard.
          </p>
          <p className="auth-confirmation-email">{confirmationEmail}</p>
          <p className="auth-dialog__intro">
            Open the confirmation email before signing in. If it does not
            arrive, check your spam folder.
          </p>
          <button
            className="auth-submit"
            onClick={() => switchMode('signin')}
            type="button"
          >
            Return to Sign In
          </button>
        </div>
      ) : resetComplete ? (
        <div className="auth-feedback-screen">
          <h2 id="auth-dialog-title">Password updated</h2>
          <p className="auth-dialog__intro">
            Your password has been changed. You can now return to Sign In.
          </p>
          <button
            className="auth-submit"
            onClick={() => switchMode('signin')}
            type="button"
          >
            Return to Sign In
          </button>
        </div>
      ) : requestSent ? (
        <div className="auth-feedback-screen">
          <h2 id="auth-dialog-title">Check your email</h2>
          <p className="auth-dialog__intro" role="status">
            {message}
          </p>
          <button
            className="auth-submit"
            onClick={() => switchMode('signin')}
            type="button"
          >
            Return to Sign In
          </button>
        </div>
      ) : (
        <>
          <h2 id="auth-dialog-title">
            {isForgotPassword
              ? 'Reset your password'
              : isPasswordReset
                ? 'Choose a new password'
                : isRegistration
                  ? 'Create your account'
                  : module
                    ? `Sign in to open ${module.name}`
                    : 'Welcome back'}
          </h2>
          <p className="auth-dialog__intro">
            {isForgotPassword
              ? 'Enter the email address associated with your Nexora account.'
              : isPasswordReset
                ? 'Choose a strong password for your Nexora account.'
                : isRegistration
                  ? module
                    ? `Create an account to continue to ${module.name}.`
                    : 'Create a Nexora account to continue.'
                  : module
                    ? `Sign in is required before Nexora can launch ${module.name}.`
                    : 'Sign in to continue to your Nexora workspace.'}
          </p>
          {!isForgotPassword && !isPasswordReset && (
            <div className="auth-notice" role="note">
              This gate controls launches through Nexora; separately hosted
              applications may still be directly accessible from their public
              URLs.
            </div>
          )}
          {isPasswordReset && !recoveryReady && (
            <p className="auth-form__error" role="alert">
              This password-reset link is invalid or expired. Request a new
              link and try again.
            </p>
          )}
          {authenticationError && (
            <p className="auth-form__error" role="alert">
              {authenticationError}
            </p>
          )}
          {module && !module.url && (
            <p className="auth-module-status" role="status">
              {module.name} is still in development and does not have a launch
              destination yet.
            </p>
          )}
          {(!isPasswordReset || recoveryReady) && (
            <form className="auth-form" onSubmit={handleSubmit}>
              {!isPasswordReset && (
                <>
                  <label htmlFor="auth-email">Email address</label>
                  <input
                    autoComplete="email"
                    autoFocus
                    id="auth-email"
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    required
                    type="email"
                    value={email}
                  />
                </>
              )}
              {!isForgotPassword && (
                <>
                  {!isPasswordReset && (
                    <label htmlFor="auth-password">Password</label>
                  )}
                  {isPasswordReset && (
                    <label htmlFor="auth-password">New password</label>
                  )}
                  <div className="password-field">
                    <input
                      autoComplete={
                        isRegistration || isPasswordReset
                          ? 'new-password'
                          : 'current-password'
                      }
                      id="auth-password"
                      minLength={isPasswordReset ? 10 : 8}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder={
                        isPasswordReset
                          ? '10+ characters with upper, lower & number'
                          : 'At least 8 characters'
                      }
                      required
                      type={passwordVisible ? 'text' : 'password'}
                      value={password}
                    />
                    <button
                      aria-label={
                        passwordVisible ? 'Hide password' : 'Show password'
                      }
                      aria-pressed={passwordVisible}
                      className="password-visibility"
                      onClick={() => setPasswordVisible((visible) => !visible)}
                      type="button"
                    >
                      <Icon name={passwordVisible ? 'eyeOff' : 'eye'} />
                    </button>
                  </div>
                  {(isRegistration || isPasswordReset) && (
                    <>
                      <label htmlFor="auth-confirm-password">
                        Confirm password
                      </label>
                      <div className="password-field">
                        <input
                          autoComplete="new-password"
                          id="auth-confirm-password"
                          onChange={(event) =>
                            setConfirmPassword(event.target.value)
                          }
                          placeholder="Re-enter your password"
                          required
                          type={confirmPasswordVisible ? 'text' : 'password'}
                          value={confirmPassword}
                        />
                        <button
                          aria-label={
                            confirmPasswordVisible
                              ? 'Hide confirm password'
                              : 'Show confirm password'
                          }
                          aria-pressed={confirmPasswordVisible}
                          className="password-visibility"
                          onClick={() =>
                            setConfirmPasswordVisible((visible) => !visible)
                          }
                          type="button"
                        >
                          <Icon
                            name={confirmPasswordVisible ? 'eyeOff' : 'eye'}
                          />
                        </button>
                      </div>
                    </>
                  )}
                  {!isRegistration && !isPasswordReset && (
                    <button
                      className="auth-text-link auth-forgot-link"
                      onClick={() => switchMode('forgot')}
                      type="button"
                    >
                      Forgot password?
                    </button>
                  )}
                </>
              )}
              {error && (
                <p className="auth-form__error" role="alert">
                  {error}
                </p>
              )}
              {message && (
                <p className="auth-form__success" role="status">
                  {message}
                </p>
              )}
              {blockedModuleUrl && (
                <a
                  className="auth-module-link"
                  href={blockedModuleUrl}
                  onClick={onClose}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Open {module?.name || 'module'}
                  <Icon name="external" />
                </a>
              )}
              <button
                className="auth-submit"
                disabled={
                  isSubmitting || (isPasswordReset && !recoveryReady)
                }
                type="submit"
              >
                {isSubmitting
                  ? 'Please wait…'
                  : isForgotPassword
                    ? 'Send reset link'
                    : isPasswordReset
                      ? 'Update password'
                      : isRegistration
                        ? 'Create account'
                        : 'Sign in'}
              </button>
            </form>
          )}
          {isPasswordReset && !recoveryReady && (
            <button
              className="auth-submit"
              onClick={() => switchMode('signin')}
              type="button"
            >
              Return to Sign In
            </button>
          )}
          {isForgotPassword && (
            <p className="auth-switch">
              Remember your password?
              <button onClick={() => switchMode('signin')} type="button">
                Sign In
              </button>
            </p>
          )}
          {!isForgotPassword && !isPasswordReset && (
            <p className="auth-switch">
              {isRegistration ? 'Already have an account?' : 'New to Nexora?'}
              <button
                disabled={isSubmitting}
                onClick={() =>
                  switchMode(isRegistration ? 'signin' : 'register')
                }
                type="button"
              >
                {isRegistration ? 'Sign In' : 'Create Account'}
              </button>
            </p>
          )}
        </>
      )}
    </dialog>
  )
}

export function ProfileDialog({ email, onClose, onChangePassword, onNotify }) {
  const dialogRef = useRef(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [visibleFields, setVisibleFields] = useState({})
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()

    return () => {
      if (dialog?.open) dialog.close()
    }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (newPassword !== confirmPassword) {
      setError('Your new passwords do not match.')
      return
    }

    const strengthError = validateStrongPassword(newPassword)
    if (strengthError) {
      setError(strengthError)
      return
    }

    setIsSubmitting(true)
    try {
      await onChangePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setVisibleFields({})
      onClose()
    } catch (changeError) {
      const message =
        changeError.message || 'Unable to change your password.'
      setError(message)
      onNotify('error', message)
    } finally {
      setIsSubmitting(false)
    }
  }

  function renderPasswordField(id, label, value, setValue, autoComplete) {
    const visible = Boolean(visibleFields[id])

    return (
      <>
        <label htmlFor={id}>{label}</label>
        <div className="password-field">
          <input
            autoComplete={autoComplete}
            id={id}
            minLength={id === 'profile-new-password' ? 10 : undefined}
            onChange={(event) => setValue(event.target.value)}
            required
            type={visible ? 'text' : 'password'}
            value={value}
          />
          <button
            aria-label={
              visible
                ? `Hide ${label.toLowerCase()}`
                : `Show ${label.toLowerCase()}`
            }
            aria-pressed={visible}
            className="password-visibility"
            onClick={() =>
              setVisibleFields((current) => ({
                ...current,
                [id]: !current[id],
              }))
            }
            type="button"
          >
            <Icon name={visible ? 'eyeOff' : 'eye'} />
          </button>
        </div>
      </>
    )
  }

  return (
    <dialog
      aria-labelledby="profile-dialog-title"
      className="auth-dialog"
      onCancel={(event) => {
        event.preventDefault()
        if (!isSubmitting) onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !isSubmitting) onClose()
      }}
      ref={dialogRef}
    >
      <div className="auth-dialog__header">
        <span className="auth-dialog__icon">
          <Icon name="account" />
        </span>
        <button
          aria-label="Close dialog"
          className="auth-dialog__close"
          disabled={isSubmitting}
          onClick={onClose}
          type="button"
        >
          <Icon name="close" />
        </button>
      </div>
      <h2 id="profile-dialog-title">Your profile</h2>
      <p className="auth-dialog__intro">Signed in as {email}</p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {renderPasswordField(
          'profile-current-password',
          'Current password',
          currentPassword,
          setCurrentPassword,
          'current-password',
        )}
        {renderPasswordField(
          'profile-new-password',
          'New password',
          newPassword,
          setNewPassword,
          'new-password',
        )}
        <p className="auth-password-hint">
          Use at least 10 characters, including uppercase, lowercase, and a
          number.
        </p>
        {renderPasswordField(
          'profile-confirm-password',
          'Confirm new password',
          confirmPassword,
          setConfirmPassword,
          'new-password',
        )}
        {error && (
          <p className="auth-form__error" role="alert">
            {error}
          </p>
        )}
        <button className="auth-submit" disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Updating password…' : 'Change password'}
        </button>
      </form>
    </dialog>
  )
}
