import { useEffect, useRef, useState } from 'react'
import { modules } from '../data/modules.js'
import { validateStrongPassword } from '../lib/password.js'
import {
  getInitials,
  validateAvatarFile,
  validateProfileInput,
} from '../lib/profile.js'
import { Icon } from './Icon.jsx'

const moduleById = new Map(modules.map((module) => [module.id, module]))

const PROFILE_SECTIONS = [
  {
    id: 'personal',
    label: 'Personal Information',
    description: 'Photo, name, contact, and bio',
    icon: 'account',
  },
  {
    id: 'security',
    label: 'Account & Security',
    description: 'Verification, password, and session',
    icon: 'shield',
  },
  {
    id: 'activity',
    label: 'My Activity',
    description: 'Recently accessed modules',
    icon: 'activity',
  },
  {
    id: 'favorites',
    label: 'Favourite Modules',
    description: 'Quick access to saved tools',
    icon: 'star',
  },
  {
    id: 'preferences',
    label: 'Preferences',
    description: 'Display and notification settings',
    icon: 'sliders',
  },
]

function formatTimestamp(isoString) {
  if (!isoString) return 'Unavailable'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Unavailable'
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function ProfilePage({
  user,
  profile,
  profileLoading,
  profileLoadError,
  activity = [],
  activityLoading = false,
  activityError = '',
  isClearingActivity = false,
  favorites = [],
  favoritesLoading = false,
  favoritesError = '',
  favoriteBusyIds = {},
  onRetryProfileLoad,
  onRetryActivity,
  onClearActivity,
  onRetryFavorites,
  onToggleFavorite,
  onOpenModule,
  onSaveProfile,
  onUploadAvatar,
  onRemoveAvatar,
  onBackToDashboard,
  onExploreModules,
  onChangePassword,
  onSignOut,
  isSigningOut,
  onNotify,
}) {
  const [activeSection, setActiveSection] = useState('personal')
  const [confirmClearHistory, setConfirmClearHistory] = useState(false)
  const [draftProfile, setDraftProfile] = useState({
    fullName: profile.fullName,
    phone: profile.phone,
    bio: profile.bio,
  })
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [profileFormError, setProfileFormError] = useState('')

  const [photoError, setPhotoError] = useState('')
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false)
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false)
  const fileInputRef = useRef(null)
  const fullNameInputRef = useRef(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [visibleFields, setVisibleFields] = useState({})
  const [passwordError, setPasswordError] = useState('')
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)

  const [preferences, setPreferences] = useState({
    productUpdates: false,
    securityAlerts: false,
    compactCards: false,
  })

  const email = user?.email || ''
  const isVerified = Boolean(user?.email_confirmed_at || user?.confirmed_at)
  const displayName = profile.fullName.trim()
  const initials = getInitials(displayName)
  const photoBusy = isUploadingPhoto || isRemovingPhoto || profileLoading

  useEffect(() => {
    if (isEditingProfile && activeSection === 'personal') {
      fullNameInputRef.current?.focus()
    }
  }, [isEditingProfile, activeSection])

  function handleStartEdit() {
    setProfileFormError('')
    setDraftProfile({
      fullName: profile.fullName,
      phone: profile.phone,
      bio: profile.bio,
    })
    setActiveSection('personal')
    setIsEditingProfile(true)
  }

  function handleCancelEdit() {
    if (isSavingProfile) return
    setProfileFormError('')
    setDraftProfile({
      fullName: profile.fullName,
      phone: profile.phone,
      bio: profile.bio,
    })
    setIsEditingProfile(false)
  }

  async function handleSaveProfile(event) {
    event.preventDefault()
    setProfileFormError('')

    const { error: validationError, normalized } =
      validateProfileInput(draftProfile)
    if (validationError) {
      setProfileFormError(validationError)
      return
    }

    setIsSavingProfile(true)
    try {
      await onSaveProfile(normalized)
      setDraftProfile(normalized)
      setIsEditingProfile(false)
    } catch (saveError) {
      const message = saveError.message || 'Unable to save your profile.'
      setProfileFormError(message)
      onNotify('error', message)
    } finally {
      setIsSavingProfile(false)
    }
  }

  async function handlePhotoFile(file) {
    if (!file || photoBusy) return
    setPhotoError('')

    const validationError = validateAvatarFile(file)
    if (validationError) {
      setPhotoError(validationError)
      return
    }

    setIsUploadingPhoto(true)
    try {
      await onUploadAvatar(file)
    } catch (uploadError) {
      const message = uploadError.message || 'Unable to upload profile photo.'
      setPhotoError(message)
      onNotify('error', message)
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  function handlePhotoInputChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    handlePhotoFile(file)
  }

  async function handleRemovePhoto() {
    if (!profile.avatarPath || photoBusy) return
    setPhotoError('')
    setIsRemovingPhoto(true)
    try {
      await onRemoveAvatar()
    } catch (removeError) {
      const message = removeError.message || 'Unable to remove profile photo.'
      setPhotoError(message)
      onNotify('error', message)
    } finally {
      setIsRemovingPhoto(false)
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault()
    setPasswordError('')

    if (newPassword !== confirmPassword) {
      setPasswordError('Your new passwords do not match.')
      return
    }

    const strengthError = validateStrongPassword(newPassword)
    if (strengthError) {
      setPasswordError(strengthError)
      return
    }

    setIsUpdatingPassword(true)
    try {
      await onChangePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setVisibleFields({})
    } catch (changeError) {
      const message =
        changeError.message || 'Unable to change your password.'
      setPasswordError(message)
      onNotify('error', message)
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  function renderPasswordField(id, label, value, setValue, autoComplete) {
    const visible = Boolean(visibleFields[id])

    return (
      <div className="profile-field">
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
      </div>
    )
  }

  function renderAvatarContent(className) {
    if (profile.avatarUrl) {
      return (
        <img
          alt={displayName ? `${displayName} profile avatar` : 'Profile avatar'}
          className={className}
          src={profile.avatarUrl}
        />
      )
    }
    if (initials) {
      return <span className="profile-avatar__initials">{initials}</span>
    }
    return <Icon className="profile-avatar__placeholder" name="account" />
  }

  return (
    <main className="page-content profile-page">
      <div className="profile-topbar">
        <button
          className="profile-back-button"
          onClick={onBackToDashboard}
          type="button"
        >
          <Icon name="arrowLeft" />
          <span>Back to Dashboard</span>
        </button>

        <nav aria-label="Breadcrumb" className="profile-breadcrumb">
          <button onClick={onBackToDashboard} type="button">
            Dashboard
          </button>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Profile</span>
        </nav>
      </div>

      {profileLoadError && (
        <div className="profile-setup-banner" role="alert">
          <div className="profile-setup-banner__copy">
            <Icon name="alertCircle" />
            <span>{profileLoadError}</span>
          </div>
          <button
            className="account-button account-button--secondary"
            disabled={profileLoading}
            onClick={onRetryProfileLoad}
            type="button"
          >
            {profileLoading ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      )}

      <section aria-labelledby="profile-header-name" className="profile-hero">
        <div aria-hidden="true" className="profile-hero__glow" />
        <div className="profile-hero__identity">
          <div className="profile-avatar-wrap">
            <div className="profile-avatar">
              {renderAvatarContent('profile-avatar__image')}
            </div>
            <button
              aria-label="Upload profile photo"
              className="profile-avatar__trigger"
              disabled={photoBusy}
              onClick={() => {
                setActiveSection('personal')
                fileInputRef.current?.click()
              }}
              title="Upload profile photo"
              type="button"
            >
              <Icon name="camera" />
            </button>
          </div>

          <div className="profile-hero__meta">
            <div className="profile-hero__badges">
              <span className="section-kicker">NEXORA ACCOUNT</span>
              <span
                className={`profile-status-pill${isVerified ? ' is-verified' : ' is-unverified'}`}
              >
                <Icon name={isVerified ? 'checkCircle' : 'alertCircle'} />
                <span>{isVerified ? 'Email Verified' : 'Unverified'}</span>
              </span>
            </div>

            <h1
              className={displayName ? '' : 'is-empty-name'}
              id="profile-header-name"
            >
              {profileLoading
                ? 'Loading profile…'
                : displayName || 'Display name not set'}
            </h1>

            <p className="profile-hero__email">
              <Icon name="mail" />
              <span>{email || 'No email available'}</span>
            </p>
          </div>
        </div>

        <div className="profile-hero__actions">
          <button
            className="primary-button profile-edit-button"
            disabled={profileLoading || isSavingProfile}
            onClick={
              isEditingProfile && activeSection === 'personal'
                ? handleCancelEdit
                : handleStartEdit
            }
            type="button"
          >
            <Icon name={isEditingProfile ? 'close' : 'edit'} />
            <span>
              {isEditingProfile && activeSection === 'personal'
                ? 'Cancel Edit'
                : 'Edit Profile'}
            </span>
          </button>
        </div>
      </section>

      <input
        accept="image/png,image/jpeg,image/webp,image/gif"
        aria-label="Choose profile photo file"
        className="visually-hidden"
        disabled={photoBusy}
        onChange={handlePhotoInputChange}
        ref={fileInputRef}
        type="file"
      />

      <div className="profile-layout">
        <aside aria-label="Profile sections" className="profile-sidebar">
          <nav className="profile-sidebar__nav">
            {PROFILE_SECTIONS.map((section) => {
              const isActive = activeSection === section.id
              const badgeCount =
                section.id === 'activity'
                  ? activity.length
                  : section.id === 'favorites'
                    ? favorites.length
                    : 0
              return (
                <button
                  aria-current={isActive ? 'page' : undefined}
                  className={`profile-nav-item${isActive ? ' is-active' : ''}`}
                  key={section.id}
                  onClick={() => {
                    setConfirmClearHistory(false)
                    setActiveSection(section.id)
                  }}
                  type="button"
                >
                  <span className="profile-nav-item__icon">
                    <Icon name={section.icon} />
                  </span>
                  <span className="profile-nav-item__text">
                    <strong>{section.label}</strong>
                    <small>{section.description}</small>
                  </span>
                  {badgeCount > 0 && (
                    <span className="profile-nav-badge">{badgeCount}</span>
                  )}
                </button>
              )
            })}
          </nav>

          <div className="profile-sidebar__footer">
            <button
              className="profile-signout-button"
              disabled={isSigningOut}
              onClick={onSignOut}
              type="button"
            >
              <Icon name="logOut" />
              <span>{isSigningOut ? 'Signing Out…' : 'Sign Out'}</span>
            </button>
          </div>
        </aside>

        <div className="profile-content">
          {activeSection === 'personal' && (
            <div className="profile-panel-stack">
              <section
                aria-labelledby="profile-photo-title"
                className="profile-card"
              >
                <div className="profile-card__header">
                  <div>
                    <h2 id="profile-photo-title">Profile Photo</h2>
                    <p>
                      Upload or replace your avatar stored securely in your
                      Nexora account.
                    </p>
                  </div>
                </div>

                <div
                  className={`photo-upload-box${isDraggingPhoto ? ' is-dragging' : ''}`}
                  onDragLeave={(event) => {
                    event.preventDefault()
                    setIsDraggingPhoto(false)
                  }}
                  onDragOver={(event) => {
                    event.preventDefault()
                    if (!photoBusy) setIsDraggingPhoto(true)
                  }}
                  onDrop={(event) => {
                    event.preventDefault()
                    setIsDraggingPhoto(false)
                    if (photoBusy) return
                    const file = event.dataTransfer.files?.[0]
                    handlePhotoFile(file)
                  }}
                >
                  <div className="photo-upload-box__preview">
                    {renderAvatarContent('profile-avatar__image')}
                  </div>

                  <div className="photo-upload-box__details">
                    <strong>
                      {isUploadingPhoto
                        ? 'Uploading profile photo…'
                        : isRemovingPhoto
                          ? 'Removing profile photo…'
                          : profile.avatarUrl
                            ? 'Profile photo saved'
                            : 'No profile photo uploaded'}
                    </strong>
                    <p>
                      Drag and drop an image here, or choose a file (PNG, JPG,
                      WebP, or GIF up to 2 MB).
                    </p>
                    <div className="photo-upload-box__actions">
                      <button
                        className="account-button account-button--secondary"
                        disabled={photoBusy}
                        onClick={() => fileInputRef.current?.click()}
                        type="button"
                      >
                        <Icon className="button-icon" name="upload" />
                        <span>
                          {isUploadingPhoto
                            ? 'Uploading…'
                            : profile.avatarUrl
                              ? 'Replace Photo'
                              : 'Upload Photo'}
                        </span>
                      </button>
                      {profile.avatarPath && (
                        <button
                          className="account-button account-button--danger-subtle"
                          disabled={photoBusy}
                          onClick={handleRemovePhoto}
                          type="button"
                        >
                          <Icon className="button-icon" name="trash" />
                          <span>
                            {isRemovingPhoto ? 'Removing…' : 'Remove'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {photoError && (
                  <p className="auth-form__error profile-inline-alert" role="alert">
                    {photoError}
                  </p>
                )}
              </section>

              <section
                aria-labelledby="personal-info-title"
                className="profile-card"
              >
                <div className="profile-card__header">
                  <div>
                    <h2 id="personal-info-title">Personal Information</h2>
                    <p>
                      Manage your full name, phone number, and short bio for
                      your Nexora workspace.
                    </p>
                  </div>
                  {!isEditingProfile && (
                    <button
                      className="account-button account-button--secondary"
                      disabled={profileLoading}
                      onClick={handleStartEdit}
                      type="button"
                    >
                      <Icon className="button-icon" name="edit" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>

                {profileLoading ? (
                  <p className="profile-loading-note" role="status">
                    Loading your saved profile details…
                  </p>
                ) : isEditingProfile ? (
                  <form className="profile-form" onSubmit={handleSaveProfile}>
                    <div className="profile-form__grid">
                      <div className="profile-field">
                        <label htmlFor="profile-full-name">Full Name</label>
                        <input
                          autoComplete="name"
                          disabled={isSavingProfile}
                          id="profile-full-name"
                          maxLength={80}
                          onChange={(event) =>
                            setDraftProfile((current) => ({
                              ...current,
                              fullName: event.target.value,
                            }))
                          }
                          placeholder="Enter your full name"
                          ref={fullNameInputRef}
                          type="text"
                          value={draftProfile.fullName}
                        />
                      </div>

                      <div className="profile-field">
                        <label htmlFor="profile-email-readonly">
                          Email Address
                        </label>
                        <input
                          disabled
                          id="profile-email-readonly"
                          readOnly
                          type="email"
                          value={email}
                        />
                        <small className="profile-field__hint">
                          Email is tied to your verified Nexora sign-in.
                        </small>
                      </div>

                      <div className="profile-field">
                        <label htmlFor="profile-phone">Phone Number</label>
                        <input
                          autoComplete="tel"
                          disabled={isSavingProfile}
                          id="profile-phone"
                          maxLength={30}
                          onChange={(event) =>
                            setDraftProfile((current) => ({
                              ...current,
                              phone: event.target.value,
                            }))
                          }
                          placeholder="Add a phone number"
                          type="tel"
                          value={draftProfile.phone}
                        />
                      </div>
                    </div>

                    <div className="profile-field">
                      <div className="profile-field__label-row">
                        <label htmlFor="profile-bio">Short Bio</label>
                        <span className="profile-char-count">
                          {draftProfile.bio.length} / 240
                        </span>
                      </div>
                      <textarea
                        disabled={isSavingProfile}
                        id="profile-bio"
                        maxLength={240}
                        onChange={(event) =>
                          setDraftProfile((current) => ({
                            ...current,
                            bio: event.target.value,
                          }))
                        }
                        placeholder="Share a brief note about what you're building or exploring in Nexora"
                        rows={4}
                        value={draftProfile.bio}
                      />
                    </div>

                    {profileFormError && (
                      <p className="auth-form__error" role="alert">
                        {profileFormError}
                      </p>
                    )}

                    <div className="profile-form__footer">
                      <span className="profile-session-note">
                        Saved directly to your Nexora account profile.
                      </span>
                      <div className="profile-form__actions">
                        <button
                          className="account-button account-button--secondary"
                          disabled={isSavingProfile}
                          onClick={handleCancelEdit}
                          type="button"
                        >
                          Cancel
                        </button>
                        <button
                          className="account-button account-button--primary"
                          disabled={isSavingProfile}
                          type="submit"
                        >
                          {isSavingProfile ? 'Saving…' : 'Save Changes'}
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <dl className="profile-details-grid">
                    <div className="profile-detail-item">
                      <dt>Full Name</dt>
                      <dd className={profile.fullName ? '' : 'is-empty'}>
                        {profile.fullName || 'Not provided'}
                      </dd>
                    </div>
                    <div className="profile-detail-item">
                      <dt>Email Address</dt>
                      <dd>
                        <span>{email || 'Not available'}</span>
                        {isVerified && (
                          <span className="inline-verified-tag">Verified</span>
                        )}
                      </dd>
                    </div>
                    <div className="profile-detail-item">
                      <dt>Phone Number</dt>
                      <dd className={profile.phone ? '' : 'is-empty'}>
                        {profile.phone || 'Not provided'}
                      </dd>
                    </div>
                    <div className="profile-detail-item profile-detail-item--full">
                      <dt>Short Bio</dt>
                      <dd className={profile.bio ? '' : 'is-empty'}>
                        {profile.bio ||
                          'No bio added yet. Select Edit Profile to add a short introduction.'}
                      </dd>
                    </div>
                  </dl>
                )}
              </section>
            </div>
          )}

          {activeSection === 'security' && (
            <div className="profile-panel-stack">
              <section
                aria-labelledby="account-overview-title"
                className="profile-card"
              >
                <div className="profile-card__header">
                  <div>
                    <h2 id="account-overview-title">Account Overview</h2>
                    <p>
                      Authenticated details read directly from your current
                      Nexora session.
                    </p>
                  </div>
                </div>

                <dl className="profile-details-grid">
                  <div className="profile-detail-item">
                    <dt>Account Email</dt>
                    <dd>{email || 'Unavailable'}</dd>
                  </div>
                  <div className="profile-detail-item">
                    <dt>Verification Status</dt>
                    <dd>
                      <span
                        className={`profile-status-pill${isVerified ? ' is-verified' : ' is-unverified'}`}
                      >
                        <Icon
                          name={isVerified ? 'checkCircle' : 'alertCircle'}
                        />
                        <span>
                          {isVerified ? 'Email Verified' : 'Pending Verification'}
                        </span>
                      </span>
                    </dd>
                  </div>
                  <div className="profile-detail-item">
                    <dt>Account Created</dt>
                    <dd className={user?.created_at ? '' : 'is-empty'}>
                      {formatTimestamp(user?.created_at)}
                    </dd>
                  </div>
                  <div className="profile-detail-item">
                    <dt>Last Sign-In</dt>
                    <dd className={user?.last_sign_in_at ? '' : 'is-empty'}>
                      {formatTimestamp(user?.last_sign_in_at)}
                    </dd>
                  </div>
                </dl>
              </section>

              <section
                aria-labelledby="change-password-title"
                className="profile-card"
              >
                <div className="profile-card__header">
                  <div>
                    <h2 id="change-password-title">Update Password</h2>
                    <p>
                      Verify your current password before choosing a new strong
                      password.
                    </p>
                  </div>
                </div>

                <form
                  className="profile-form profile-form--narrow"
                  onSubmit={handlePasswordSubmit}
                >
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
                    Use at least 10 characters, including uppercase, lowercase,
                    and a number.
                  </p>
                  {renderPasswordField(
                    'profile-confirm-password',
                    'Confirm new password',
                    confirmPassword,
                    setConfirmPassword,
                    'new-password',
                  )}

                  {passwordError && (
                    <p className="auth-form__error" role="alert">
                      {passwordError}
                    </p>
                  )}

                  <div className="profile-form__actions">
                    <button
                      className="account-button account-button--primary"
                      disabled={isUpdatingPassword}
                      type="submit"
                    >
                      {isUpdatingPassword
                        ? 'Updating password…'
                        : 'Change password'}
                    </button>
                  </div>
                </form>
              </section>

              <section
                aria-labelledby="session-control-title"
                className="profile-card profile-card--session"
              >
                <div className="profile-session-row">
                  <div>
                    <h2 id="session-control-title">Active Session</h2>
                    <p>
                      Signed in as <strong>{email}</strong>. Sign out to end
                      your Nexora session on this device.
                    </p>
                  </div>
                  <button
                    className="account-button account-button--secondary"
                    disabled={isSigningOut}
                    onClick={onSignOut}
                    type="button"
                  >
                    <Icon className="button-icon" name="logOut" />
                    <span>{isSigningOut ? 'Signing Out…' : 'Sign Out'}</span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {activeSection === 'activity' && (
            <div className="profile-panel-stack">
              <section
                aria-labelledby="activity-summary-title"
                className="profile-card"
              >
                <div className="profile-card__header">
                  <div>
                    <h2 id="activity-summary-title">Session Summary</h2>
                    <p>
                      Real timestamps provided by your authenticated Nexora
                      account.
                    </p>
                  </div>
                </div>

                <dl className="profile-details-grid">
                  <div className="profile-detail-item">
                    <dt>Last Sign-In</dt>
                    <dd className={user?.last_sign_in_at ? '' : 'is-empty'}>
                      {formatTimestamp(user?.last_sign_in_at)}
                    </dd>
                  </div>
                  <div className="profile-detail-item">
                    <dt>Email Confirmed</dt>
                    <dd
                      className={
                        user?.email_confirmed_at || user?.confirmed_at
                          ? ''
                          : 'is-empty'
                      }
                    >
                      {formatTimestamp(
                        user?.email_confirmed_at || user?.confirmed_at,
                      )}
                    </dd>
                  </div>
                </dl>
              </section>

              <section
                aria-labelledby="activity-feed-title"
                className="profile-card"
              >
                <div className="profile-card__header">
                  <div>
                    <h2 id="activity-feed-title">Recent Activity</h2>
                    <p>
                      Modules you have launched while signed in, ordered latest
                      first.
                    </p>
                  </div>
                  {activity.length > 0 && !activityLoading && (
                    <button
                      className="account-button account-button--danger-subtle"
                      disabled={isClearingActivity || confirmClearHistory}
                      onClick={() => setConfirmClearHistory(true)}
                      type="button"
                    >
                      <Icon className="button-icon" name="trash" />
                      <span>Clear History</span>
                    </button>
                  )}
                </div>

                {confirmClearHistory && (
                  <div className="profile-confirm-box" role="alertdialog" aria-labelledby="clear-history-confirm-title">
                    <div>
                      <strong id="clear-history-confirm-title">
                        Clear all activity history?
                      </strong>
                      <p>
                        This will permanently delete your recorded module
                        launch history from your account.
                      </p>
                    </div>
                    <div className="profile-confirm-box__actions">
                      <button
                        className="account-button account-button--secondary"
                        disabled={isClearingActivity}
                        onClick={() => setConfirmClearHistory(false)}
                        type="button"
                      >
                        Cancel
                      </button>
                      <button
                        className="account-button account-button--danger-solid"
                        disabled={isClearingActivity}
                        onClick={async () => {
                          await onClearActivity?.()
                          setConfirmClearHistory(false)
                        }}
                        type="button"
                      >
                        {isClearingActivity ? 'Clearing…' : 'Confirm Clear'}
                      </button>
                    </div>
                  </div>
                )}

                {activityError && (
                  <div
                    className="profile-setup-banner profile-inline-alert"
                    role="alert"
                  >
                    <div className="profile-setup-banner__copy">
                      <Icon name="alertCircle" />
                      <span>{activityError}</span>
                    </div>
                    <button
                      className="account-button account-button--secondary"
                      disabled={activityLoading}
                      onClick={onRetryActivity}
                      type="button"
                    >
                      {activityLoading ? 'Retrying…' : 'Retry'}
                    </button>
                  </div>
                )}

                {activityLoading ? (
                  <p className="profile-loading-note" role="status">
                    Loading your recent module launches…
                  </p>
                ) : activity.length > 0 ? (
                  <ul className="profile-activity-list">
                    {activity.map((item) => {
                      const resolvedModule = moduleById.get(item.moduleId) || {
                        id: item.moduleId,
                        name: item.moduleName,
                        icon: 'workspace',
                      }

                      return (
                        <li className="profile-activity-item" key={item.id}>
                          <div className="profile-activity-item__info">
                            <span className="profile-activity-item__icon">
                              <Icon name={resolvedModule.icon} />
                            </span>
                            <div className="profile-activity-item__meta">
                              <div className="profile-activity-item__title-row">
                                <strong>{item.moduleName}</strong>
                                {resolvedModule.category && (
                                  <span className="profile-mini-category">
                                    {resolvedModule.category}
                                  </span>
                                )}
                              </div>
                              <time dateTime={item.accessedAt}>
                                Accessed {formatTimestamp(item.accessedAt)}
                              </time>
                            </div>
                          </div>

                          <div className="profile-activity-item__actions">
                            {resolvedModule.url ? (
                              <button
                                className="account-button account-button--secondary"
                                onClick={() => onOpenModule?.(resolvedModule)}
                                type="button"
                              >
                                <span>Reopen</span>
                                <Icon className="button-icon" name="external" />
                              </button>
                            ) : (
                              <span className="availability is-pending">
                                <span className="availability__dot" />
                                Unavailable
                              </span>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  !activityError && (
                    <div className="profile-empty-state" role="status">
                      <span className="empty-state__icon">
                        <Icon name="activity" />
                      </span>
                      <h3>No activity recorded yet</h3>
                      <p>
                        Launch any live module from the dashboard and your
                        recent launches will appear here automatically.
                      </p>
                      <button
                        className="empty-state__reset"
                        onClick={onExploreModules}
                        type="button"
                      >
                        Explore Modules
                      </button>
                    </div>
                  )
                )}
              </section>
            </div>
          )}

          {activeSection === 'favorites' && (
            <div className="profile-panel-stack">
              <section
                aria-labelledby="favorites-title"
                className="profile-card"
              >
                <div className="profile-card__header">
                  <div>
                    <h2 id="favorites-title">Favourite Modules</h2>
                    <p>
                      Quick access to modules you saved from the Nexora
                      dashboard.
                    </p>
                  </div>
                  <span className="module-count">
                    <strong>{favorites.length}</strong>
                    <span>{favorites.length === 1 ? ' saved' : ' saved'}</span>
                  </span>
                </div>

                {favoritesError && (
                  <div
                    className="profile-setup-banner profile-inline-alert"
                    role="alert"
                  >
                    <div className="profile-setup-banner__copy">
                      <Icon name="alertCircle" />
                      <span>{favoritesError}</span>
                    </div>
                    <button
                      className="account-button account-button--secondary"
                      disabled={favoritesLoading}
                      onClick={onRetryFavorites}
                      type="button"
                    >
                      {favoritesLoading ? 'Retrying…' : 'Retry'}
                    </button>
                  </div>
                )}

                {favoritesLoading ? (
                  <p className="profile-loading-note" role="status">
                    Loading your favourite modules…
                  </p>
                ) : favorites.length > 0 ? (
                  <div className="profile-favorites-grid">
                    {favorites.map((item) => {
                      const resolvedModule = moduleById.get(item.moduleId) || {
                        id: item.moduleId,
                        name: item.moduleName,
                        icon: 'workspace',
                      }
                      const isLive = Boolean(resolvedModule.url)
                      const isBusy = Boolean(favoriteBusyIds[item.moduleId])

                      return (
                        <article
                          className="profile-favorite-card"
                          key={item.id || item.moduleId}
                        >
                          <div className="profile-favorite-card__top">
                            <span className="module-icon">
                              <Icon name={resolvedModule.icon} />
                            </span>
                            <button
                              aria-label={`Remove ${item.moduleName} from favourites`}
                              className="favorite-button is-favorite"
                              disabled={isBusy}
                              onClick={() => onToggleFavorite?.(resolvedModule)}
                              title="Remove from favourites"
                              type="button"
                            >
                              <Icon name="starFilled" />
                            </button>
                          </div>

                          <div className="profile-favorite-card__body">
                            <div className="profile-favorite-card__meta">
                              {resolvedModule.category && (
                                <span className="module-category">
                                  {resolvedModule.category}
                                </span>
                              )}
                              <span
                                className={`availability${isLive ? ' is-configured' : ' is-pending'}`}
                              >
                                <span className="availability__dot" />
                                {isLive ? 'External Link' : 'In Development'}
                              </span>
                            </div>
                            <h3>{item.moduleName}</h3>
                            {resolvedModule.description && (
                              <p>{resolvedModule.description}</p>
                            )}
                          </div>

                          <div className="profile-favorite-card__actions">
                            <button
                              className={`account-button ${isLive ? 'account-button--primary' : 'account-button--secondary'}`}
                              onClick={() => onOpenModule?.(resolvedModule)}
                              type="button"
                            >
                              <span>
                                {isLive ? 'Open module' : 'View status'}
                              </span>
                              <Icon
                                className="button-icon"
                                name={isLive ? 'external' : 'clock'}
                              />
                            </button>
                            <button
                              className="account-button account-button--danger-subtle"
                              disabled={isBusy}
                              onClick={() => onToggleFavorite?.(resolvedModule)}
                              type="button"
                            >
                              {isBusy ? 'Removing…' : 'Remove'}
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                ) : (
                  !favoritesError && (
                    <div className="profile-empty-state" role="status">
                      <span className="empty-state__icon">
                        <Icon name="star" />
                      </span>
                      <h3>No favourite modules saved yet</h3>
                      <p>
                        Click the star icon on any module card in the dashboard
                        to save it here for quick access.
                      </p>
                      <button
                        className="empty-state__reset"
                        onClick={onExploreModules}
                        type="button"
                      >
                        Explore Modules
                      </button>
                    </div>
                  )
                )}
              </section>
            </div>
          )}

          {activeSection === 'preferences' && (
            <div className="profile-panel-stack">
              <section
                aria-labelledby="preferences-title"
                className="profile-card"
              >
                <div className="profile-card__header">
                  <div>
                    <h2 id="preferences-title">Workspace Preferences</h2>
                    <p>
                      Customize how Nexora looks and communicates in this
                      browser session.
                    </p>
                  </div>
                  <span className="availability is-pending">
                    <span className="availability__dot" />
                    Session Preview
                  </span>
                </div>

                <div className="preferences-list">
                  <div className="preference-row">
                    <div className="preference-row__copy">
                      <strong>Theme</strong>
                      <p>
                        Nexora Indigo Light is currently active across the
                        workspace.
                      </p>
                    </div>
                    <span className="preference-pill">Indigo Light</span>
                  </div>

                  <div className="preference-row">
                    <div className="preference-row__copy">
                      <strong>Product &amp; Module Announcements</strong>
                      <p>
                        Receive notices when new Nexora modules leave
                        development.
                      </p>
                    </div>
                    <button
                      aria-label="Toggle product and module announcements"
                      aria-pressed={preferences.productUpdates}
                      className={`preference-toggle${preferences.productUpdates ? ' is-on' : ''}`}
                      onClick={() =>
                        setPreferences((current) => ({
                          ...current,
                          productUpdates: !current.productUpdates,
                        }))
                      }
                      type="button"
                    >
                      <span className="preference-toggle__thumb" />
                    </button>
                  </div>

                  <div className="preference-row">
                    <div className="preference-row__copy">
                      <strong>Security Notifications</strong>
                      <p>
                        Show reminders for password updates and account session
                        changes.
                      </p>
                    </div>
                    <button
                      aria-label="Toggle security notifications"
                      aria-pressed={preferences.securityAlerts}
                      className={`preference-toggle${preferences.securityAlerts ? ' is-on' : ''}`}
                      onClick={() =>
                        setPreferences((current) => ({
                          ...current,
                          securityAlerts: !current.securityAlerts,
                        }))
                      }
                      type="button"
                    >
                      <span className="preference-toggle__thumb" />
                    </button>
                  </div>

                  <div className="preference-row">
                    <div className="preference-row__copy">
                      <strong>Compact Workspace Layout</strong>
                      <p>
                        Preview tighter card spacing preference for dense
                        screens.
                      </p>
                    </div>
                    <button
                      aria-label="Toggle compact workspace layout"
                      aria-pressed={preferences.compactCards}
                      className={`preference-toggle${preferences.compactCards ? ' is-on' : ''}`}
                      onClick={() =>
                        setPreferences((current) => ({
                          ...current,
                          compactCards: !current.compactCards,
                        }))
                      }
                      type="button"
                    >
                      <span className="preference-toggle__thumb" />
                    </button>
                  </div>
                </div>

                <div className="profile-form__footer">
                  <span className="profile-session-note">
                    Preference syncing to your account will be added in a later
                    phase.
                  </span>
                  <button
                    className="account-button account-button--secondary"
                    onClick={() =>
                      onNotify(
                        'info',
                        'Preferences updated for your current browser session.',
                      )
                    }
                    type="button"
                  >
                    Save Preferences
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
