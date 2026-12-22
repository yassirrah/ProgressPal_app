import PropTypes from 'prop-types';

const NOTE_SAVE_LABELS = {
  idle: 'Only you can see this note.',
  saving: 'Saving...',
  saved: 'Saved. Only you can see this note.',
  error: "Not saved yet. We'll try again when you type or end the session.",
};

const SessionToolsCard = ({
  formatGoalValue,
  goalPanelOpen,
  handleAdjustMetricProgress,
  hasLiveGoal,
  hasLiveQuickNote,
  isSessionPaused,
  liveGoalDoneNumeric,
  liveGoalPercentLabel,
  liveGoalProgressPct,
  liveGoalStatusSecondaryLabel,
  liveGoalStatusSecondaryValue,
  liveGoalTargetLabel,
  liveMetricKind,
  liveMetricLabel,
  liveQuickNote,
  liveSession,
  liveStartedAtLabel,
  liveTrackingLabel,
  liveVisibilityLabel,
  metricProgressDraft,
  openRoomPanel,
  persistMetricProgress,
  quickNoteSaveState,
  roomAlertBadgeCount,
  roomPanelOpen,
  savingProgress,
  sessionToolsGoalPreview,
  sessionToolsNotesPreview,
  sessionToolsOpen,
  setGoalPanelOpen,
  setLiveQuickNote,
  setMetricProgressDraft,
  setSessionToolsOpen,
}) => (
  <section className={`home-card session-tools-card${sessionToolsOpen ? ' is-open' : ' is-collapsed'}`}>
    <button
      type="button"
      className="session-tools-toggle"
      onClick={() => setSessionToolsOpen((isOpen) => !isOpen)}
      aria-expanded={sessionToolsOpen}
      aria-controls="home-session-tools-content"
    >
      <span className="session-tools-toggle-copy">
        <span className="session-tools-section-label">Session tools</span>
        <span className="session-tools-preview">
          {sessionToolsGoalPreview} · {sessionToolsNotesPreview}
        </span>
      </span>
      <span className="session-tools-chevron" aria-hidden="true">
        <svg viewBox="0 0 16 16" focusable="false">
          <path d="M4.2 6.2 8 10l3.8-3.8 1.1 1.1L8 12.2 3.1 7.3l1.1-1.1Z" />
        </svg>
      </span>
    </button>
    <div
      id="home-session-tools-content"
      className={`session-tools-collapsible${sessionToolsOpen ? ' is-open' : ''}`}
      aria-hidden={!sessionToolsOpen}
      inert={!sessionToolsOpen}
    >
      <div className="session-tools-collapsible-inner">
        <div className="session-tools-grid">
          <article className={`session-tools-panel session-tools-panel--overview${!hasLiveGoal ? ' session-tools-panel--overview-empty' : ''}`}>
            <div className="session-tools-head">
              <h3>Goal status</h3>
              {!goalPanelOpen && (
                <button
                  type="button"
                  className="compact-button live-goal-tools-cta"
                  onClick={() => setGoalPanelOpen(true)}
                  aria-label={hasLiveGoal ? 'Edit goal' : 'Set goal'}
                >
                  {hasLiveGoal ? 'Edit Goal' : 'Set Goal'}
                </button>
              )}
            </div>
        {hasLiveGoal ? (
          <>
            <div className="session-tools-stats">
              <div className="session-tools-stat">
                <span>Completed</span>
                <strong>{liveGoalPercentLabel}</strong>
              </div>
              <div className="session-tools-stat">
                <span>{liveGoalStatusSecondaryLabel}</span>
                <strong>{liveGoalStatusSecondaryValue}</strong>
              </div>
              <div className="session-tools-stat">
                <span>Target</span>
                <strong>{liveGoalTargetLabel}</strong>
              </div>
            </div>
            {liveGoalProgressPct != null && (
              <div className="live-goal-progress">
                <div className="live-goal-progress-row">
                  <span className="live-goal-label">Progress</span>
                  <span className="live-goal-value">
                    {formatGoalValue(liveGoalDoneNumeric, liveSession.goalType, liveMetricLabel)} / {liveGoalTargetLabel}
                  </span>
                </div>
                <div className="live-goal-progress-bar">
                  <span style={{ width: `${liveGoalProgressPct}%` }} />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="session-tools-empty">
            <p className="message-muted" style={{ margin: 0 }}>
              No goal set for this session. Add one to keep your effort measurable.
            </p>
          </div>
        )}

        <div className="session-tools-details">
          <div className="session-tools-detail">
            <span>Status</span>
            <strong>{isSessionPaused ? 'Paused' : 'Live'}</strong>
          </div>
          <div className="session-tools-detail">
            <span>Started</span>
            <strong>{liveStartedAtLabel}</strong>
          </div>
          <div className="session-tools-detail">
            <span>Visibility</span>
            <strong>{liveVisibilityLabel}</strong>
          </div>
          <div className="session-tools-detail">
            <span>Tracking</span>
            <strong>{liveTrackingLabel}</strong>
          </div>
        </div>

        {liveMetricKind !== 'NONE' && (
          <div className="live-metric-tracker">
            <div className="live-metric-tracker-head">
              <span className="live-goal-label">{liveMetricLabel} progress</span>
            </div>
            {liveMetricKind === 'INTEGER' ? (
              <div className="live-metric-stepper">
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={() => handleAdjustMetricProgress(-1)}
                  disabled={savingProgress || isSessionPaused || Number(metricProgressDraft || 0) <= 0}
                  aria-label={`Decrease ${liveMetricLabel} progress`}
                >
                  -
                </button>
                <span className="live-metric-current">
                  {metricProgressDraft === '' ? '0' : metricProgressDraft}
                </span>
                <button
                  type="button"
                  className="compact-button live-metric-plus"
                  onClick={() => handleAdjustMetricProgress(1)}
                  disabled={savingProgress || isSessionPaused}
                  aria-label={`Increase ${liveMetricLabel} progress`}
                >
                  +
                </button>
              </div>
            ) : (
              <div className="live-metric-tracker-actions">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={metricProgressDraft}
                  onChange={(e) => setMetricProgressDraft(e.target.value)}
                  placeholder={`Current ${liveMetricLabel}`}
                  disabled={isSessionPaused}
                />
                <button
                  type="button"
                  className="secondary-button compact-button"
                  onClick={() => persistMetricProgress(metricProgressDraft, {
                    previousValue: Number(liveSession.metricCurrentValue ?? 0),
                    withUndo: true,
                  })}
                  disabled={savingProgress || isSessionPaused}
                >
                  {savingProgress ? 'Saving...' : 'Save Progress'}
                </button>
              </div>
            )}
          </div>
        )}
          </article>

          <article className="session-tools-panel session-tools-panel--notes">
            <div className="session-tools-head">
              <h3>Quick notes</h3>
              <button
                type="button"
                className={`home-link-button session-tools-clear-button${hasLiveQuickNote ? ' active' : ''}`}
                onClick={() => setLiveQuickNote('')}
                disabled={!hasLiveQuickNote}
              >
                Clear
              </button>
            </div>
        <p className="session-tools-note-helper">
          Capture your intention, blockers, or next step while you stay in flow.
        </p>
        <div className="session-tools-note-field">
          <label htmlFor="live-quick-note" className="session-tools-note-label">Session note</label>
          <textarea
            id="live-quick-note"
            className="live-quick-note-textarea"
            value={liveQuickNote}
            maxLength={2000}
            onChange={(e) => setLiveQuickNote(e.target.value)}
            placeholder="What are you focusing on right now?"
          />
          <p className={`session-tools-note-save ${quickNoteSaveState}`} role="status">
            {NOTE_SAVE_LABELS[quickNoteSaveState] || NOTE_SAVE_LABELS.idle}
          </p>
            </div>
          </article>

          <article className="session-tools-panel session-tools-panel--room">
            <div className="session-tools-room-copy">
              <div className="session-tools-head">
                <h3>Room</h3>
                {roomAlertBadgeCount > 0 && (
                  <span className="session-tools-room-badge">
                    {roomAlertBadgeCount}
                  </span>
                )}
              </div>
              <p className="session-tools-note-helper">
                Review join requests, participants, and room chat without leaving your session.
              </p>
            </div>
            <button
              type="button"
              className={`secondary-button compact-button session-tools-room-button${roomPanelOpen ? ' is-open' : ''}`}
              onClick={openRoomPanel}
            >
              Open Room
            </button>
          </article>
        </div>
      </div>
    </div>
  </section>
);

SessionToolsCard.propTypes = {
  formatGoalValue: PropTypes.func,
  goalPanelOpen: PropTypes.any,
  handleAdjustMetricProgress: PropTypes.func,
  hasLiveGoal: PropTypes.any,
  hasLiveQuickNote: PropTypes.any,
  isSessionPaused: PropTypes.any,
  liveGoalDoneNumeric: PropTypes.func,
  liveGoalPercentLabel: PropTypes.any,
  liveGoalProgressPct: PropTypes.any,
  liveGoalStatusSecondaryLabel: PropTypes.any,
  liveGoalStatusSecondaryValue: PropTypes.any,
  liveGoalTargetLabel: PropTypes.any,
  liveMetricKind: PropTypes.any,
  liveMetricLabel: PropTypes.any,
  liveQuickNote: PropTypes.any,
  liveSession: PropTypes.any,
  liveStartedAtLabel: PropTypes.any,
  liveTrackingLabel: PropTypes.any,
  liveVisibilityLabel: PropTypes.any,
  metricProgressDraft: PropTypes.any,
  openRoomPanel: PropTypes.func,
  persistMetricProgress: PropTypes.func,
  quickNoteSaveState: PropTypes.any,
  roomAlertBadgeCount: PropTypes.any,
  roomPanelOpen: PropTypes.any,
  savingProgress: PropTypes.any,
  sessionToolsGoalPreview: PropTypes.any,
  sessionToolsNotesPreview: PropTypes.any,
  sessionToolsOpen: PropTypes.any,
  setGoalPanelOpen: PropTypes.func,
  setLiveQuickNote: PropTypes.func,
  setMetricProgressDraft: PropTypes.func,
  setSessionToolsOpen: PropTypes.func,
};

export default SessionToolsCard;
