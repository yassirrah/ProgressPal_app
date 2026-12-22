import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { formatCompactDuration } from '../../lib/homeHelpers';
import '../../styles/live-card.css';

const LiveSessionCard = ({
  goalPanelOpen,
  handleSaveLiveGoal,
  handleStopClick,
  handleStopSession,
  handleTogglePauseState,
  homeMomentumStats,
  isSessionPaused,
  libraryPath,
  liveGoalForm,
  liveMetricKind,
  liveMetricLabel,
  liveProgress,
  liveProgressLabel,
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
  <section className={`live-card${isSessionPaused ? ' is-paused' : ''}`}>
    {sessionError && <p className="message-error">{sessionError}</p>}
    {sessionNotice && <p className="message-muted live-inline-feedback">{sessionNotice}</p>}

    <header className="live-card-head">
      <div className="live-card-heading">
        <span className="live-card-status">
          <span className="live-card-status-dot" aria-hidden="true" />
          {isSessionPaused ? 'Paused' : 'Live now'}
        </span>
        <h1 className="live-card-title">{liveSessionType?.name || 'Live session'}</h1>
      </div>
      <div className="live-card-head-actions">
        <Link to={libraryPath} state={{ from: 'home' }} className="live-hero-room-button live-hero-library-link">
          Enter the library
        </Link>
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
          <span>Room</span>
          {roomAlertBadgeCount > 0 && (
            <span className="live-hero-room-button-badge" aria-label={`${roomAlertBadgeCount} room alert${roomAlertBadgeCount === 1 ? '' : 's'}`}>
              {roomAlertBadgeCount}
            </span>
          )}
        </button>
      </div>
    </header>

    <div className="live-card-timer-block">
      <p className="live-card-timer" aria-live="off">{liveTimerDisplay}</p>
      <div
        className="live-card-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((liveProgress || 0) * 100)}
        aria-label={`Progress ${liveProgressLabel}`}
      >
        <span className="live-card-progress-fill" style={{ width: `${Math.round((liveProgress || 0) * 100)}%` }} />
      </div>
      <p className="live-card-progress-label">
        {Math.round((liveProgress || 0) * 100)}% {liveProgressLabel}
      </p>
    </div>

    <dl className="live-card-facts" aria-label="Session details">
      <div className="live-card-fact">
        <dt>Started</dt>
        <dd>{liveStartedAtLabel}</dd>
      </div>
      <div className="live-card-fact">
        <dt>Visibility</dt>
        <dd>{liveVisibilityLabel}</dd>
      </div>
      <div className="live-card-fact">
        <dt>Tracking</dt>
        <dd>{liveTrackingLabel}</dd>
      </div>
      <div className="live-card-fact">
        <dt>Today</dt>
        <dd>{formatCompactDuration(liveSessionInsights.todayTotalSeconds)}</dd>
      </div>
      <div className="live-card-fact">
        <dt>Streak</dt>
        <dd>{homeMomentumStats.streak} day{homeMomentumStats.streak === 1 ? '' : 's'}</dd>
      </div>
    </dl>

    {!stopPanelOpen && (
      <div className="live-card-actions">
        <button
          type="button"
          className="secondary-button live-action-button"
          onClick={handleTogglePauseState}
          disabled={savingPauseState}
        >
          {savingPauseState ? 'Saving...' : (isSessionPaused ? 'Resume' : 'Pause')}
        </button>
        <button
          type="button"
          className="live-end-button live-action-button"
          onClick={handleStopClick}
        >
          End session
        </button>
      </div>
    )}

    {stopPanelOpen && (
      <div className="home-subpanel home-stop-panel">
        <p className="message-muted" style={{ marginTop: 0 }}>
          {showStopMetricInput ? 'Add your results, then end the session.' : 'End this session? It will be saved to your history.'}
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
  libraryPath: PropTypes.string.isRequired,
  isSessionPaused: PropTypes.any,
  liveGoalForm: PropTypes.any,
  liveMetricKind: PropTypes.any,
  liveMetricLabel: PropTypes.any,
  liveProgress: PropTypes.number,
  liveProgressLabel: PropTypes.string,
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
