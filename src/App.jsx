import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import heroImg from './assets/hero.png'
import nexoraLogo from './assets/nexora-logo.png'
import {
  AuthDialog,
  ProfileDialog,
  UnderDevelopmentDialog,
} from './components/Dialogs.jsx'
import { Icon } from './components/Icon.jsx'
import { ModuleCard } from './components/ModuleCard.jsx'
import { Toast } from './components/Toast.jsx'
import {
  categories,
  modules,
  underDevelopmentModuleIds,
} from './data/modules.js'
import { supabase } from './lib/supabase.js'
import './App.css'

const authRedirectBase = import.meta.env.VITE_AUTH_REDIRECT_URL

function getAuthRedirectUrl(flow) {
  const redirectUrl = new URL(
    authRedirectBase || window.location.origin,
    window.location.origin,
  )
  redirectUrl.searchParams.set('auth', flow)
  return redirectUrl.toString()
}

function clearAuthRedirect() {
  const url = new URL(window.location.href)
  url.searchParams.delete('auth')
  window.history.replaceState(
    {},
    '',
    `${url.pathname}${url.search}${url.hash}`,
  )
}

function isVerifiedSession(session) {
  return Boolean(
    session?.access_token &&
      session.user &&
      (session.user.email_confirmed_at || session.user.confirmed_at),
  )
}

