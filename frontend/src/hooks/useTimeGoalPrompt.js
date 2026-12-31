import { useEffect, useRef, useState } from 'react';
import { pauseSession } from '../lib/api';

/** Pauses the session the moment its time goal is reached, and opens the "goal reached" prompt. */
export default function useTimeGoalPrompt({
  user, liveSession, setLiveSession, liveTimeGoalTargetMinutes, liveTimeGoalDoneMinutes, setSessionError, onReached,
}) {
  const [goalReachedPromptOpen, setGoalReachedPromptOpen] = useState(false);
  const previousTimeGoalDoneBySessionRef = useRef(new Map());
  const timeGoalPromptShownSessionIdsRef = useRef(new Set());
  const timeGoalPauseInFlightSessionIdRef = useRef(null);
  const onReachedRef = useRef(onReached);
  onReachedRef.current = onReached;
  const liveSessionIdRef = useRef(liveSession?.id);
  liveSessionIdRef.current = liveSession?.id;

  useEffect(() => {
    setGoalReachedPromptOpen(false);
  }, [liveSession?.id]);

  useEffect(() => {
    const sessionId = liveSession?.id;
    if (!sessionId || !user) return;
    if (liveSession.goalType !== 'TIME') return;
    if (!Number.isFinite(liveTimeGoalTargetMinutes) || liveTimeGoalTargetMinutes <= 0) return;
    if (!Number.isFinite(liveTimeGoalDoneMinutes)) return;

    const previousDone = previousTimeGoalDoneBySessionRef.current.has(sessionId)
      ? previousTimeGoalDoneBySessionRef.current.get(sessionId)
      : liveTimeGoalDoneMinutes;
    const crossedThreshold = previousDone < liveTimeGoalTargetMinutes
      && liveTimeGoalDoneMinutes >= liveTimeGoalTargetMinutes;
    previousTimeGoalDoneBySessionRef.current.set(sessionId, liveTimeGoalDoneMinutes);

    if (!crossedThreshold) return;
    if (liveSession.paused || liveSession.endedAt) return;
    if (timeGoalPromptShownSessionIdsRef.current.has(sessionId)) return;
    if (timeGoalPauseInFlightSessionIdRef.current === sessionId) return;

    timeGoalPauseInFlightSessionIdRef.current = sessionId;

    const pauseForGoalReached = async () => {
      try {
        setSessionError('');
        const pausedSession = await pauseSession(user.id, sessionId);
        // This effect re-runs on every tick, so only a change of session may drop the answer.
        if (liveSessionIdRef.current !== sessionId) return;
        setLiveSession((current) => (current?.id === pausedSession.id ? pausedSession : current));
        timeGoalPromptShownSessionIdsRef.current.add(sessionId);
        onReachedRef.current();
        setGoalReachedPromptOpen(true);
      } catch (err) {
        if (liveSessionIdRef.current !== sessionId) return;
        setSessionError(err.message || 'Failed to update session state');
      } finally {
        if (timeGoalPauseInFlightSessionIdRef.current === sessionId) {
          timeGoalPauseInFlightSessionIdRef.current = null;
        }
      }
    };

    pauseForGoalReached();
  }, [
    liveSession?.endedAt,
    liveSession?.goalType,
    liveSession?.id,
    liveSession?.paused,
    liveTimeGoalDoneMinutes,
    liveTimeGoalTargetMinutes,
    setLiveSession,
    setSessionError,
    user,
  ]);

  return { goalReachedPromptOpen, setGoalReachedPromptOpen };
}
