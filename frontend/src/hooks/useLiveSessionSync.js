import { useEffect } from 'react';
import { LIVE_SESSION_LOCAL_EVENT, LIVE_SESSION_REFRESHED_EVENT } from '../lib/liveSession';

/** Keeps the page's live session in step with the rest of the app, and turns on focus mode. */
export default function useLiveSessionSync({ user, liveSession, setLiveSession }) {
  useEffect(() => {
    const handleManagedLiveSessionRefresh = (event) => {
      const detail = event?.detail || {};
      if (detail.userId && user?.id && String(detail.userId) !== String(user.id)) return;
      const nextSession = detail.session || null;
      setLiveSession((current) => {
        const changed = (
          String(current?.id || '') !== String(nextSession?.id || '')
          || !!current?.paused !== !!nextSession?.paused
          || String(current?.pausedAt || '') !== String(nextSession?.pausedAt || '')
          || String(current?.endedAt || '') !== String(nextSession?.endedAt || '')
          || Number(current?.pausedDurationSeconds ?? 0) !== Number(nextSession?.pausedDurationSeconds ?? 0)
        );
        return changed ? nextSession : current;
      });
    };

    window.addEventListener(LIVE_SESSION_REFRESHED_EVENT, handleManagedLiveSessionRefresh);
    return () => {
      window.removeEventListener(LIVE_SESSION_REFRESHED_EVENT, handleManagedLiveSessionRefresh);
    };
  }, [setLiveSession, user?.id]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(LIVE_SESSION_LOCAL_EVENT, {
      detail: {
        session: liveSession || null,
        userId: user?.id || null,
      },
    }));
  }, [liveSession, user?.id]);

  useEffect(() => {
    const shouldFocus = !!liveSession;
    document.body.classList.toggle('focus-mode-active', shouldFocus);
    return () => {
      document.body.classList.remove('focus-mode-active');
    };
  }, [liveSession]);
}
