import { useEffect, useState } from 'react';
import { getLiveSession, pauseSession, resumeSession } from '../lib/api';
import { isSessionPaused, normalizeLiveSession } from '../lib/feedHelpers';
import { LIVE_SESSION_LOCAL_EVENT, LIVE_SESSION_REFRESHED_EVENT } from '../lib/liveSession';

/** Your own live session for the floating timer, kept in step with the rest of the app. */
export default function useFloatingLiveSession({ currentUser, onChanged }) {
  const [session, setSession] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!currentUser?.id) {
      setSession(null);
      setError('');
      return undefined;
    }

    let cancelled = false;
    const loadFloatingTimerSession = async () => {
      try {
        const liveSession = await getLiveSession(currentUser.id, { initiator: 'Feed:floatingLiveTimer' });
        if (cancelled) return;
        setSession(normalizeLiveSession(liveSession));
        setError('');
      } catch (err) {
        if (cancelled) return;
        setSession(null);
        setError(err.message || 'Failed to load live session timer');
      }
    };

    void loadFloatingTimerSession();

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser?.id) return undefined;

    const handleLiveSessionRefresh = (event) => {
      const detail = event?.detail || {};
      if (detail.userId && String(detail.userId) !== String(currentUser.id)) return;
      setSession(normalizeLiveSession(detail.session));
      setError('');
    };

    window.addEventListener(LIVE_SESSION_REFRESHED_EVENT, handleLiveSessionRefresh);

    return () => {
      window.removeEventListener(LIVE_SESSION_REFRESHED_EVENT, handleLiveSessionRefresh);
    };
  }, [currentUser?.id]);

  useEffect(() => {
    setError('');
    setSaving(false);
  }, [session?.id]);

  const togglePause = async () => {
    if (!currentUser?.id || !session?.id || saving) return;

    try {
      setSaving(true);
      setError('');
      const updatedSession = isSessionPaused(session)
        ? await resumeSession(currentUser.id, session.id)
        : await pauseSession(currentUser.id, session.id);

      const nextSession = normalizeLiveSession(updatedSession);
      setSession(nextSession);
      window.dispatchEvent(new CustomEvent(LIVE_SESSION_LOCAL_EVENT, {
        detail: {
          session: nextSession,
          userId: currentUser.id,
        },
      }));
      void onChanged();
    } catch (err) {
      setError(err.message || 'Failed to update live session');
    } finally {
      setSaving(false);
    }
  };

  return {
    session, saving, error, togglePause,
  };
}
