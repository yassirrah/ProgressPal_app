import PropTypes from 'prop-types';
import { formatCompactDuration } from '../../lib/homeHelpers';

const LiveSessionCard = ({
  goalPanelOpen,
  handleSaveLiveGoal,
  handleStopClick,
  handleStopSession,
  handleTogglePauseState,
  homeMomentumStats,
  isSessionPaused,
  liveCardAccentClass,
  liveFocusLabel,
  liveGoalForm,
  liveMetricKind,
  liveMetricLabel,
  livePhaseStates,
  liveRingCircumference,
  liveRingDashOffset,
  liveRingRadius,
  liveSessionInsights,
  liveSessionType,
  liveStartedAtLabel,
  liveTimerDisplay,
  liveTrackingLabel,
  liveVisibilityLabel,
  openRoomPanel,
  roomAlertBadgeCount,
  roomPanelOpen,
  savingGoal,
  savingPauseState,
  sessionError,
  sessionNotice,
  setGoalPanelOpen,
  setLiveGoalForm,
  setStopMetricValue,
  setStopPanelOpen,
  showStopMetricInput,
  stopMetricValue,
  stopPanelOpen,
}) => (
  <section className={`home-card live-session-card ${liveCardAccentClass}`}>
    {sessionError && <p className="message-error">{sessionError}</p>}
    {sessionNotice && <p className="message-muted live-inline-feedback">{sessionNotice}</p>}
    <div className="live-session-card-header">
      <span className="live-session-card-kicker">
        <span className="live-page-kicker-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" role="img" focusable="false">
            <path d="M8.7 1.3 3.9 8h3l-.7 6.7L12.1 8H9.2l-.5-6.7Z" />
          </svg>
        </span>
        <span>Activity</span>
      </span>
      <h1 className="live-session-card-title">{liveSessionType?.name || 'Live session'}</h1>
    </div>
    <div className="live-hero-layout">
      <div className="live-session-stage">
        <aside className="live-session-facts" aria-label="Session details">
          <div className="live-session-fact">
            <span className="live-session-fact-label">Status</span>
            <strong className={`live-session-fact-value live-session-fact-value--status${isSessionPaused ? ' is-paused' : ''}`}>
              <span className="live-session-fact-dot" aria-hidden="true" />
              <span>{isSessionPaused ? 'Paused' : 'Live now'}</span>
            </strong>
          </div>
          <div className="live-session-fact">
            <span className="live-session-fact-label">Started</span>
            <strong className="live-session-fact-value">{liveStartedAtLabel}</strong>
          </div>
          <div className="live-session-fact">
            <span className="live-session-fact-label">Visibility</span>
            <strong className="live-session-fact-value">{liveVisibilityLabel}</strong>
          </div>
          <div className="live-session-fact">
            <span className="live-session-fact-label">Tracking</span>
            <strong className="live-session-fact-value">{liveTrackingLabel}</strong>
          </div>
        </aside>

        <div className="live-session-focus">
          <div className="live-timer-ring-shell" aria-label={`Focused for ${liveTimerDisplay}`}>
            <svg
              className="live-timer-ring-svg"
              viewBox="0 0 180 180"
              role="img"
              aria-hidden="true"
            >
              <circle
                className="live-timer-ring-track"
                cx="90"
                cy="90"
                r={liveRingRadius}
              />
              <circle
                className="live-timer-ring-progress"
                cx="90"
                cy="90"
                r={liveRingRadius}
                strokeDasharray={liveRingCircumference}
                strokeDashoffset={liveRingDashOffset}
              />
            </svg>
            <div className="live-timer-ring-center">
              <span className="live-timer-value live-timer-value--hero">{liveTimerDisplay}</span>
              <span className="live-timer-subtle">Focused</span>
            </div>
          </div>
          <div className="live-phase-indicator" aria-label="Session phase progress">
            {livePhaseStates.map((state, index) => (
              <span
                key={`phase-${index + 1}`}
                className={`live-phase-segment live-phase-segment--${state}`}
                aria-hidden="true"
              />
            ))}
          </div>
          <div className="live-hero-meta-cluster" aria-label="Session status">
            <span className="live-hero-meta-pill live-hero-meta-pill--streak">
              <span className="live-hero-streak-dot" aria-hidden="true" />
              <span className="live-hero-streak-value">{homeMomentumStats.streak}-day streak</span>
            </span>
            <span className="live-hero-meta-pill live-hero-meta-pill--status">{liveFocusLabel}</span>
            <button
              type="button"
              className={`live-hero-room-button${roomPanelOpen ? ' is-open' : ''}`}
              onClick={openRoomPanel}
            >
            <span className="live-hero-room-button-icon" aria-hidden="true">
              <svg viewBox="0 0 16 16" role="img" focusable="false">
                <path d="M5.2 8.3a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2Zm0-4.1a1.5 1.5 0 1 0 0 3.1 1.5 1.5 0 0 0 0-3.1Zm5.6 3.3a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4Zm0-3.3a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2ZM1.3 13c0-2.1 2.1-3.3 3.9-3.3s3.9 1.2 3.9 3.3v.4H1.3V13Zm6.6-.7c-.3-1.1-1.6-1.5-2.7-1.5-1 0-2.4.4-2.7 1.5H8Zm.9 1.1c0-1.6 1.6-2.5 3-2.5s3 1 3 2.5v.1H8.8v-.1Zm4.7-.9c-.3-.7-1.2-.9-1.8-.9-.6 0-1.5.2-1.8.9h3.6Z" />
              </svg>
            </span>
            <span>Open Room</span>
            {roomAlertBadgeCount > 0 && (
              <span className="live-hero-room-button-badge" aria-label={`${roomAlertBadgeCount} room alert${roomAlertBadgeCount === 1 ? '' : 's'}`}>
                {roomAlertBadgeCount}
              </span>
            )}
          </button>
          </div>
        </div>

        <aside className="live-session-today" aria-label="Today's sessions">
          <span className="live-session-today-label">Today&apos;s sessions</span>
          <div className="live-session-mini-chart" aria-hidden="true">
            {liveSessionInsights.bars.map((bar) => (
              <span
                key={bar.key}
                className={`live-session-mini-bar${bar.isToday ? ' is-today' : ''}${bar.totalSeconds > 0 ? ' is-active' : ''}`}
                style={{ '--bar-height': `${bar.height}` }}
              />
            ))}
          </div>
          <strong className="live-session-today-total">
            {formatCompactDuration(liveSessionInsights.todayTotalSeconds)}
          </strong>
          <span className="live-session-today-subtitle">total today</span>
        </aside>
      </div>

      {!stopPanelOpen && (
        <div className="live-session-action-bar">
          <button
            type="button"
            className="live-ghost-button compact-button live-action-button"
            onClick={handleTogglePauseState}
            disabled={savingPauseState}
          >
            {savingPauseState ? 'Saving...' : (isSessionPaused ? 'Resume Session' : 'Pause Session')}
          </button>
          <button
            type="button"
            className="live-primary-button compact-button live-end-button live-action-button"
            onClick={handleStopClick}
          >
            <span className="danger-soft-button-icon" aria-hidden="true">■</span>
            <span>End Session</span>
          </button>
        </div>
      )}
    </div>

    {stopPanelOpen && (
      <div className="home-subpanel home-stop-panel">
        <p className="message-muted" style={{ marginTop: 0 }}>
          {showStopMetricInput ? 'Add results before ending.' : 'Confirm end session.'}
        </p>
        {showStopMetricInput && (
          <div>
            <label>
              {liveMetricLabel} ({liveMetricKind === 'INTEGER' ? 'whole number' : 'decimal allowed'}):
            </label>
            <input
              type="number"
              step={liveMetricKind === 'INTEGER' ? '1' : 'any'}
              value={stopMetricValue}
              onChange={(e) => setStopMetricValue(e.target.value)}
              placeholder={`Optional ${liveMetricLabel}`}
            />
            <p className="message-muted" style={{ margin: '4px 0 0' }}>
              Optional. Leave empty to use your current live progress.
            </p>
          </div>
        )}
        <div className="home-row">
          <button type="button" className="danger-soft-button live-end-button" onClick={handleStopSession}>
            <span className="danger-soft-button-icon" aria-hidden="true">■</span>
            <span>Save &amp; End</span>
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setStopPanelOpen(false)}
          >
            Cancel
          </button>
        </div>
      </div>
    )}

    {goalPanelOpen && (
      <div className="home-subpanel live-goal-editor-panel">
        <p className="message-muted" style={{ marginTop: 0 }}>
          Update your session goal.
        </p>
        <div>
          <label>Goal type</label>
          <select
            value={liveGoalForm.goalType}
            onChange={(e) => {
              const nextGoalType = e.target.value;
              setLiveGoalForm((prev) => ({
                ...prev,
                goalType: nextGoalType,
                goalTarget: nextGoalType === prev.goalType ? prev.goalTarget : '',
              }));
            }}
          >
            <option value="NONE">None</option>
            <option value="TIME">Time</option>
            <option value="METRIC" disabled={liveMetricKind === 'NONE'}>
              Metric ({liveMetricLabel || 'unit'})
            </option>
          </select>
        </div>
        {liveGoalForm.goalType !== 'NONE' && (
          <div>
            <label>
              Target {liveGoalForm.goalType === 'TIME' ? '(e.g. 5h20m1s or 1:30:00)' : `(${liveMetricLabel || 'units'})`}
            </label>
            <input
              type={liveGoalForm.goalType === 'TIME' ? 'text' : 'number'}
              min={liveGoalForm.goalType === 'TIME' ? undefined : '0'}
              step={liveGoalForm.goalType === 'METRIC' && liveMetricKind === 'INTEGER' ? '1' : 'any'}
              value={liveGoalForm.goalTarget}
              onChange={(e) => setLiveGoalForm((prev) => ({ ...prev, goalTarget: e.target.value }))}
              placeholder={liveGoalForm.goalType === 'TIME' ? 'e.g. 5h20m1s, 20m5s, 5m, or 1:30:00' : 'e.g. 10'}
            />
          </div>
        )}
        <div>
          <label>Goal note (optional)</label>
          <input
            type="text"
            maxLength={255}
            value={liveGoalForm.goalNote}
            onChange={(e) => setLiveGoalForm((prev) => ({ ...prev, goalNote: e.target.value }))}
            placeholder="e.g. finish chapter 3"
          />
        </div>
        <div className="home-row">
          <button type="button" onClick={handleSaveLiveGoal} disabled={savingGoal}>
            {savingGoal ? 'Saving...' : 'Save Goal'}
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setGoalPanelOpen(false)}
            disabled={savingGoal}
          >
            Cancel
          </button>
        </div>
      </div>
    )}
  </section>
);

