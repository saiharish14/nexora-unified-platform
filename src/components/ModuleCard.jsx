import { Icon } from './Icon.jsx'

export function ModuleCard({
  module,
  onOpen,
  isFavorite = false,
  favoriteBusy = false,
  onToggleFavorite,
  index = 0,
}) {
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
        <div className="module-card__top-actions">
          <span
            className={`availability${isExternal ? ' is-configured' : ' is-pending'}`}
          >
            <span className="availability__dot" />
            {isExternal ? 'External Link' : 'In Development'}
          </span>
          {onToggleFavorite && (
            <button
              aria-label={
                isFavorite
                  ? `Remove ${module.name} from favourites`
                  : `Add ${module.name} to favourites`
              }
              aria-pressed={isFavorite}
              className={`favorite-button${isFavorite ? ' is-favorite' : ''}`}
              disabled={favoriteBusy}
              onClick={() => onToggleFavorite(module)}
              title={
                isFavorite ? 'Remove from favourites' : 'Add to favourites'
              }
              type="button"
            >
              <Icon name={isFavorite ? 'starFilled' : 'star'} />
            </button>
          )}
        </div>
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