function App() {
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('All Modules')
  const [activeNav, setActiveNav] = useState(() =>
    window.location.hash === '#modules' ? 'modules' : 'dashboard',
  )
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [authMode, setAuthMode] = useState(() =>
    new URLSearchParams(window.location.search).get('auth') === 'password-reset'
      ? 'reset'
      : null,
  )
  const [selectedModule, setSelectedModule] = useState(null)
  const [underDevelopmentModule, setUnderDevelopmentModule] = useState(null)
  const [authSession, setAuthSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authInitializationError, setAuthInitializationError] = useState('')
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [passwordRecoveryReady, setPasswordRecoveryReady] = useState(false)
  const [notification, setNotification] = useState(null)
  const notificationId = useRef(0)
  const passwordRecoveryActive = useRef(false)
  const confirmationRedirectPending = useRef(
    new URLSearchParams(window.location.search).get('auth') ===
      'email-confirmation',
  )

  const notify = useCallback((type, message) => {
    notificationId.current += 1
    setNotification({ id: notificationId.current, type, message })
  }, [])

  const dismissNotification = useCallback((id) => {
    setNotification((current) => (current?.id === id ? null : current))
  }, [])

  useEffect(() => {
    let active = true
    let authEventVersion = 0
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      authEventVersion += 1
      if (!active) return

      if (event === 'PASSWORD_RECOVERY') {
        passwordRecoveryActive.current = true
        setPasswordRecoveryReady(true)
        setAuthMode('reset')
        setSelectedModule(null)
        setAuthSession(null)
      } else if (passwordRecoveryActive.current) {
        setAuthSession(null)
      } else {
        setAuthSession(isVerifiedSession(session) ? session : null)
      }

      if (event === 'SIGNED_OUT') {
        setSelectedModule(null)
        passwordRecoveryActive.current = false
        setPasswordRecoveryReady(false)
      }

      if (
        confirmationRedirectPending.current &&
        isVerifiedSession(session)
      ) {
        confirmationRedirectPending.current = false
        clearAuthRedirect()
        notify(
          'success',
          'Your email is confirmed. You can now access Nexora.',
        )
      }

      setAuthLoading(false)
      setAuthInitializationError('')
    })
    const initialAuthEventVersion = authEventVersion

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active || authEventVersion !== initialAuthEventVersion) return
        if (error) throw error

        if (
          new URLSearchParams(window.location.search).get('auth') !==
          'password-reset'
        ) {
          setAuthSession(
            isVerifiedSession(data.session) ? data.session : null,
          )
        } else {
          setAuthSession(null)
        }
        setAuthLoading(false)
        setAuthInitializationError('')
      })
      .catch((error) => {
        if (!active || authEventVersion !== initialAuthEventVersion) return

        setAuthSession(null)
        setAuthLoading(false)
        setAuthInitializationError(
          error.message || 'Unable to restore your Nexora session.',
        )
      })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [notify])

  useEffect(() => {
    const modulesEl = document.getElementById('modules')
    if (!modulesEl || typeof IntersectionObserver === 'undefined') return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        if (entry.isIntersecting) {
          setActiveNav('modules')
        } else if (window.scrollY < modulesEl.offsetTop - 200) {
          setActiveNav('dashboard')
        }
      },
      { threshold: 0.2 },
    )

    observer.observe(modulesEl)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const revealTargets = document.querySelectorAll('[data-reveal]')
    if (!revealTargets.length) return undefined

    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      revealTargets.forEach((el) => el.classList.add('is-revealed'))
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' },
    )

    revealTargets.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!mobileMenuOpen) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileMenuOpen])

  async function authenticate({ email, password, mode }) {
    if (mode === 'register') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: getAuthRedirectUrl('email-confirmation'),
        },
      })

      if (error) throw error

      if (isVerifiedSession(data.session)) {
        return { session: data.session }
      }

      if (data.user?.identities?.length === 0) {
        return {
          type: 'notice',
          message:
            'If this address can be registered, check your email for next steps.',
        }
      }

      if (
        data.user &&
        !data.user.email_confirmed_at &&
        !data.user.confirmed_at
      ) {
        return { type: 'confirmation', email }
      }

      throw new Error(
        'We could not confirm the registration response. Please try signing in or register again.',
      )
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) throw error
    if (!isVerifiedSession(data.session)) {
      throw new Error(
        'Confirm your email address before signing in to Nexora.',
      )
    }

    return { session: data.session }
  }

  async function requestPasswordReset(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthRedirectUrl('password-reset'),
    })

    if (error) throw error
  }

  async function updatePassword(password) {
    if (!passwordRecoveryActive.current) {
      throw new Error(
        'This password-reset link is no longer valid. Request a new link.',
      )
    }

    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error

    passwordRecoveryActive.current = false
    setPasswordRecoveryReady(false)
    clearAuthRedirect()
    const {
      data: { session },
    } = await supabase.auth.getSession()
    setAuthSession(isVerifiedSession(session) ? session : null)
  }

  async function changePassword({ currentPassword, newPassword }) {
    if (!isVerifiedSession(authSession) || !authSession.user.email) {
      throw new Error('Sign in before changing your password.')
    }

    const { error: reauthenticationError } =
      await supabase.auth.signInWithPassword({
        email: authSession.user.email,
        password: currentPassword,
      })
    if (reauthenticationError) {
      throw new Error(
        'The current password could not be verified. Please check it and try again.',
      )
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })
    if (error) throw error
    notify('success', 'Your password has been changed successfully.')
  }

  async function signOut() {
    setIsSigningOut(true)

    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error

      setAuthSession(null)
      setSelectedModule(null)
      setAuthMode(null)
      setMobileMenuOpen(false)
      notify('success', 'You have been signed out successfully.')
    } catch (error) {
      notify('error', error.message || 'Unable to sign out. Please try again.')
    } finally {
      setIsSigningOut(false)
    }
  }

  function requestModuleAccess(module) {
    if (underDevelopmentModuleIds.has(module.id)) {
      setUnderDevelopmentModule(module)
      return
    }

    setSelectedModule(module)

    if (isVerifiedSession(authSession) && module.url) {
      const moduleTab = window.open(module.url, '_blank')
      if (moduleTab) moduleTab.opener = null
      return
    }

    setAuthMode('signin')
  }

  function handleAuthenticationSuccess(session, pendingModuleTab, mode) {
    if (!isVerifiedSession(session)) return false

    setAuthSession(session)
    if (mode === 'signin') {
      notify(
        'success',
        'Welcome back to Nexora! You have signed in successfully.',
      )
    } else {
      notify('success', 'Your Nexora account is ready.')
    }

    if (selectedModule?.url) {
      if (pendingModuleTab && !pendingModuleTab.closed) {
        pendingModuleTab.location.replace(selectedModule.url)
      } else {
        const moduleTab = window.open(selectedModule.url, '_blank')
        if (!moduleTab) return false
        moduleTab.opener = null
      }
    }
    setSelectedModule(null)
    setAuthMode(null)
    return true
  }

  function openAccountDialog(mode) {
    setMobileMenuOpen(false)
    setAuthMode(mode)
  }

  function closeAuthDialog() {
    const abortingRecovery =
      authMode === 'reset' && passwordRecoveryActive.current
    setAuthMode(null)
    setSelectedModule(null)
    clearAuthRedirect()

    if (abortingRecovery) {
      passwordRecoveryActive.current = false
      setPasswordRecoveryReady(false)
      setAuthSession(null)
      supabase.auth.signOut({ scope: 'local' }).then(({ error }) => {
        if (error) {
          notify(
            'error',
            'The recovery session could not be closed. Sign out before leaving this device.',
          )
        }
      })
    }
  }

  function handleNavSelect(target) {
    setActiveNav(target)
    setMobileMenuOpen(false)
  }

  const filteredModules = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return modules.filter((module) => {
      const matchesCategory =
        activeCategory === 'All Modules' ||
        module.category === activeCategory
      const matchesQuery =
        normalizedQuery.length === 0 ||
        `${module.name} ${module.description} ${module.category}`
          .toLowerCase()
          .includes(normalizedQuery)

      return matchesCategory && matchesQuery
    })
  }, [activeCategory, query])

  const liveModuleCount = modules.filter((module) => Boolean(module.url)).length
  const isSignedIn = Boolean(authSession?.user)

  return (
    <div className="app-shell" id="dashboard">
      <header className="site-header">
        <div className="site-header__inner">
          <a
            aria-label="Nexora home"
            className="brand"
            href="#dashboard"
            onClick={() => handleNavSelect('dashboard')}
          >
            <img alt="" className="brand__logo" src={nexoraLogo} />
            <span className="brand__name">Nexora</span>
          </a>

          <nav aria-label="Main navigation" className="main-nav">
            <a
              aria-current={activeNav === 'dashboard' ? 'page' : undefined}
              className={`main-nav__link${activeNav === 'dashboard' ? ' is-active' : ''}`}
              href="#dashboard"
              onClick={() => handleNavSelect('dashboard')}
            >
              Dashboard
            </a>
            <a
              aria-current={activeNav === 'modules' ? 'page' : undefined}
              className={`main-nav__link${activeNav === 'modules' ? ' is-active' : ''}`}
              href="#modules"
              onClick={() => handleNavSelect('modules')}
            >
              Modules
            </a>
          </nav>

          <div className="header-right">
            <div
              className={`workspace-label${isSignedIn ? ' is-authenticated' : ''}`}
            >
              <span className="workspace-label__dot" />
              <span>Your workspace</span>
            </div>

            <div className="header-account-actions">
              {authLoading ? (
                <span className="auth-session-status" role="status">
                  Restoring session…
                </span>
              ) : isSignedIn ? (
                <>
                  <span
                    className="auth-user-email"
                    title={authSession.user.email}
                  >
                    {authSession.user.email}
                  </span>
                  <button
                    className="account-button account-button--secondary"
                    onClick={() => openAccountDialog('profile')}
                    type="button"
                  >
                    Profile
                  </button>
                  <button
                    className="account-button account-button--secondary"
                    disabled={isSigningOut}
                    onClick={signOut}
                    type="button"
                  >
                    {isSigningOut ? 'Signing Out…' : 'Sign Out'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="account-button account-button--secondary"
                    onClick={() => openAccountDialog('signin')}
                    type="button"
                  >
                    Sign In
                  </button>
                  <button
                    className="account-button account-button--primary"
                    onClick={() => openAccountDialog('register')}
                    type="button"
                  >
                    Create Account
                  </button>
                </>
              )}
            </div>
          </div>

          <button
            aria-controls="mobile-navigation-drawer"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="mobile-menu-toggle"
            onClick={() => setMobileMenuOpen((open) => !open)}
            type="button"
          >
            <Icon name={mobileMenuOpen ? 'close' : 'menu'} />
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="mobile-drawer" id="mobile-navigation-drawer">
            <nav aria-label="Mobile navigation" className="mobile-drawer__nav">
              <a
                aria-current={activeNav === 'dashboard' ? 'page' : undefined}
                className={`mobile-drawer__link${activeNav === 'dashboard' ? ' is-active' : ''}`}
                href="#dashboard"
                onClick={() => handleNavSelect('dashboard')}
              >
                Dashboard
              </a>
              <a
                aria-current={activeNav === 'modules' ? 'page' : undefined}
                className={`mobile-drawer__link${activeNav === 'modules' ? ' is-active' : ''}`}
                href="#modules"
                onClick={() => handleNavSelect('modules')}
              >
                Modules
              </a>
            </nav>

            <div className="mobile-drawer__divider" />

            <div className="mobile-drawer__workspace">
              <span
                className={`workspace-label${isSignedIn ? ' is-authenticated' : ''}`}
              >
                <span className="workspace-label__dot" />
                <span>Your workspace</span>
              </span>
            </div>

            <div className="mobile-drawer__account">
              {authLoading ? (
                <span className="auth-session-status" role="status">
                  Restoring session…
                </span>
              ) : isSignedIn ? (
                <>
                  <span className="mobile-drawer__email">
                    {authSession.user.email}
                  </span>
                  <div className="mobile-drawer__buttons">
                    <button
                      className="account-button account-button--secondary"
                      onClick={() => openAccountDialog('profile')}
                      type="button"
                    >
                      Profile
                    </button>
                    <button
                      className="account-button account-button--secondary"
                      disabled={isSigningOut}
                      onClick={signOut}
                      type="button"
                    >
                      {isSigningOut ? 'Signing Out…' : 'Sign Out'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="mobile-drawer__buttons">
                  <button
                    className="account-button account-button--secondary"
                    onClick={() => openAccountDialog('signin')}
                    type="button"
                  >
                    Sign In
                  </button>
                  <button
                    className="account-button account-button--primary"
                    onClick={() => openAccountDialog('register')}
                    type="button"
                  >
                    Create Account
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="page-content">
        <section aria-labelledby="hero-title" className="hero-panel">
          <div aria-hidden="true" className="hero-panel__glow" />
          <div className="hero-copy">
            <div className="eyebrow">
              <Icon name="sparkles" />
              <span>ONE WORKSPACE. MANY POSSIBILITIES.</span>
            </div>
            <h1 id="hero-title">
              A clearer way to move{' '}
              <span className="hero-title__accent">ideas</span> forward.
            </h1>
            <p className="hero-description">
              Meet Nexora — a curated suite of specialized web applications
              brought together into one focused, cohesive workspace.
            </p>
            <div className="hero-actions">
              <a
                className="primary-button"
                href="#modules"
                onClick={() => handleNavSelect('modules')}
              >
                <span>Explore modules</span>
                <Icon className="primary-button__icon" name="arrow" />
              </a>
              <a className="secondary-button" href="#how-it-works">
                How it works
              </a>
            </div>
            <div className="hero-note">
              <span className="hero-note__dot" />
              <span>
                Nine focused tools ({liveModuleCount} live,{' '}
                {modules.length - liveModuleCount} in development) — one place
                to begin
              </span>
            </div>
          </div>

          <div aria-hidden="true" className="hero-visual">
            <div className="hero-visual__glow" />
            <div className="hero-visual__frame">
              <div className="hero-visual__halo" />
              <div className="hero-visual__ring" />
              <img alt="" className="hero-visual__image" src={heroImg} />
            </div>
            <div className="hero-float-card hero-float-card--top">
              <span className="hero-float-card__icon">
                <Icon name="sparkles" />
              </span>
              <span className="hero-float-card__body">
                <strong>Made for momentum</strong>
                <small>Your work, in one view</small>
              </span>
            </div>
            <div className="hero-float-card hero-float-card--bottom">
              <span className="hero-float-card__number">09</span>
              <span className="hero-float-card__body">
                <strong>Modules</strong>
                <small>Ready to explore</small>
              </span>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="why-title"
          className="why-section reveal-section"
          data-reveal
        >
          <div className="section-intro section-intro--center">
            <span className="section-kicker">WHY NEXORA</span>
            <h2 id="why-title">Everything works better, together</h2>
            <p>
              A considered home for the tools and tasks that move your work
              forward.
            </p>
          </div>
          <div className="why-grid">
            <article className="why-card">
              <span className="why-card__icon">
                <Icon name="workspace" />
              </span>
              <h3>One unified workspace</h3>
              <p>
                Keep your digital toolkit in one clear, organized place without
                juggling scattered links.
              </p>
            </article>
            <article className="why-card">
              <span className="why-card__icon">
                <Icon name="tools" />
              </span>
              <h3>Specialized tools, close by</h3>
              <p>
                Find a focused application for the task at hand without extra
                searching or context switching.
              </p>
            </article>
            <article className="why-card">
              <span className="why-card__icon">
                <Icon name="experience" />
              </span>
              <h3>A consistent experience</h3>
              <p>
                Move between ideas inside a cohesive, familiar interface crafted
                for clarity and speed.
              </p>
            </article>
          </div>
        </section>

        <section
          aria-labelledby="how-title"
          className="how-section reveal-section"
          data-reveal
          id="how-it-works"
        >
          <div className="section-intro section-intro--center">
            <span className="section-kicker">HOW IT WORKS</span>
            <h2 id="how-title">A simple way to get started</h2>
            <p>
              From creating your account to launching specialized applications in
              three clear steps.
            </p>
          </div>
          <div className="steps-grid">
            <article className="step-card">
              <div className="step-card__visual">
                <span className="step-card__icon">
                  <Icon name="account" />
                </span>
                <span className="step-card__number">01</span>
              </div>
              <div className="step-card__copy">
                <h3>Create an account</h3>
                <p>
                  Register with your email and confirm your address to activate
                  your Nexora workspace account.
                </p>
              </div>
            </article>
            <article className="step-card">
              <div className="step-card__visual">
                <span className="step-card__icon">
                  <Icon name="compass" />
                </span>
                <span className="step-card__number">02</span>
              </div>
              <div className="step-card__copy">
                <h3>Explore the modules</h3>
                <p>
                  Browse the collection by category or search to find the tool
                  that fits what you need.
                </p>
              </div>
            </article>
            <article className="step-card">
              <div className="step-card__visual">
                <span className="step-card__icon">
                  <Icon name="launch" />
                </span>
                <span className="step-card__number">03</span>
              </div>
              <div className="step-card__copy">
                <h3>Open the tool you need</h3>
                <p>
                  Sign in to launch connected modules in a new tab, while
                  upcoming tools remain in development.
                </p>
              </div>
            </article>
          </div>
          <p className="how-note">
            Sign in or create an account to access protected module launches.
            Verify your email address to activate a new account.
          </p>
        </section>

        <section
          aria-labelledby="modules-title"
          className="modules-section reveal-section"
          data-reveal
          id="modules"
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">THE NEXORA COLLECTION</span>
              <h2 id="modules-title">Find your next tool</h2>
              <p>
                Explore all nine applications across health, operations,
                design, community, education, and commerce.
              </p>
            </div>
            <span className="module-count">
              <strong>{filteredModules.length}</strong>
              <span>
                {filteredModules.length === 1 ? ' module' : ' modules'}
              </span>
            </span>
          </div>

          <div className="module-controls">
            <div
              aria-label="Filter modules by category"
              className="category-filters"
              role="group"
            >
              {categories.map((category) => (
                <button
                  aria-pressed={activeCategory === category}
                  className={`filter-button${activeCategory === category ? ' is-selected' : ''}`}
                  key={category}
                  onClick={() => setActiveCategory(category)}
                  type="button"
                >
                  {category}
                </button>
              ))}
            </div>
            <label className="search-field">
              <Icon className="search-field__icon" name="search" />
              <span className="visually-hidden">Search modules</span>
              <input
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search modules"
                type="search"
                value={query}
              />
              {query && (
                <button
                  aria-label="Clear search"
                  className="search-field__clear"
                  onClick={() => setQuery('')}
                  type="button"
                >
                  <Icon name="close" />
                </button>
              )}
            </label>
          </div>

          {filteredModules.length > 0 ? (
            <div aria-live="polite" className="module-grid">
              {filteredModules.map((module, index) => (
                <ModuleCard
                  index={index}
                  key={module.id}
                  module={module}
                  onOpen={requestModuleAccess}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state" role="status">
              <span className="empty-state__icon">
                <Icon name="search" />
              </span>
              <h3>No modules found</h3>
              <p>
                Try a different keyword or clear your selected category filter.
              </p>
              <button
                className="empty-state__reset"
                onClick={() => {
                  setQuery('')
                  setActiveCategory('All Modules')
                }}
                type="button"
              >
                Clear filters
              </button>
            </div>
          )}
        </section>

        <section
          aria-labelledby="cta-title"
          className="final-cta reveal-section"
          data-reveal
        >
          <div className="final-cta__copy">
            <span className="section-kicker">YOUR NEXT STEP STARTS HERE</span>
            <h2 id="cta-title">Find a tool for what&apos;s next</h2>
            <p>
              Explore the Nexora collection and launch the module built for your
              next idea.
            </p>
          </div>
          <a
            className="primary-button final-cta__button"
            href="#modules"
            onClick={() => handleNavSelect('modules')}
          >
            <span>Explore modules</span>
            <Icon className="primary-button__icon" name="arrow" />
          </a>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer__main">
          <div className="footer-about">
            <a
              aria-label="Nexora home"
              className="footer-brand"
              href="#dashboard"
              onClick={() => handleNavSelect('dashboard')}
            >
              <img alt="" src={nexoraLogo} />
              <span>Nexora</span>
            </a>
            <p className="footer-tagline">
              Thoughtful tools for what comes next.
            </p>
            <p className="footer-description">
              A unified workspace for focused digital experiences that help move
              your ideas forward.
            </p>
            <p className="footer-value">
              <Icon name="sparkles" />
              <span>Useful tools, brought together with purpose.</span>
            </p>
          </div>

          <nav aria-label="Footer navigation" className="footer-links">
            <h2>Explore</h2>
            <a href="#dashboard" onClick={() => handleNavSelect('dashboard')}>
              Dashboard
            </a>
            <a href="#modules" onClick={() => handleNavSelect('modules')}>
              Modules
            </a>
            <a href="#how-it-works">How It Works</a>
          </nav>

          <div
            aria-label="Account links"
            className="footer-links footer-links--account"
          >
            <h2>Your account</h2>
            {isSignedIn ? (
              <>
                <span
                  className="footer-auth-email"
                  title={authSession.user.email}
                >
                  {authSession.user.email}
                </span>
                <button
                  onClick={() => openAccountDialog('profile')}
                  type="button"
                >
                  Profile
                </button>
                <button
                  disabled={isSigningOut}
                  onClick={signOut}
                  type="button"
                >
                  {isSigningOut ? 'Signing Out…' : 'Sign Out'}
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => openAccountDialog('signin')}
                  type="button"
                >
                  Sign In
                </button>
                <button
                  onClick={() => openAccountDialog('register')}
                  type="button"
                >
                  Create Account
                </button>
              </>
            )}
          </div>

          <div className="footer-cta">
            <h2>Get started</h2>
            <p>Find a tool for your next idea.</p>
            <a
              className="footer-module-action"
              href="#modules"
              onClick={() => handleNavSelect('modules')}
            >
              <span>Explore Modules</span>
              <Icon name="arrow" />
            </a>
          </div>
        </div>
        <div className="site-footer__bottom">
          <span>© 2026 Nexora. All rights reserved.</span>
        </div>
      </footer>

      {authMode &&
        (authMode === 'profile' && isVerifiedSession(authSession) ? (
          <ProfileDialog
            email={authSession.user.email}
            onChangePassword={changePassword}
            onClose={() => setAuthMode(null)}
            onNotify={notify}
          />
        ) : (
          authMode !== 'profile' && (
            <AuthDialog
              authenticationError={authInitializationError}
              clearAuthRedirect={clearAuthRedirect}
              mode={authMode}
              module={selectedModule}
              onAuthenticate={authenticate}
              onAuthenticationSuccess={handleAuthenticationSuccess}
              onClose={closeAuthDialog}
              onForgotPassword={requestPasswordReset}
              onModeChange={setAuthMode}
              onNotify={notify}
              onResetPassword={updatePassword}
              recoveryReady={passwordRecoveryReady}
            />
          )
        ))}

      {underDevelopmentModule && (
        <UnderDevelopmentDialog
          module={underDevelopmentModule}
          onClose={() => setUnderDevelopmentModule(null)}
        />
      )}

      <Toast
        notification={notification}
        onDismiss={dismissNotification}
      />
    </div>
  )
}

export default App
