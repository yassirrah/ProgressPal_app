import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';

const STORAGE_KEY = 'progresspal.focusRhythm';
const FOCUS_OPTIONS = [25, 50];
const BREAK_OPTIONS = [5, 10];

function loadSettings() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      enabled: !!raw.enabled,
      focusMin: FOCUS_OPTIONS.includes(raw.focusMin) ? raw.focusMin : 25,
      breakMin: BREAK_OPTIONS.includes(raw.breakMin) ? raw.breakMin : 5,
    };
  } catch {
    return { enabled: false, focusMin: 25, breakMin: 5 };
  }
}

const pad = (n) => String(n).padStart(2, '0');
const mmss = (seconds) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;

async function showSystemNotification(body) {
  const options = { body, icon: '/favicon.svg' };
  try {
    new Notification('ProgressPal', options);
  } catch {
    // Android browsers only allow notifications through a service worker.
    const registration = await navigator.serviceWorker?.getRegistration();
    await registration?.showNotification('ProgressPal', options).catch(() => {});
  }
}

/**
 * Optional Pomodoro-style rhythm: nudges the user to take a break after each focus block.
 * It never pauses the session itself, so tracked time stays under the user's control.
 */
const FocusRhythmCard = ({ sessionId, elapsedSeconds, isPaused, onNudge }) => {
  const [settings, setSettings] = useState(loadSettings);
  const completedRef = useRef(0);
  const sessionRef = useRef(sessionId);

  const focusSeconds = settings.focusMin * 60;
  const completedBlocks = Math.floor(elapsedSeconds / focusSeconds);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage issues.
    }
  }, [settings]);

  useEffect(() => {
    // Reset the baseline when the session or the block length changes, so we don't nudge for past blocks.
    sessionRef.current = sessionId;
    completedRef.current = Math.floor(elapsedSeconds / focusSeconds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, focusSeconds, settings.enabled]);

  useEffect(() => {
    if (!settings.enabled || isPaused) return;
    if (completedBlocks > completedRef.current) {
      completedRef.current = completedBlocks;
      const text = `${settings.focusMin} minutes of focus done. Take a ${settings.breakMin} minute break!`;
      onNudge(text);
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
        void showSystemNotification(text);
      }
    }
  }, [completedBlocks, settings, isPaused, onNudge]);

  const toggle = async () => {
    const next = !settings.enabled;
    setSettings((prev) => ({ ...prev, enabled: next }));
    if (next && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Browser notifications are optional.
      }
    }
  };

  const remaining = focusSeconds - (elapsedSeconds % focusSeconds);

  return (
    <section className="home-card focus-rhythm-card">
      <div className="focus-rhythm-head">
        <span className="session-tools-section-label">Focus rhythm</span>
        <label className="focus-rhythm-switch">
          <input type="checkbox" checked={settings.enabled} onChange={toggle} />
          <span>{settings.enabled ? 'On' : 'Off'}</span>
        </label>
      </div>
      {settings.enabled ? (
        <>
          <p className="focus-rhythm-timer" aria-live="off">
            {isPaused ? 'Paused' : `Break in ${mmss(remaining)}`}
          </p>
          <p className="feed-side-muted">Block {completedBlocks + 1} · {settings.focusMin} min focus, {settings.breakMin} min break</p>
          <div className="challenge-chips" role="group" aria-label="Focus rhythm length">
            {FOCUS_OPTIONS.map((m) => (
              <button
                key={`f${m}`}
                type="button"
                className={`challenge-chip${settings.focusMin === m ? ' is-active' : ''}`}
                aria-pressed={settings.focusMin === m}
                onClick={() => setSettings((prev) => ({ ...prev, focusMin: m }))}
              >
                {m} min focus
              </button>
            ))}
            {BREAK_OPTIONS.map((m) => (
              <button
                key={`b${m}`}
                type="button"
                className={`challenge-chip${settings.breakMin === m ? ' is-active' : ''}`}
                aria-pressed={settings.breakMin === m}
                onClick={() => setSettings((prev) => ({ ...prev, breakMin: m }))}
              >
                {m} min break
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="feed-side-muted">Get a nudge to rest after every focus block.</p>
      )}
    </section>
  );
};

FocusRhythmCard.propTypes = {
  sessionId: PropTypes.string,
  elapsedSeconds: PropTypes.number.isRequired,
  isPaused: PropTypes.bool,
  onNudge: PropTypes.func.isRequired,
};

export default FocusRhythmCard;
