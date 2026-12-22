import { useEffect, useState } from 'react';
import { STALE_PAUSED_NOTICE_KEY } from '../lib/liveSession';

/** The error and notice lines for the current session. Both clear when the live session changes. */
export default function useSessionMessages(liveSession) {
  const [sessionError, setSessionError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');

  useEffect(() => {
    setSessionNotice('');
    setSessionError('');
  }, [liveSession?.id]);

  // Must stay after the effect above, or the notice is cleared as soon as it is set.
  useEffect(() => {
    if (!liveSession?.id || !liveSession?.paused) return;
    try {
      const pendingNoticeSessionId = window.sessionStorage.getItem(STALE_PAUSED_NOTICE_KEY);
      if (String(pendingNoticeSessionId || '') !== String(liveSession.id)) return;
      window.sessionStorage.removeItem(STALE_PAUSED_NOTICE_KEY);
      setSessionNotice('Session paused because ProgressPal stopped checking in for a while.');
    } catch {
      // Ignore storage issues and keep the session visible.
    }
  }, [liveSession]);

  return {
    sessionError, setSessionError, sessionNotice, setSessionNotice,
  };
}
