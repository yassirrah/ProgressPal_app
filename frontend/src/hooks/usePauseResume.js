import { useState } from 'react';
import { pauseSession, resumeSession } from '../lib/api';

/** Pausing and resuming the live session. */
export default function usePauseResume({ user, liveSession, setLiveSession, setSessionError, setSessionNotice, setToast }) {
  const [savingPauseState, setSavingPauseState] = useState(false);
  const isSessionPaused = !!liveSession?.paused;

  const handleResumeFromToast = async (sessionId) => {
    if (!user) return;
    try {
      setSavingPauseState(true);
      setSessionError('');
      setSessionNotice('');
      const updated = await resumeSession(user.id, sessionId);
      setLiveSession(updated);
      setToast({
        text: 'Resumed',
        durationMs: 1800,
      });
    } catch (err) {
      setSessionError(err.message || 'Failed to resume session');
    } finally {
      setSavingPauseState(false);
    }
  };

  const handleTogglePauseState = async () => {
    if (!user || !liveSession) return;
    try {
      setSavingPauseState(true);
      setSessionError('');
      setSessionNotice('');
      const updated = isSessionPaused
        ? await resumeSession(user.id, liveSession.id)
        : await pauseSession(user.id, liveSession.id);
      setLiveSession(updated);
      if (isSessionPaused) {
        setToast({
          text: 'Resumed',
          durationMs: 1800,
        });
      } else {
        setToast({
          text: 'Paused',
          durationMs: 2600,
          actionLabel: 'Resume',
          onAction: () => handleResumeFromToast(updated.id),
        });
      }
    } catch (err) {
      setSessionError(err.message || 'Failed to update session state');
    } finally {
      setSavingPauseState(false);
    }
  };

  /** Resume without the toast, for the "goal reached" prompt. Resolves to true if it worked. */
  const resumeQuietly = async () => {
    if (!user || !liveSession) return false;
    try {
      setSavingPauseState(true);
      setSessionError('');
      setSessionNotice('');
      const updated = await resumeSession(user.id, liveSession.id);
      setLiveSession(updated);
      return true;
    } catch (err) {
      setSessionError(err.message || 'Failed to update session state');
      return false;
    } finally {
      setSavingPauseState(false);
    }
  };

  return { savingPauseState, handleTogglePauseState, resumeQuietly };
}
