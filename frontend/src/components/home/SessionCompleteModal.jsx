import PropTypes from 'prop-types';

const SessionCompleteModal = ({ summary, reflectionRef, reflection, onReflectionChange, onDismiss }) => (
  <div className="modal-overlay session-complete-overlay" role="presentation">
    <div
      className="session-complete-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-complete-title"
    >
      <div className="session-complete-check-wrap">
        <span className="session-complete-check" aria-hidden="true">
          <svg viewBox="0 0 24 24" role="img" focusable="false">
            <path d="M9.55 16.2 5.6 12.25l1.35-1.4 2.6 2.6 7.5-7.5 1.4 1.4-8.9 8.85Z" />
          </svg>
        </span>
      </div>

      <div className="session-complete-head">
        <h2 id="session-complete-title">Session complete</h2>
        <p className="session-complete-subtext">
          {summary.activityName} · {summary.durationLabel}
        </p>
        <p className="session-complete-feed-line">
          <span className="session-complete-feed-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" role="img" focusable="false">
              <path d="M2.5 1.8h11a.7.7 0 0 1 .7.7v11a.7.7 0 0 1-.7.7h-11a.7.7 0 0 1-.7-.7v-11a.7.7 0 0 1 .7-.7Zm.3 1.4v10.3h10.3V3.2H2.8Zm2.1 1.4h6.2v1.1H4.9V4.6Zm0 2.5h6.2v1.1H4.9V7.1Zm0 2.5h4.1v1.1H4.9V9.6Z" />
            </svg>
          </span>
          <span>Shared to your feed</span>
        </p>
      </div>

      {summary.streakMilestoneText && (
        <div className="session-complete-streak-banner">
          {summary.streakMilestoneText}
        </div>
      )}

      <div className="session-complete-stats" aria-label="Session summary">
        <div className="session-complete-stat-pill">
          <span>Total Time</span>
          <strong>{summary.totalTimeLabel}</strong>
        </div>
        <div className={`session-complete-stat-pill session-complete-stat-pill--streak${summary.didStreakIncrease ? ' is-incremented' : ''}`}>
          <span>Current Streak</span>
          <strong>{summary.currentStreak}</strong>
        </div>
        <div className="session-complete-stat-pill">
          <span>Sessions This Week</span>
          <strong>{summary.sessionsThisWeek}</strong>
        </div>
      </div>

      {summary.showReflectionInput && (
        <div className="session-complete-reflection">
          <label htmlFor="session-complete-reflection">Add a quick reflection (optional)</label>
          <input
            id="session-complete-reflection"
            type="text"
            ref={reflectionRef}
            maxLength={180}
            value={reflection}
            onChange={(event) => onReflectionChange(event.target.value)}
            placeholder="Any notes for next time?"
          />
        </div>
      )}

      <div className="session-complete-actions">
        <button
          type="button"
          className="compact-button session-complete-done-button"
          onClick={onDismiss}
        >
          Done
        </button>
      </div>
    </div>
  </div>
);

SessionCompleteModal.propTypes = {
  summary: PropTypes.shape({
    activityName: PropTypes.string,
    durationLabel: PropTypes.string,
    streakMilestoneText: PropTypes.string,
    totalTimeLabel: PropTypes.string,
    didStreakIncrease: PropTypes.bool,
    currentStreak: PropTypes.number,
    sessionsThisWeek: PropTypes.number,
    showReflectionInput: PropTypes.bool,
  }).isRequired,
  reflectionRef: PropTypes.shape({ current: PropTypes.any }),
  reflection: PropTypes.string,
  onReflectionChange: PropTypes.func.isRequired,
  onDismiss: PropTypes.func.isRequired,
};

SessionCompleteModal.defaultProps = {
  reflectionRef: null,
  reflection: '',
};

export default SessionCompleteModal;
