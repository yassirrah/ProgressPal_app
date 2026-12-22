import { useEffect, useState } from 'react';
import { stopSession } from '../lib/api';
import {
  countSessionsByDay, countSessionsWithinDays, formatDurationLabel, getCurrentStreak, getLongestStreakThisMonth, withoutSession,
} from '../lib/homeHelpers';
import { buildGoalFeedback } from '../lib/liveGoal';
import { formatClock, getElapsedSeconds } from '../lib/sessionTime';

/** Ending the live session, and the summary shown afterwards. */
export default function useStopSession({
  user, liveSession, activityName, liveMetricKind, liveMetricLabel, now, mySessions, activityDays,
  note: liveQuickNote, flushNote: flushLiveNote, onStopped, setSessionError, setSessionNotice,
}) {
  const [sessionCompleteModal, setSessionCompleteModal] = useState(null);
  const [stopPanelOpen, setStopPanelOpen] = useState(false);
  const [stopMetricValue, setStopMetricValue] = useState('');

  useEffect(() => {
    setStopMetricValue('');
    setStopPanelOpen(false);
  }, [liveSession?.id]);

  const handleStopSession = async () => {
    if (!user || !liveSession) return;

    const metricKind = liveMetricKind;
    const liveSessionSnapshot = liveSession;
    const fallbackDurationSeconds = getElapsedSeconds(liveSessionSnapshot, now);
    const sessionsForSummary = mySessions.some((session) => session?.id === liveSessionSnapshot.id)
      ? mySessions
      : [...mySessions, liveSessionSnapshot];
    const sessionsThisWeek = countSessionsWithinDays(sessionsForSummary, 7);
    const dayCounts = countSessionsByDay(sessionsForSummary, activityDays);
    const currentStreak = getCurrentStreak(dayCounts);
    const streakBeforeSession = getCurrentStreak(withoutSession(dayCounts, liveSessionSnapshot));
    const didStreakIncrease = currentStreak > streakBeforeSession;
    const longestStreakThisMonth = getLongestStreakThisMonth(dayCounts);
    const streakMilestoneText = currentStreak >= 3
      ? (
        currentStreak >= longestStreakThisMonth
          ? `🔥 ${currentStreak} day streak — your longest this month`
          : `🔥 ${currentStreak} day streak — momentum is building`
      )
      : '';
    let payload = {};

    if (metricKind !== 'NONE' && stopMetricValue.trim() !== '') {
      const numericValue = Number(stopMetricValue);
      if (!Number.isFinite(numericValue)) {
        setSessionError('Metric value must be a valid number');
        return;
      }
      if (metricKind === 'INTEGER' && !Number.isInteger(numericValue)) {
        setSessionError('Metric value must be a whole number for INTEGER metrics');
        return;
      }
      payload = { metricValue: numericValue };
    }

    try {
      setSessionError('');
      setSessionNotice('');
      const noteSaved = await flushLiveNote();
      const stopped = await stopSession(user.id, liveSession.id, payload);
      const stoppedDurationSeconds = Number(stopped?.durationSeconds);
      const durationSeconds = Number.isFinite(stoppedDurationSeconds) ? stoppedDurationSeconds : fallbackDurationSeconds;
      setStopPanelOpen(false);
      setSessionNotice(buildGoalFeedback(stopped, liveMetricLabel));
      setSessionCompleteModal({
        sessionId: stopped?.id || liveSessionSnapshot.id,
        activityName,
        durationSeconds,
        durationLabel: formatDurationLabel(durationSeconds),
        totalTimeLabel: formatClock(durationSeconds),
        currentStreak,
        currentStreakLabel: `${currentStreak} day streak`,
        didStreakIncrease,
        sessionsThisWeek,
        streakMilestoneText,
        visibility: stopped?.visibility || liveSessionSnapshot.visibility,
        note: liveQuickNote,
        noteSaved,
      });
      await onStopped();
    } catch (err) {
      setSessionError(err.message || 'Failed to stop session');
    }
  };

  const handleStopClick = () => {
    if (!liveSession) return;
    setSessionError('');
    setStopPanelOpen(true);
  };

  return {
    stopPanelOpen,
    setStopPanelOpen,
    stopMetricValue,
    setStopMetricValue,
    sessionCompleteModal,
    setSessionCompleteModal,
    handleStopSession,
    handleStopClick,
  };
}
