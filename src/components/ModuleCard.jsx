import { Icon } from './Icon.jsx'

export function ModuleCard({ module, onOpen, index = 0 }) {
  const isExternal = Boolean(module.url)

  return (
    <article
      className={`module-card${isExternal ? ' is-live' : ' is-dev'}`}
      style={{ '--card-delay': `${Math.min(index * 45, 320)}ms` }}
    >
      <div className="module-card__topline">
        <span className="module-icon">
          <Icon name={module.icon} />
        </span>
        <span
          className={`availability${isExternal ? ' is-configured' : ' is-pending'}`}
        >
          <span className="availability__dot" />
          {isExternal ? 'External Link' : 'In Development'}
        </span>
      </div>
      <div className="module-card__content">
        <span className="module-category">{module.category}</span>
        <h3>{module.name}</h3>
        {module.description && <p>{module.description}</p>}
      </div>
      <button
        className={`module-action${isExternal ? '' : ' module-action--muted'}`}
        onClick={() => onOpen(module)}
        type="button"
      >
        <span>{isExternal ? 'Open module' : 'View status'}</span>
        <Icon
          className="module-action__icon"
          name={isExternal ? 'external' : 'clock'}
        />
      </button>
    </article>
  )
}