LiveSessionCard.propTypes = {
  goalPanelOpen: PropTypes.any,
  handleSaveLiveGoal: PropTypes.func,
  handleStopClick: PropTypes.func,
  handleStopSession: PropTypes.func,
  handleTogglePauseState: PropTypes.func,
  homeMomentumStats: PropTypes.any,
  isSessionPaused: PropTypes.any,
  liveCardAccentClass: PropTypes.func,
  liveFocusLabel: PropTypes.any,
  liveGoalForm: PropTypes.any,
  liveMetricKind: PropTypes.any,
  liveMetricLabel: PropTypes.any,
  livePhaseStates: PropTypes.any,
  liveRingCircumference: PropTypes.any,
  liveRingDashOffset: PropTypes.any,
  liveRingRadius: PropTypes.any,
  liveSessionInsights: PropTypes.any,
  liveSessionType: PropTypes.any,
  liveStartedAtLabel: PropTypes.any,
  liveTimerDisplay: PropTypes.any,
  liveTrackingLabel: PropTypes.any,
  liveVisibilityLabel: PropTypes.any,
  openRoomPanel: PropTypes.func,
  roomAlertBadgeCount: PropTypes.any,
  roomPanelOpen: PropTypes.any,
  savingGoal: PropTypes.any,
  savingPauseState: PropTypes.any,
  sessionError: PropTypes.any,
  sessionNotice: PropTypes.any,
  setGoalPanelOpen: PropTypes.func,
  setLiveGoalForm: PropTypes.func,
  setStopMetricValue: PropTypes.func,
  setStopPanelOpen: PropTypes.func,
  showStopMetricInput: PropTypes.any,
  stopMetricValue: PropTypes.any,
  stopPanelOpen: PropTypes.any,
};

export default LiveSessionCard;
