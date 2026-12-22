import { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { getWeeklyTarget, setWeeklyTarget } from '../../lib/api';

const PRESET_HOURS = [3, 5, 10, 20];

function formatHours(seconds) {
  const minutes = Math.floor(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

const WeeklyTargetCard = ({ userId, refreshKey }) => {
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(false);
  const [hoursInput, setHoursInput] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setData(await getWeeklyTarget(userId));
    } catch {
      // Keep the card quiet if the target can't load.
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const save = async (minutes) => {
    setSaving(true);
    setError('');
    try {
      setData(await setWeeklyTarget(userId, minutes));
      setEditing(false);
    } catch (err) {
      setError(err.message || 'Failed to save weekly target');
    } finally {
      setSaving(false);
    }
  };

  const submitCustom = (event) => {
    event.preventDefault();
    const hours = Number(hoursInput);
    if (!Number.isFinite(hours) || hours <= 0) {
      setError('Enter a number of hours above 0.');
      return;
    }
    save(Math.round(hours * 60));
  };

  if (!data) return null;

  const targetSeconds = data.targetMinutes ? data.targetMinutes * 60 : 0;
  const hasTarget = targetSeconds > 0;
  const percent = hasTarget ? Math.min(100, Math.round((data.weekSeconds / targetSeconds) * 100)) : 0;
  const done = hasTarget && data.weekSeconds >= targetSeconds;

  return (
    <article className="feed-side-card home-context-card home-context-card--compact weekly-target-card">
      <div className="weekly-target-head">
        <p className="feed-side-kicker">Weekly target</p>
        {hasTarget && !editing && (
          <button type="button" className="weekly-target-link" onClick={() => { setHoursInput(String(data.targetMinutes / 60)); setEditing(true); }}>
            Edit
          </button>
        )}
      </div>

      {hasTarget && !editing && (
        <>
          <p className="feed-momentum-main">
            {formatHours(data.weekSeconds)} <span className="feed-momentum-label">of {formatHours(targetSeconds)}</span>
          </p>
          <div
            className="weekly-target-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="Weekly focus target progress"
          >
            <span className={`weekly-target-fill${done ? ' is-done' : ''}`} style={{ width: `${percent}%` }} />
          </div>
          <p className="feed-side-muted">
            {done ? 'Target reached this week. Nice work!' : `${formatHours(targetSeconds - data.weekSeconds)} to go. Resets Monday.`}
          </p>
        </>
      )}

      {!hasTarget && !editing && (
        <>
          <p className="feed-side-muted">Set a weekly focus goal and watch your progress build.</p>
          <div className="weekly-target-presets">
            {PRESET_HOURS.map((hours) => (
              <button key={hours} type="button" className="weekly-target-chip" disabled={saving} onClick={() => save(hours * 60)}>
                {hours}h
              </button>
            ))}
            <button type="button" className="weekly-target-chip" onClick={() => { setHoursInput(''); setEditing(true); }}>
              Custom
            </button>
          </div>
        </>
      )}

      {editing && (
        <form className="weekly-target-form" onSubmit={submitCustom}>
          <label className="feed-side-muted" htmlFor="weekly-target-hours">Hours per week</label>
          <input
            id="weekly-target-hours"
            type="number"
            min="0.5"
            step="0.5"
            value={hoursInput}
            onChange={(event) => setHoursInput(event.target.value)}
            autoFocus
          />
          <div className="weekly-target-presets">
            <button type="submit" className="weekly-target-chip" disabled={saving}>Save</button>
            <button type="button" className="weekly-target-chip" onClick={() => { setEditing(false); setError(''); }}>Cancel</button>
            {hasTarget && (
              <button type="button" className="weekly-target-chip" disabled={saving} onClick={() => save(null)}>Remove</button>
            )}
          </div>
        </form>
      )}

      {error && <p className="message-error">{error}</p>}
    </article>
  );
};

WeeklyTargetCard.propTypes = {
  userId: PropTypes.string,
  refreshKey: PropTypes.any,
};

export default WeeklyTargetCard;
