import PropTypes from 'prop-types';
import { ACTIVITY_COLOR_OPTIONS, ACTIVITY_ICON_OPTIONS, DEFAULT_ACTIVITY_ICON, ICON_URL_BY_KEY } from '../../lib/activityTypeOptions';

const ActivityTypesManager = ({
  activeIconGlyph,
  activeIconKey,
  activeTypeColor,
  activeTypeMetricKind,
  activeTypeMetricLabel,
  activeTypeName,
  customActivityTypes,
  deletingType,
  editTypeId,
  filteredCustomTypes,
  getTypeColor,
  handleCreateNewTypeMode,
  handleDeleteType,
  handleEditTypeSelection,
  handleTypeFormSubmit,
  hasLegacyCustomIcon,
  isEditingType,
  measurementHelpText,
  selectedEditType,
  setTypeSearch,
  typeError,
  typeSearch,
  updateActiveTypeField,
}) => (
  <section className="home-card activity-types-shell">
    <div className="home-section-head activity-types-shell-head">
      <div>
        <h2>Manage Activity Types</h2>
      </div>
    </div>

    {typeError && <p className="message-error">{typeError}</p>}

    <div className="activity-types-manager">
      <aside className="activity-types-list-panel">
        <div className="activity-types-list-head">
          <h3>Your Custom Types</h3>
        </div>

        {customActivityTypes.length > 0 && (
          <div className="activity-types-search">
            <label htmlFor="activity-type-search">Search</label>
            <input
              id="activity-type-search"
              type="text"
              placeholder="Search activity types"
              value={typeSearch}
              onChange={(e) => setTypeSearch(e.target.value)}
            />
          </div>
        )}

        {customActivityTypes.length === 0 ? (
          <div className="activity-types-empty">
            <span className="activity-types-empty-icon" aria-hidden="true">+</span>
            <p className="activity-types-empty-title">No custom activity types yet</p>
            <p className="activity-types-empty-copy">
              Create your first custom type to organize sessions and metrics.
            </p>
            <div className="activity-types-empty-examples" aria-hidden="true">
              <span className="activity-types-empty-label">Try examples:</span>
              <div className="activity-types-empty-tags">
                <span className="activity-types-empty-tag">Reading · pages</span>
                <span className="activity-types-empty-tag">Workout · reps</span>
                <span className="activity-types-empty-tag">Coding · commits</span>
              </div>
            </div>
          </div>
        ) : filteredCustomTypes.length === 0 ? (
          <div className="activity-types-empty activity-types-empty--search">
            <p className="message-muted">No custom activity types match your search.</p>
            <button
              type="button"
              className="secondary-button compact-button"
              onClick={() => setTypeSearch('')}
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="activity-type-list">
            {filteredCustomTypes.map((type) => {
              const kind = type.metricKind || 'NONE';
              const kindLabel = kind === 'NONE' ? 'Time only' : (kind === 'INTEGER' ? 'Whole number' : 'Decimal');
              return (
                <button
                  key={type.id}
                  type="button"
                  className={`activity-type-list-item ${editTypeId === type.id && isEditingType ? 'active' : ''}`}
                  onClick={() => handleEditTypeSelection(type.id)}
                  style={{ '--activity-type-color': getTypeColor(type.id) }}
                >
                  <div className="activity-type-list-item-top">
                    <span className="activity-type-list-name">{type.name}</span>
                    <span className="activity-type-list-kind">{kindLabel}</span>
                  </div>
                  <span className="activity-type-list-meta">
                    {kind === 'NONE' ? 'Time tracking only' : `${kind} • ${type.metricLabel || 'unit'}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </aside>

      <div className="activity-types-editor-panel">
        <div className="activity-types-editor-head">
          <div className="activity-types-editor-title-wrap">
            <h3>{isEditingType ? 'Edit Activity Type' : 'Create Activity Type'}</h3>
            <p className="activity-types-editor-subtitle">
              {isEditingType
                ? `Editing ${selectedEditType?.name || 'selected type'}`
                : 'Create a new custom activity type'}
            </p>
          </div>
        </div>

        <form onSubmit={handleTypeFormSubmit} className="activity-types-editor-form">
          <div>
            <div className="activity-type-name-head">
              <label htmlFor="activity-type-name">Name</label>
              <span className="activity-type-name-icon-preview" aria-hidden="true">{activeIconGlyph}</span>
            </div>
            <input
              id="activity-type-name"
              type="text"
              value={activeTypeName}
              onChange={(e) => updateActiveTypeField('name', e.target.value)}
              required
            />
          </div>

          <div>
            <span className="activity-types-group-label">Icon (optional)</span>
            <div className="activity-type-icon-picker" role="group" aria-label="Activity icon picker">
              {hasLegacyCustomIcon && (
                <button
                  type="button"
                  className="activity-type-icon-option active"
                  aria-label="Current custom icon"
                  title="Current custom icon"
                  disabled
                >
                  <span aria-hidden="true">🖼️</span>
                </button>
              )}
              <button
                type="button"
                className={`activity-type-icon-option${activeIconKey === '' && !hasLegacyCustomIcon ? ' active' : ''}`}
                onClick={() => updateActiveTypeField('iconUrl', '')}
                aria-label="Use default activity icon"
                aria-pressed={activeIconKey === '' && !hasLegacyCustomIcon}
              >
                <span aria-hidden="true">{DEFAULT_ACTIVITY_ICON}</span>
              </button>
              {ACTIVITY_ICON_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  className={`activity-type-icon-option${activeIconKey === option.key ? ' active' : ''}`}
                  onClick={() => updateActiveTypeField('iconUrl', ICON_URL_BY_KEY[option.key])}
                  aria-label={option.label}
                  aria-pressed={activeIconKey === option.key}
                  title={option.label}
                >
                  <span aria-hidden="true">{option.emoji}</span>
                </button>
              ))}
            </div>
            <p className="activity-types-field-help">
              {hasLegacyCustomIcon
                ? 'Current custom icon is kept unless you pick a new one.'
                : 'Pick a quick icon for this activity type.'}
            </p>
          </div>

          <div>
            <span className="activity-types-group-label">Color</span>
            <div className="activity-type-color-picker" role="group" aria-label="Activity color picker">
              {ACTIVITY_COLOR_OPTIONS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`activity-type-color-swatch${activeTypeColor === color ? ' active' : ''}`}
                  style={{ '--activity-swatch-color': color }}
                  onClick={() => updateActiveTypeField('color', color)}
                  aria-label={`Select color ${color}`}
                  aria-pressed={activeTypeColor === color}
                />
              ))}
            </div>
            <p className="activity-types-field-help">
              Used for this activity type&apos;s pills and tags.
            </p>
          </div>

          <div>
            <label htmlFor="activity-type-metric-kind">Measurement Type</label>
            <select
              id="activity-type-metric-kind"
              value={activeTypeMetricKind}
              onChange={(e) => updateActiveTypeField('metricKind', e.target.value)}
            >
              <option value="NONE">Time only</option>
              <option value="INTEGER">Whole Number</option>
              <option value="DECIMAL">Decimal</option>
            </select>
            <p className="activity-types-field-help">
              {measurementHelpText}
            </p>
          </div>

          {activeTypeMetricKind !== 'NONE' && (
            <div>
              <label htmlFor="activity-type-metric-label">What to Track (Unit Name)</label>
              <input
                id="activity-type-metric-label"
                type="text"
                value={activeTypeMetricLabel}
                onChange={(e) => updateActiveTypeField('metricLabel', e.target.value)}
                placeholder="e.g. pages, km, games, reps"
              />
              {isEditingType && (
                <p className="activity-types-field-help">
                  You can&apos;t change the measurement type after you&apos;ve logged sessions with it.
                </p>
              )}
            </div>
          )}

          <div className="home-row activity-types-form-actions">
            <button type="submit" className="activity-type-submit-button">
              {isEditingType ? 'Save Changes' : 'Create Activity Type'}
            </button>
            {isEditingType && (
              <button
                type="button"
                className="secondary-button"
                onClick={handleCreateNewTypeMode}
                disabled={deletingType}
              >
                Create New Instead
              </button>
            )}
            {isEditingType && (
              <button
                type="button"
                className="danger-soft-button"
                onClick={handleDeleteType}
                disabled={deletingType}
              >
                {deletingType ? 'Deleting...' : 'Delete Activity Type'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  </section>
);

ActivityTypesManager.propTypes = {
  activeIconGlyph: PropTypes.any,
  activeIconKey: PropTypes.any,
  activeTypeColor: PropTypes.any,
  activeTypeMetricKind: PropTypes.any,
  activeTypeMetricLabel: PropTypes.any,
  activeTypeName: PropTypes.any,
  customActivityTypes: PropTypes.any,
  deletingType: PropTypes.any,
  editTypeId: PropTypes.any,
  filteredCustomTypes: PropTypes.any,
  getTypeColor: PropTypes.func,
  handleCreateNewTypeMode: PropTypes.func,
  handleDeleteType: PropTypes.func,
  handleEditTypeSelection: PropTypes.func,
  handleTypeFormSubmit: PropTypes.func,
  hasLegacyCustomIcon: PropTypes.any,
  isEditingType: PropTypes.any,
  measurementHelpText: PropTypes.any,
  selectedEditType: PropTypes.any,
  setTypeSearch: PropTypes.func,
  typeError: PropTypes.any,
  typeSearch: PropTypes.any,
  updateActiveTypeField: PropTypes.func,
};

export default ActivityTypesManager;
