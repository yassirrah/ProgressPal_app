import { useState } from 'react';
import PropTypes from 'prop-types';
import { useModalDialog } from '../../hooks/useModalDialog';

const VISIBILITY_LINES = {
  PRIVATE: 'Private: only you can see this session',
  FRIENDS: 'Shared with your friends',
  PUBLIC: "Public: shown in your friends' feeds and on your profile",
};

const SessionCompleteModal = ({ summary, onSaveNote, onDismiss }) => {
  const [note, setNote] = useState(summary.note);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const handleDone = async () => {
    if (note === summary.note && summary.noteSaved) {
      onDismiss();
      return;
    }
    setSaving(true);
    setSaveFailed(false);
    const saved = await onSaveNote(note);
    if (saved) {
      onDismiss();
      return;
    }
    setSaving(false);
    setSaveFailed(true);
  };

  // Escape does what Done does, so a typed note is saved rather than thrown away.
  const dialogRef = useModalDialog(() => {
    if (!saving) void handleDone();
  });

  return (
    <div className="modal-overlay session-complete-overlay" role="presentation">
      <div
        ref={dialogRef}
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
            <span>{VISIBILITY_LINES[summary.visibility] || VISIBILITY_LINES.PRIVATE}</span>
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

        <div className="session-complete-reflection">
          <label htmlFor="session-complete-reflection">
            {summary.note ? 'Your session note' : 'Add a quick reflection (optional)'}
          </label>
          <textarea
            id="session-complete-reflection"
            data-autofocus
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Any notes for next time?"
          />
          <p className="session-complete-reflection-hint">Only you can see this. Find it later in My Sessions.</p>
          {saveFailed && (
            <p className="message-error" role="alert">We couldn&apos;t save your note. Check your connection and try again.</p>
          )}
        </div>

        <div className="session-complete-actions">
          {saveFailed && (
            <button type="button" className="secondary-button compact-button" onClick={onDismiss}>
              Close without saving
            </button>
          )}
          <button
            type="button"
            className="compact-button session-complete-done-button"
            onClick={() => { void handleDone(); }}
            disabled={saving}
          >
            {saving ? 'Saving...' : saveFailed ? 'Try again' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};

SessionCompleteModal.propTypes = {
  summary: PropTypes.shape({
    activityName: PropTypes.string,
    durationLabel: PropTypes.string,
    streakMilestoneText: PropTypes.string,
    totalTimeLabel: PropTypes.string,
    didStreakIncrease: PropTypes.bool,
    currentStreak: PropTypes.number,
    sessionsThisWeek: PropTypes.number,
    visibility: PropTypes.oneOf(['PRIVATE', 'FRIENDS', 'PUBLIC']),
    note: PropTypes.string,
    noteSaved: PropTypes.bool,
  }).isRequired,
  onSaveNote: PropTypes.func.isRequired,
  onDismiss: PropTypes.func.isRequired,
};

export default SessionCompleteModal;
