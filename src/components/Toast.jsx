import { useEffect } from 'react'
import { Icon } from './Icon.jsx'

export function Toast({ notification, onDismiss }) {
  useEffect(() => {
    if (!notification) return undefined

    const timer = window.setTimeout(
      () => onDismiss(notification.id),
      notification.duration || 5000,
    )
    return () => window.clearTimeout(timer)
  }, [notification, onDismiss])

  if (!notification) return null

  return (
    <div
      aria-live={notification.type === 'error' ? 'assertive' : 'polite'}
      className={`toast toast--${notification.type}`}
      role={notification.type === 'error' ? 'alert' : 'status'}
    >
      <span>{notification.message}</span>
      <button
        aria-label="Dismiss notification"
        onClick={() => onDismiss(notification.id)}
        type="button"
      >
        <Icon name="close" />
      </button>
    </div>
  )
}
