import PropTypes from 'prop-types';

const StartSessionCard = ({
  activityTypes,
  loadingTypes,
  goalEnabled,
  handleStartSession,
  moreOptionsOpen,
  notesOpen,
  notesPreview,
  selectedStartActivityType,
  sessionError,
  sessionForm,
  sessionNotice,
  setGoalEnabled,
  setMoreOptionsOpen,
  setNotesOpen,
  setSessionForm,
}) => (
  <section className="home-card home-no-live-card home-no-live-card--hero">
    <div className="home-empty-state home-empty-state--hero">
      <div>
        <h2>Start a focused session</h2>
        <p className="message-muted">Choose your activity, set visibility, and begin.</p>
      </div>
    </div>
    {sessionError && <p className="message-error">{sessionError}</p>}
    {sessionNotice && <p className="message-muted">{sessionNotice}</p>}
    <form id="home-quick-start-form" onSubmit={handleStartSession} className="home-start-form">
      <div className="home-setup-flow">
        <div className="home-setup-step home-primary-field">
          <label htmlFor="home-activity-select">1. Activity</label>
          <select
            id="home-activity-select"
            value={sessionForm.activityTypeId}
            onChange={(e) => setSessionForm((prev) => ({ ...prev, activityTypeId: e.target.value }))}
            required
          >
            {activityTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </div>

        <div className="home-setup-step home-visibility-row">
          <label>2. Visibility</label>
          <div className="home-visibility-tabs home-visibility-tabs--segmented" role="group" aria-label="Session visibility">
            <button
              type="button"
              className={`home-visibility-tab ${sessionForm.visibility === 'PRIVATE' ? 'active' : ''}`}
              onClick={() => setSessionForm((prev) => ({ ...prev, visibility: 'PRIVATE', notifyFriends: false }))}
              aria-pressed={sessionForm.visibility === 'PRIVATE'}
            >
              Private
            </button>
            <button
              type="button"
              className={`home-visibility-tab ${sessionForm.visibility === 'FRIENDS' ? 'active' : ''}`}
              onClick={() => setSessionForm((prev) => ({ ...prev, visibility: 'FRIENDS' }))}
              aria-pressed={sessionForm.visibility === 'FRIENDS'}
            >
              Friends
            </button>
            <button
              type="button"
              className={`home-visibility-tab ${sessionForm.visibility === 'PUBLIC' ? 'active' : ''}`}
              onClick={() => setSessionForm((prev) => ({ ...prev, visibility: 'PUBLIC' }))}
              aria-pressed={sessionForm.visibility === 'PUBLIC'}
            >
              Public
            </button>
          </div>
        </div>
        <div className="home-setup-step home-notify-row">
          <label htmlFor="home-notify-friends">3. Notify friends</label>
          <label
            htmlFor="home-notify-friends"
            className={`home-notify-control${sessionForm.visibility === 'PRIVATE' ? ' is-disabled' : ''}`}
          >
            <input
              id="home-notify-friends"
              type="checkbox"
              className="home-notify-input"
              checked={!!sessionForm.notifyFriends}
              disabled={sessionForm.visibility === 'PRIVATE'}
              onChange={(e) => {
                const checked = e.target.checked;
                setSessionForm((prev) => ({
                  ...prev,
                  notifyFriends: prev.visibility === 'PRIVATE' ? false : checked,
                }));
              }}
            />
            <span className="home-notify-switch" aria-hidden="true" />
            <span className="home-notify-label">
              {sessionForm.visibility === 'PRIVATE'
                ? 'Notify friends (not available for private sessions)'
                : 'Notify my friends when this session starts'}
            </span>
          </label>
        </div>

        {!loadingTypes && activityTypes.length === 0 && (
          <p className="message-muted" style={{ margin: 0 }}>
            Create an activity type first.
          </p>
        )}

        <div className={`home-subpanel home-more-options-accordion home-more-options-accordion--advanced ${moreOptionsOpen ? 'open' : ''}`}>
          <button
            type="button"
            className="home-more-options-header"
            onClick={() => setMoreOptionsOpen((prev) => !prev)}
            aria-expanded={moreOptionsOpen}
          >
            <span className="home-more-options-trigger">
              <span className="home-more-options-title">Advanced settings</span>
              <span className="home-more-options-meta">Title, notes, goal (optional)</span>
            </span>
            <span className="home-more-options-chevron" aria-hidden="true">
              {moreOptionsOpen ? '▲' : '▼'}
            </span>
          </button>
          {moreOptionsOpen && (
            <div className="home-more-options-panel">
              <div className="home-options-group">
                <p className="home-options-group-title">Title</p>
                <div>
                  <label>Title (optional)</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={sessionForm.title}
                    onChange={(e) => setSessionForm((prev) => ({ ...prev, title: e.target.value }))}
                  />
                </div>
              </div>

              <div className="home-options-group">
                <p className="home-options-group-title">Notes</p>
                {!notesOpen ? (
                  <>
                    <button
                      type="button"
                      className="home-link-button"
                      onClick={() => setNotesOpen(true)}
                    >
                      {sessionForm.description ? 'Edit notes ▼' : 'Add notes ▼'}
                    </button>
                    {notesPreview && (
                      <p className="message-muted home-notes-preview">{notesPreview}</p>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <label>Notes (optional)</label>
                      <textarea
                        value={sessionForm.description}
                        maxLength={2000}
                        onChange={(e) => setSessionForm((prev) => ({ ...prev, description: e.target.value }))}
                      />
                    </div>
                    <button
                      type="button"
                      className="home-link-button"
                      onClick={() => setNotesOpen(false)}
                    >
                      Done notes ▲
                    </button>
                  </>
                )}
              </div>

              <div className="home-options-group">
                <p className="home-options-group-title">Goal</p>
                <button
                  type="button"
                  className="secondary-button home-goal-toggle-button"
                  onClick={() => {
                    const enabled = !goalEnabled;
                    setGoalEnabled(enabled);
                    if (!enabled) {
                      setSessionForm((prev) => ({
                        ...prev,
                        goalType: 'NONE',
                        goalTarget: '',
                        goalNote: '',
                      }));
                    } else if (sessionForm.goalType === 'NONE') {
                      setSessionForm((prev) => ({ ...prev, goalType: 'TIME', goalTarget: '' }));
                    }
                  }}
                  aria-expanded={goalEnabled}
                >
                  {goalEnabled ? 'Hide goal ▲' : 'Add a goal ▼'}
                </button>
                {goalEnabled && (
                  <>
                    <div className="home-options-grid">
                      <div>
                        <label>Goal type</label>
                        <select
                          value={sessionForm.goalType}
                          onChange={(e) => {
                            const nextGoalType = e.target.value;
                            setSessionForm((prev) => ({
                              ...prev,
                              goalType: nextGoalType,
                              goalTarget: nextGoalType === prev.goalType ? prev.goalTarget : '',
                            }));
                          }}
                        >
                          <option value="TIME">Time</option>
                          <option
                            value="METRIC"
                            disabled={!selectedStartActivityType || selectedStartActivityType.metricKind === 'NONE'}
                          >
                            Metric ({selectedStartActivityType?.metricLabel || 'unit'})
                          </option>
                        </select>
                      </div>
                      <div>
                        <label>
                          Goal value {sessionForm.goalType === 'TIME'
                            ? '(e.g. 5h20m1s or 1:30:00)'
                            : `(${selectedStartActivityType?.metricLabel || 'units'})`}
                        </label>
                        <input
                          type={sessionForm.goalType === 'TIME' ? 'text' : 'number'}
                          min={sessionForm.goalType === 'TIME' ? undefined : '0'}
                          step={sessionForm.goalType === 'METRIC' && selectedStartActivityType?.metricKind === 'INTEGER' ? '1' : 'any'}
                          value={sessionForm.goalTarget}
                          onChange={(e) => setSessionForm((prev) => ({ ...prev, goalTarget: e.target.value }))}
                          placeholder={sessionForm.goalType === 'TIME' ? 'e.g. 5h20m1s, 20m5s, 5m, or 1:30:00' : 'e.g. 10'}
                        />
                      </div>
                    </div>
                    <div>
                      <label>Goal note (optional)</label>
                      <input
                        type="text"
                        maxLength={255}
                        value={sessionForm.goalNote}
                        onChange={(e) => setSessionForm((prev) => ({ ...prev, goalNote: e.target.value }))}
                        placeholder="e.g. finish chapter 3"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="home-start-cta-row">
          <button type="submit" className="home-start-submit home-start-submit--hero" disabled={activityTypes.length === 0}>
            Start Session
          </button>
        </div>
      </div>
    </form>
  </section>
);

StartSessionCard.propTypes = {
  loadingTypes: PropTypes.bool.isRequired,
  activityTypes: PropTypes.any,
  goalEnabled: PropTypes.any,
  handleStartSession: PropTypes.func,
  moreOptionsOpen: PropTypes.any,
  notesOpen: PropTypes.any,
  notesPreview: PropTypes.func,
  selectedStartActivityType: PropTypes.any,
  sessionError: PropTypes.any,
  sessionForm: PropTypes.any,
  sessionNotice: PropTypes.any,
  setGoalEnabled: PropTypes.func,
  setMoreOptionsOpen: PropTypes.func,
  setNotesOpen: PropTypes.func,
  setSessionForm: PropTypes.func,
};

export default StartSessionCard;
