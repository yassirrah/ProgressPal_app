import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createSession,
  decideSessionJoinRequest,
  getActivityTypes,
  getIncomingSessionJoinRequests,
  getLiveSession,
  markAllNotificationsRead,
  getMySessions,
  getSessionRoomMessages,
  getSessionRoomState,
  getStoredUser,
  pauseSession,
  postSessionRoomMessage,
  resumeSession,
  stopSession,
  updateSessionGoal,
  updateSessionProgress,
} from '../lib/api';
import AppToast from './AppToast';
import HomeContextRail from './home/HomeContextRail';
import LiveSessionCard from './home/LiveSessionCard';
import RoomPanel from './home/RoomPanel';
import SessionToolsCard from './home/SessionToolsCard';
import StartSessionCard from './home/StartSessionCard';
import GoalReachedModal from './home/GoalReachedModal';
import SessionCompleteModal from './home/SessionCompleteModal';
import { LIVE_SESSION_LOCAL_EVENT, LIVE_SESSION_REFRESHED_EVENT, STALE_PAUSED_NOTICE_KEY } from '../lib/liveSession';
import { countSessionsWithinDays, formatDurationLabel, formatNumber, formatTimeHmsFromMinutes, getCurrentStreak, getLongestStreakThisMonth, normalizeRoomMessages, parseTimeTargetToMinutes } from '../lib/homeHelpers';

const Home = () => {
  const user = useMemo(() => getStoredUser(), []);
  const [activityTypes, setActivityTypes] = useState([]);
  const [mySessions, setMySessions] = useState([]);
  const [liveSession, setLiveSession] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(false);

  const [dashboardError, setDashboardError] = useState('');
  const [sessionError, setSessionError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');
  const [toast, setToast] = useState(null);
  const [goalReachedPromptOpen, setGoalReachedPromptOpen] = useState(false);
  const [sessionCompleteModal, setSessionCompleteModal] = useState(null);
  const [sessionCompleteReflection, setSessionCompleteReflection] = useState('');

  const [stopPanelOpen, setStopPanelOpen] = useState(false);
  const [goalPanelOpen, setGoalPanelOpen] = useState(false);
  const [sessionToolsOpen, setSessionToolsOpen] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [savingProgress, setSavingProgress] = useState(false);
  const [savingPauseState, setSavingPauseState] = useState(false);

  const [stopMetricValue, setStopMetricValue] = useState('');
  const [metricProgressDraft, setMetricProgressDraft] = useState('');
  const [liveQuickNote, setLiveQuickNote] = useState('');
  const [liveGoalForm, setLiveGoalForm] = useState({
    goalType: 'NONE',
    goalTarget: '',
    goalNote: '',
  });
  const [quickNoteSaveState, setQuickNoteSaveState] = useState('idle');

  const [sessionForm, setSessionForm] = useState({
    activityTypeId: '',
    title: '',
    description: '',
    visibility: 'PRIVATE',
    notifyFriends: false,
    goalType: 'NONE',
    goalTarget: '',
    goalNote: '',
  });
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [goalEnabled, setGoalEnabled] = useState(false);
  const [roomPanelOpen, setRoomPanelOpen] = useState(false);
  const [roomPanelLoading, setRoomPanelLoading] = useState(false);
  const [roomPanelError, setRoomPanelError] = useState('');
  const [roomPanelTab, setRoomPanelTab] = useState('requests');
  const [incomingJoinRequests, setIncomingJoinRequests] = useState([]);
  const [roomState, setRoomState] = useState(null);
  const [roomMessages, setRoomMessages] = useState([]);
  const [roomMessageDraft, setRoomMessageDraft] = useState('');
  const [sendingRoomMessage, setSendingRoomMessage] = useState(false);
  const [decidingJoinRequestId, setDecidingJoinRequestId] = useState('');
  const roomPanelChatListRef = useRef(null);
  const roomPanelMessageInputRef = useRef(null);
  const sessionCompleteReflectionRef = useRef(null);
  const previousTimeGoalDoneBySessionRef = useRef(new Map());
  const timeGoalPromptShownSessionIdsRef = useRef(new Set());
  const timeGoalPauseInFlightSessionIdRef = useRef(null);

  const consumeStalePausedNotice = useCallback((session) => {
    if (!session?.id || !session?.paused) return;
    try {
      const pendingNoticeSessionId = window.sessionStorage.getItem(STALE_PAUSED_NOTICE_KEY);
      if (String(pendingNoticeSessionId || '') !== String(session.id)) return;
      window.sessionStorage.removeItem(STALE_PAUSED_NOTICE_KEY);
      setSessionNotice('Session paused because ProgressPal stopped checking in for a while.');
    } catch {
      // Ignore storage issues and keep the session visible.
    }
  }, []);

  const loadData = async () => {
    setLoading(true);
    setDashboardError('');

    try {
      const [types, live, mySessionsResponse] = await Promise.all([
        user ? getActivityTypes(user.id, 'ALL', { initiator: 'Home:initialLoad' }) : Promise.resolve([]),
        user ? getLiveSession(user.id, { initiator: 'Home:initialLoad' }) : Promise.resolve(null),
        user ? getMySessions(user.id, { page: 0, size: 200, status: 'ALL' }, { initiator: 'Home:initialLoad' }).catch(() => ({ content: [] })) : Promise.resolve({ content: [] }),
      ]);

      setActivityTypes(types);
      setLiveSession(live);
      setMySessions(Array.isArray(mySessionsResponse?.content) ? mySessionsResponse.content : []);
      if (types.length > 0 && !sessionForm.activityTypeId) {
        setSessionForm((prev) => ({ ...prev, activityTypeId: types[0].id }));
      }
    } catch (err) {
      setDashboardError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  }, [consumeStalePausedNotice, user?.id]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(LIVE_SESSION_LOCAL_EVENT, {
      detail: {
        session: liveSession || null,
        userId: user?.id || null,
      },
    }));
  }, [liveSession, user?.id]);

  useEffect(() => {
    if (!liveSession?.startedAt) return;
    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [liveSession?.startedAt]);

  useEffect(() => {
    setStopMetricValue('');
    setStopPanelOpen(false);
    setGoalPanelOpen(false);
    setSessionToolsOpen(false);
    setGoalReachedPromptOpen(false);
    setRoomPanelOpen(false);
    setRoomPanelLoading(false);
    setRoomPanelError('');
    setRoomPanelTab('requests');
    setIncomingJoinRequests([]);
    setRoomState(null);
    setRoomMessages([]);
    setRoomMessageDraft('');
    setSendingRoomMessage(false);
    setDecidingJoinRequestId('');
    setMetricProgressDraft('');
    setSessionNotice('');
    setSessionError('');
  }, [liveSession?.id]);

  useEffect(() => {
    consumeStalePausedNotice(liveSession);
  }, [consumeStalePausedNotice, liveSession]);

  useEffect(() => {
    if (!liveSession) {
      setLiveGoalForm({
        goalType: 'NONE',
        goalTarget: '',
        goalNote: '',
      });
      setLiveQuickNote('');
      setQuickNoteSaveState('idle');
      return;
    }
    const backendGoalTarget = liveSession.goalTarget == null ? null : Number(liveSession.goalTarget);
    const displayTarget = backendGoalTarget == null
      ? ''
      : (liveSession.goalType === 'TIME'
        ? formatTimeHmsFromMinutes(backendGoalTarget)
        : formatNumber(backendGoalTarget));
    setLiveGoalForm({
      goalType: liveSession.goalType || 'NONE',
      goalTarget: displayTarget,
      goalNote: liveSession.goalNote || '',
    });
    setMetricProgressDraft(
      liveSession.metricCurrentValue == null ? '' : String(liveSession.metricCurrentValue),
    );
    const noteStorageKey = `progresspal-live-note-${liveSession.id}`;
    let persistedQuickNote = '';
    try {
      persistedQuickNote = window.localStorage.getItem(noteStorageKey) || '';
    } catch {
      persistedQuickNote = '';
    }
    const nextQuickNote = persistedQuickNote || liveSession.description || '';
    setLiveQuickNote(nextQuickNote);
    setQuickNoteSaveState(nextQuickNote ? 'saved' : 'idle');
  }, [liveSession]);

  useEffect(() => {
    if (!liveSession?.id) return undefined;
    setQuickNoteSaveState('saving');
    const timeoutId = window.setTimeout(() => {
      try {
        window.localStorage.setItem(`progresspal-live-note-${liveSession.id}`, liveQuickNote);
      } catch {
        // Ignore local storage write errors and keep the UI responsive.
      }
      setQuickNoteSaveState('saved');
    }, 420);
    return () => window.clearTimeout(timeoutId);
  }, [liveQuickNote, liveSession?.id]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeoutId = window.setTimeout(() => setToast(null), toast.durationMs || 2200);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  useEffect(() => {
    const shouldFocus = !!liveSession;
    document.body.classList.toggle('focus-mode-active', shouldFocus);
    return () => {
      document.body.classList.remove('focus-mode-active');
    };
  }, [liveSession]);

  const selectedStartActivityType = useMemo(
    () => activityTypes.find((type) => type.id === sessionForm.activityTypeId) || null,
    [activityTypes, sessionForm.activityTypeId],
  );

  useEffect(() => {
    const supportsMetricGoal = selectedStartActivityType
      && selectedStartActivityType.metricKind
      && selectedStartActivityType.metricKind !== 'NONE';
    if (!supportsMetricGoal && sessionForm.goalType === 'METRIC') {
      setSessionForm((prev) => ({ ...prev, goalType: goalEnabled ? 'TIME' : 'NONE', goalTarget: '' }));
    }
  }, [selectedStartActivityType, sessionForm.goalType, goalEnabled]);

  useEffect(() => {
    if (sessionForm.visibility !== 'PRIVATE' || !sessionForm.notifyFriends) return;
    setSessionForm((prev) => ({ ...prev, notifyFriends: false }));
  }, [sessionForm.visibility, sessionForm.notifyFriends]);


  const liveSessionType = liveSession
    ? activityTypes.find((type) => type.id === liveSession.activityTypeId)
    : null;
  const liveMetricKind = liveSessionType?.metricKind || 'NONE';
  const liveMetricLabel = liveSessionType?.metricLabel || 'metric';
  const showStopMetricInput = !!liveSession && liveMetricKind !== 'NONE';
  const isSessionPaused = !!liveSession?.paused;
  const getElapsedDurationSeconds = useCallback((session) => {
    if (!session?.startedAt) return 0;
    const startedMs = new Date(session.startedAt).getTime();
    const endMs = session.endedAt ? new Date(session.endedAt).getTime() : now;
    const rawSeconds = Math.max(0, Math.floor((endMs - startedMs) / 1000));
    const persistedPaused = Number(session.pausedDurationSeconds ?? 0);
    let pausedSeconds = Number.isFinite(persistedPaused) ? persistedPaused : 0;
    if (session.pausedAt) {
      const pausedStartMs = new Date(session.pausedAt).getTime();
      pausedSeconds += Math.max(0, Math.floor((endMs - pausedStartMs) / 1000));
    }
    return Math.max(0, rawSeconds - pausedSeconds);
  }, [now]);
  const hasLiveGoal = !!liveSession && liveSession.goalType && liveSession.goalType !== 'NONE';
  const liveGoalTargetNumeric = liveSession?.goalTarget == null ? null : Number(liveSession.goalTarget);
  const liveGoalDoneNumeric = (() => {
    if (!liveSession || !hasLiveGoal) return null;
    if (liveSession.goalType === 'TIME') {
      const elapsedMinutes = getElapsedDurationSeconds(liveSession) / 60;
      return elapsedMinutes;
    }
    const draftDone = Number(metricProgressDraft);
    const metricDone = Number.isFinite(draftDone)
      ? draftDone
      : (liveSession.goalDone ?? liveSession.metricCurrentValue ?? liveSession.metricValue);
    if (metricDone == null) return 0;
    const asNumber = Number(metricDone);
    return Number.isFinite(asNumber) ? asNumber : 0;
  })();
  const liveTimeGoalTargetMinutes = (
    liveSession?.goalType === 'TIME' && Number.isFinite(liveGoalTargetNumeric)
  )
    ? liveGoalTargetNumeric
    : null;
  const liveTimeGoalDoneMinutes = (
    liveSession?.goalType === 'TIME' && Number.isFinite(liveGoalDoneNumeric)
  )
    ? liveGoalDoneNumeric
    : null;
  const liveGoalProgressPct = (
    hasLiveGoal
    && liveGoalTargetNumeric
    && liveGoalTargetNumeric > 0
    && liveGoalDoneNumeric != null
  )
    ? Math.min(100, Math.max(0, (
      liveSession?.goalType === 'TIME'
        ? (getElapsedDurationSeconds(liveSession) / (liveGoalTargetNumeric * 60)) * 100
        : (liveGoalDoneNumeric / liveGoalTargetNumeric) * 100
    )))
    : null;
  const liveCardAccentClass = (() => {
    const value = (liveSessionType?.name || '').toLowerCase();
    if (value.includes('read') || value.includes('study') || value.includes('learn')) return 'live-card-reading';
    if (value.includes('code') || value.includes('dev') || value.includes('program')) return 'live-card-coding';
    if (value.includes('chess')) return 'live-card-chess';
    if (value.includes('gym') || value.includes('workout') || value.includes('fitness')) return 'live-card-gym';
    return 'live-card-default';
  })();
  const liveGoalRemainingNumeric = (
    hasLiveGoal
    && liveGoalTargetNumeric
    && liveGoalTargetNumeric > 0
    && liveGoalDoneNumeric != null
  )
    ? Math.max(0, liveGoalTargetNumeric - liveGoalDoneNumeric)
    : null;
  const liveGoalRemainingLabel = liveGoalRemainingNumeric == null
    ? '-'
    : formatGoalValue(liveGoalRemainingNumeric, liveSession?.goalType, liveMetricLabel);
  const liveGoalTargetLabel = liveGoalTargetNumeric == null
    ? '-'
    : formatGoalValue(liveGoalTargetNumeric, liveSession?.goalType, liveMetricLabel);
  const liveGoalPercentLabel = liveGoalProgressPct == null
    ? '-'
    : `${Number(liveGoalProgressPct.toFixed(1))}%`;
  const liveGoalDeltaNumeric = (
    hasLiveGoal
    && liveGoalTargetNumeric
    && liveGoalTargetNumeric > 0
    && liveGoalDoneNumeric != null
  )
    ? (liveGoalDoneNumeric - liveGoalTargetNumeric)
    : null;
  const liveGoalDeltaMagnitudeLabel = liveGoalDeltaNumeric == null
    ? '-'
    : formatGoalValue(Math.abs(liveGoalDeltaNumeric), liveSession?.goalType, liveMetricLabel);
  const liveGoalExceeded = liveGoalDeltaNumeric != null && liveGoalDeltaNumeric > 0.0001;
  const liveGoalReached = liveGoalDeltaNumeric != null
    && liveGoalDeltaNumeric <= 0.0001
    && liveGoalDeltaNumeric >= -0.0001;
  const liveGoalStatusSecondaryLabel = liveGoalExceeded
    ? 'Exceeded'
    : (liveGoalReached ? 'Status' : 'Remaining');
  const liveGoalStatusSecondaryValue = liveGoalExceeded
    ? liveGoalDeltaMagnitudeLabel
    : (liveGoalReached ? 'Reached' : liveGoalRemainingLabel);

  const formatDuration = (totalSeconds) => {
    const safeSeconds = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const seconds = safeSeconds % 60;
    return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
  };

  const formatLiveDuration = (session) => {
    return formatDuration(getElapsedDurationSeconds(session));
  };

  const liveElapsedSeconds = liveSession ? getElapsedDurationSeconds(liveSession) : 0;
  const liveTimerDisplay = liveSession ? formatLiveDuration(liveSession) : formatDuration(0);
  const liveRingTargetMinutes = Number.isFinite(liveTimeGoalTargetMinutes) && liveTimeGoalTargetMinutes > 0
    ? liveTimeGoalTargetMinutes
    : 25;
  const liveRingProgress = Math.min(1, Math.max(0, liveElapsedSeconds / (liveRingTargetMinutes * 60)));
  const liveRingRadius = 74;
  const liveRingCircumference = 2 * Math.PI * liveRingRadius;
  const liveRingDashOffset = liveRingCircumference * (1 - liveRingProgress);
  const livePhaseStates = Array.from({ length: 5 }, (_, index) => {
    const elapsedMinutes = liveElapsedSeconds / 60;
    const phaseStart = index * 5;
    const phaseEnd = (index + 1) * 5;
    if (elapsedMinutes >= phaseEnd) return 'done';
    if (elapsedMinutes >= phaseStart) return 'current';
    return 'upcoming';
  });
  const liveSessionInsights = useMemo(() => {
    const dedupedSessions = Array.from(
      new Map(
        [...mySessions, ...(liveSession ? [liveSession] : [])]
          .filter((session) => session?.id)
          .map((session) => [session.id, session]),
      ).values(),
    );
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const dailyTotals = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (6 - index));
      const dayStart = day.getTime();
      const dayEnd = dayStart + (24 * 60 * 60 * 1000);
      const totalSeconds = dedupedSessions.reduce((sum, session) => {
        if (!session?.startedAt) return sum;
        const startedMs = new Date(session.startedAt).getTime();
        if (Number.isNaN(startedMs) || startedMs < dayStart || startedMs >= dayEnd) return sum;
        return sum + getElapsedDurationSeconds(session);
      }, 0);
      return {
        key: `live-day-${index}`,
        totalSeconds,
        isToday: index === 6,
      };
    });
    const peakSeconds = dailyTotals.reduce((max, bucket) => Math.max(max, bucket.totalSeconds), 0);
    return {
      todayTotalSeconds: dailyTotals[6]?.totalSeconds || 0,
      bars: dailyTotals.map((bucket) => ({
        ...bucket,
        height: bucket.totalSeconds > 0
          ? Math.max(0.22, bucket.totalSeconds / (peakSeconds || bucket.totalSeconds || 1))
          : 0.12,
      })),
    };
  }, [getElapsedDurationSeconds, liveSession, mySessions, now]);

  function formatGoalValue(value, goalType, metricLabel) {
    if (value == null || value === '') return '-';
    const numberValue = Number(value);
    if (!Number.isFinite(numberValue)) return String(value);
    if (goalType === 'TIME') return formatTimeHmsFromMinutes(numberValue);
    if (goalType === 'METRIC') return `${formatNumber(numberValue)} ${metricLabel || 'units'}`;
    return String(numberValue);
  }

  const buildGoalPayload = ({
    goalType, goalTarget, goalNote,
  }) => {
    const normalizedGoalType = goalType || 'NONE';
    const hasTarget = goalTarget !== null && goalTarget !== undefined && String(goalTarget).trim() !== '';
    let normalizedTarget = null;

    if (normalizedGoalType !== 'NONE' && hasTarget) {
      if (normalizedGoalType === 'TIME') {
        const parsedMinutes = parseTimeTargetToMinutes(goalTarget);
        if (parsedMinutes == null) {
          throw new Error('Time target must use H:M:S or units like 5h20m1s, 20m5s, 5m');
        }
        normalizedTarget = parsedMinutes;
      } else {
        const numericTarget = Number(goalTarget);
        normalizedTarget = numericTarget;
      }
    }

    return {
      goalType: normalizedGoalType,
      goalTarget: normalizedTarget,
      goalNote: (goalNote || '').trim() || null,
    };
  };

  const buildGoalFeedback = (stoppedSession, fallbackMetricLabel) => {
    const goalType = stoppedSession?.goalType || 'NONE';
    if (goalType === 'NONE') {
      return 'Session ended.';
    }
    const target = formatGoalValue(stoppedSession.goalTarget, goalType, fallbackMetricLabel);
    const done = formatGoalValue(stoppedSession.goalDone, goalType, fallbackMetricLabel);
    if (stoppedSession.goalAchieved === true) {
      return `Goal achieved (${done} / ${target}).`;
    }
    if (stoppedSession.goalAchieved === false) {
      return `Goal not reached (${done} / ${target}).`;
    }
    return `Session ended. Goal progress: ${done} / ${target}.`;
  };

  const handleStartSession = async (e) => {
    e.preventDefault();
    if (!user) return;

    try {
      setSessionError('');
      setSessionNotice('');
      const payload = {
        activityTypeId: sessionForm.activityTypeId,
        title: sessionForm.title,
        description: sessionForm.description,
        visibility: sessionForm.visibility,
        notifyFriends: sessionForm.visibility === 'PRIVATE' ? false : !!sessionForm.notifyFriends,
        ...buildGoalPayload(
          goalEnabled
            ? {
              goalType: sessionForm.goalType,
              goalTarget: sessionForm.goalTarget,
              goalNote: sessionForm.goalNote,
            }
            : {
              goalType: 'NONE',
              goalTarget: null,
              goalNote: '',
            },
        ),
      };
      await createSession(user.id, payload);
      setSessionForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        notifyFriends: false,
        goalType: 'NONE',
        goalTarget: '',
        goalNote: '',
      }));
      setMoreOptionsOpen(false);
      setNotesOpen(false);
      setGoalEnabled(false);
      await loadData();
    } catch (err) {
      setSessionError(err.message || 'Failed to start session');
    }
  };

  const handleSaveLiveGoal = async () => {
    if (!user || !liveSession) return;
    try {
      setSavingGoal(true);
      setSessionError('');
      setSessionNotice('');
      const updated = await updateSessionGoal(
        user.id,
        liveSession.id,
        buildGoalPayload(liveGoalForm),
      );
      setLiveSession(updated);
      setGoalPanelOpen(false);
      setToast({
        text: 'Goal updated',
        durationMs: 1600,
      });
    } catch (err) {
      setSessionError(err.message || 'Failed to update goal');
    } finally {
      setSavingGoal(false);
    }
  };

  const parseMetricProgressValue = (rawValue) => {
    const value = Number(rawValue);
    if (!Number.isFinite(value)) return null;
    if (value < 0) return null;
    if (liveMetricKind === 'INTEGER' && !Number.isInteger(value)) return null;
    return value;
  };

  const persistMetricProgress = async (rawValue, options = {}) => {
    if (!user || !liveSession) return;
    const { previousValue = null, withUndo = false } = options;
    const parsed = parseMetricProgressValue(rawValue);
    if (parsed == null) {
      setSessionError(liveMetricKind === 'INTEGER'
        ? `${liveMetricLabel} progress must be a non-negative whole number`
        : `${liveMetricLabel} progress must be a non-negative number`);
      return;
    }

    try {
      setSavingProgress(true);
      setSessionError('');
      setSessionNotice('');
      const updated = await updateSessionProgress(user.id, liveSession.id, { metricCurrentValue: parsed });
      setLiveSession(updated);
      setMetricProgressDraft(String(parsed));
      setToast({
        text: `${liveMetricLabel} progress updated.`,
        durationMs: 2200,
        actionLabel: withUndo ? 'Undo' : null,
        onAction: withUndo && previousValue !== null
          ? () => {
            setMetricProgressDraft(String(previousValue));
            persistMetricProgress(previousValue, { withUndo: false });
          }
          : null,
      });
    } catch (err) {
      setSessionError(err.message || 'Failed to update metric progress');
    } finally {
      setSavingProgress(false);
    }
  };

  const handleAdjustMetricProgress = async (delta) => {
    const current = Number(metricProgressDraft || 0);
    const safeCurrent = Number.isFinite(current) ? current : 0;
    const next = Math.max(0, safeCurrent + delta);
    if (next === safeCurrent) return;
    setMetricProgressDraft(String(next));
    await persistMetricProgress(next, { previousValue: safeCurrent, withUndo: true });
  };

  const handleStopSession = async () => {
    if (!user || !liveSession) return;

    const metricKind = liveMetricKind;
    const liveSessionSnapshot = liveSession;
    const fallbackDurationSeconds = getElapsedDurationSeconds(liveSessionSnapshot);
    const activityName = liveSessionType?.name || 'Session';
    const sessionsForSummary = mySessions.some((session) => session?.id === liveSessionSnapshot.id)
      ? mySessions
      : [...mySessions, liveSessionSnapshot];
    const sessionsBeforeStop = mySessions.filter((session) => session?.id !== liveSessionSnapshot.id);
    const sessionsThisWeek = countSessionsWithinDays(sessionsForSummary, 7);
    const currentStreak = getCurrentStreak(sessionsForSummary);
    const streakBeforeSession = getCurrentStreak(sessionsBeforeStop);
    const didStreakIncrease = currentStreak > streakBeforeSession;
    const longestStreakThisMonth = getLongestStreakThisMonth(sessionsForSummary);
    const streakMilestoneText = currentStreak >= 3
      ? (
        currentStreak >= longestStreakThisMonth
          ? `🔥 ${currentStreak} day streak — your longest this month`
          : `🔥 ${currentStreak} day streak — momentum is building`
      )
      : '';
    const hadSessionNote = Boolean((liveQuickNote || liveSessionSnapshot.description || '').trim());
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
      const stopped = await stopSession(user.id, liveSession.id, payload);
      const stoppedDurationSeconds = Number(stopped?.durationSeconds);
      const durationSeconds = Number.isFinite(stoppedDurationSeconds) ? stoppedDurationSeconds : fallbackDurationSeconds;
      setStopPanelOpen(false);
      setSessionNotice(buildGoalFeedback(stopped, liveMetricLabel));
      setSessionCompleteReflection('');
      setSessionCompleteModal({
        sessionId: stopped?.id || liveSessionSnapshot.id,
        activityName,
        durationSeconds,
        durationLabel: formatDurationLabel(durationSeconds),
        totalTimeLabel: formatDuration(durationSeconds),
        currentStreak,
        currentStreakLabel: `${currentStreak} day streak`,
        didStreakIncrease,
        sessionsThisWeek,
        streakMilestoneText,
        showReflectionInput: !hadSessionNote,
      });
      await loadData();
    } catch (err) {
      setSessionError(err.message || 'Failed to stop session');
    }
  };

  const handleStopClick = () => {
    if (!liveSession) return;
    setSessionError('');
    setStopPanelOpen(true);
  };

  const handleDismissSessionCompleteModal = () => {
    setSessionCompleteModal(null);
    setSessionCompleteReflection('');
  };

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

  const handleResumeFromGoalReachedPrompt = async () => {
    if (!user || !liveSession) return;
    try {
      setSavingPauseState(true);
      setSessionError('');
      setSessionNotice('');
      const updated = await resumeSession(user.id, liveSession.id);
      setLiveSession(updated);
      setGoalReachedPromptOpen(false);
    } catch (err) {
      setSessionError(err.message || 'Failed to update session state');
    } finally {
      setSavingPauseState(false);
    }
  };

  const handleStopFromGoalReachedPrompt = () => {
    if (!liveSession) return;
    setSessionError('');
    setGoalReachedPromptOpen(false);
    setStopPanelOpen(true);
  };

  const loadPendingJoinRequestCount = useCallback(async (options = {}) => {
    const { silent = false } = options;
    if (!user?.id || !liveSession?.id) return;

    try {
      const incoming = await getIncomingSessionJoinRequests(user.id, liveSession.id, {
        initiator: 'Home:joinRequestPoll',
      });
      setIncomingJoinRequests(Array.isArray(incoming) ? incoming : []);
    } catch (err) {
      if (!silent || roomPanelOpen) {
        setRoomPanelError(err.message || 'Failed to load incoming join requests');
      }
    }
  }, [liveSession?.id, roomPanelOpen, user?.id]);

  const loadRoomBadgeState = useCallback(async (options = {}) => {
    const { silent = false } = options;
    if (!user?.id || !liveSession?.id) return;

    await loadPendingJoinRequestCount({ silent });
  }, [liveSession?.id, loadPendingJoinRequestCount, user?.id]);

  const loadRoomPanelData = useCallback(async (options = {}) => {
    const { silent = false } = options;
    if (!user?.id || !liveSession?.id) return;

    if (!silent) {
      setRoomPanelLoading(true);
    }

    try {
      setRoomPanelError('');
      const [incoming, room, messagesPage] = await Promise.all([
        getIncomingSessionJoinRequests(user.id, liveSession.id, { initiator: 'Home:roomPanelPoll' }),
        getSessionRoomState(user.id, liveSession.id, { initiator: 'Home:roomPanelPoll' }),
        getSessionRoomMessages(user.id, liveSession.id, 0, 50, { initiator: 'Home:roomPanelPoll' }),
      ]);
      setIncomingJoinRequests(Array.isArray(incoming) ? incoming : []);
      setRoomState(room || null);
      setRoomMessages(normalizeRoomMessages(messagesPage));
    } catch (err) {
      if (!silent || roomPanelOpen) {
        setRoomPanelError(err.message || 'Failed to load room panel');
      }
    } finally {
      if (!silent) {
        setRoomPanelLoading(false);
      }
    }
  }, [liveSession?.id, roomPanelOpen, user?.id]);

  const handleJoinRequestDecision = async (requestId, decision) => {
    if (!user?.id || !liveSession?.id || !requestId) return;
    try {
      setDecidingJoinRequestId(requestId);
      setRoomPanelError('');
      await decideSessionJoinRequest(user.id, liveSession.id, requestId, decision);
      await loadRoomPanelData({ silent: true });
    } catch (err) {
      setRoomPanelError(err.message || 'Failed to update join request');
    } finally {
      setDecidingJoinRequestId('');
    }
  };

  const handleSendRoomPanelMessage = async (event) => {
    event.preventDefault();
    if (!user?.id || !liveSession?.id) return;

    const content = roomMessageDraft.trim();
    if (!content) return;

    try {
      setSendingRoomMessage(true);
      setRoomPanelError('');
      const created = await postSessionRoomMessage(user.id, liveSession.id, content);
      setRoomMessages((prev) => normalizeRoomMessages([...prev, created]));
      setRoomMessageDraft('');
    } catch (err) {
      setRoomPanelError(err.message || 'Failed to send room message');
    } finally {
      setSendingRoomMessage(false);
      window.requestAnimationFrame(() => {
        roomPanelMessageInputRef.current?.focus();
      });
    }
  };

  const notesPreview = (() => {
    const value = (sessionForm.description || '').trim();
    if (!value) return '';
    if (value.length <= 90) return value;
    return `${value.slice(0, 90)}...`;
  })();

  const homeMomentumStats = useMemo(() => {
    const dayMs = 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const sevenDaysAgo = nowMs - (7 * dayMs);
    const fourteenDaysAgo = nowMs - (14 * dayMs);
    const allActiveDayKeys = new Set();
    const recentActiveDayKeys = new Set();

    let sessionsLast7 = 0;
    let sessionsPrev7 = 0;

    mySessions.forEach((session) => {
      if (!session?.startedAt) return;
      const startedMs = new Date(session.startedAt).getTime();
      if (Number.isNaN(startedMs)) return;

      const started = new Date(startedMs);
      const dayKey = `${started.getFullYear()}-${started.getMonth() + 1}-${started.getDate()}`;
      allActiveDayKeys.add(dayKey);

      if (startedMs >= sevenDaysAgo) {
        sessionsLast7 += 1;
        recentActiveDayKeys.add(dayKey);
      } else if (startedMs >= fourteenDaysAgo) {
        sessionsPrev7 += 1;
      }
    });

    let streak = 0;
    const cursor = new Date(nowMs);
    cursor.setHours(0, 0, 0, 0);
    for (let i = 0; i < 365; i += 1) {
      const key = `${cursor.getFullYear()}-${cursor.getMonth() + 1}-${cursor.getDate()}`;
      if (!allActiveDayKeys.has(key)) break;
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const trendDelta = sessionsLast7 - sessionsPrev7;
    let trendText = 'Same rhythm as last week';
    let trendTone = 'neutral';
    if (trendDelta > 0) {
      trendText = `${trendDelta} more sessions than last week`;
      trendTone = 'up';
    } else if (trendDelta < 0) {
      trendText = `${Math.abs(trendDelta)} fewer sessions than last week`;
      trendTone = 'down';
    }

    return {
      streak,
      activeDaysLast7: recentActiveDayKeys.size,
      trendText,
      trendTone,
    };
  }, [mySessions]);

  const activeDaysWidget = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const monthStart = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingEmpty = monthStart.getDay();

    const daySessionCounts = new Map();
    mySessions.forEach((session) => {
      if (!session?.startedAt) return;
      const started = new Date(session.startedAt);
      if (Number.isNaN(started.getTime())) return;
      if (started.getFullYear() !== year || started.getMonth() !== month) return;
      const day = started.getDate();
      daySessionCounts.set(day, (daySessionCounts.get(day) || 0) + 1);
    });

    const monthLabel = monthStart.toLocaleDateString([], { month: 'long', year: 'numeric' });
    const activeDaysCount = Array.from(daySessionCounts.values()).filter((count) => count > 0).length;
    const cells = [];

    for (let i = 0; i < leadingEmpty; i += 1) {
      cells.push({
        key: `empty-${i}`,
        isEmpty: true,
      });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const sessions = daySessionCounts.get(day) || 0;
      const isToday = day === today.getDate();
      const intensity = sessions >= 2 ? 'high' : sessions === 1 ? 'low' : 'none';
      cells.push({
        key: `day-${day}`,
        day,
        isEmpty: false,
        isToday,
        intensity,
        sessions,
        tooltip: isToday
          ? `Today${sessions > 0 ? ` • ${sessions} session${sessions === 1 ? '' : 's'}` : ''}`
          : sessions > 0
            ? `${sessions} session${sessions === 1 ? '' : 's'}`
            : 'No activity',
      });
    }

    return {
      monthLabel,
      activeDaysCount,
      cells,
    };
  }, [mySessions]);

  const getInitial = (value) => (value || '?').trim().charAt(0).toUpperCase() || '?';
  const liveStartedAtLabel = liveSession?.startedAt
    ? new Date(liveSession.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '-';
  const liveVisibilityLabel = liveSession?.visibility
    ? `${liveSession.visibility.charAt(0)}${liveSession.visibility.slice(1).toLowerCase()}`
    : 'Private';
  const liveTrackingLabel = liveMetricKind === 'NONE' ? 'Time only' : `${liveMetricLabel} tracking`;
  const liveFocusLabel = isSessionPaused ? 'Focus paused' : 'In flow';
  const hasLiveQuickNote = liveQuickNote.trim().length > 0;
  const sessionToolsGoalPreview = hasLiveGoal
    ? `Goal: ${liveGoalPercentLabel === '-' ? 'active' : `${liveGoalPercentLabel} complete`}`
    : 'Goal: No goal set';
  const sessionToolsNotesPreview = hasLiveQuickNote ? 'Notes: added' : 'Notes: empty';
  const roomParticipants = Array.isArray(roomState?.participants) ? roomState.participants : [];
  const roomHost = roomState?.host || null;
  const pendingRequestCount = incomingJoinRequests.length;
  const roomMemberCount = roomParticipants.length + (roomHost ? 1 : 0);
  const roomPanelParticipants = [
    ...(roomHost ? [{ ...roomHost, roleLabel: 'Host', roleKey: 'host' }] : []),
    ...roomParticipants.map((participant) => ({ ...participant, roleLabel: 'Participant', roleKey: 'participant' })),
  ];
  const roomAlertBadgeCount = pendingRequestCount;
  const openRoomPanel = () => {
    if (!roomPanelOpen) {
      setRoomPanelTab(pendingRequestCount > 0 ? 'requests' : 'chat');
    }
    setRoomPanelOpen(true);
  };

  useEffect(() => {
    if (!sessionCompleteModal || !sessionCompleteModal.showReflectionInput) return undefined;
    const frame = window.requestAnimationFrame(() => {
      sessionCompleteReflectionRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [sessionCompleteModal]);

  useEffect(() => {
    if (!liveSession?.id || !user?.id) return undefined;

    if (roomPanelOpen) {
      void loadRoomPanelData();
    } else {
      void loadRoomBadgeState({ silent: true });
    }

    const poll = () => {
      if (document.visibilityState !== 'visible') return;
      if (roomPanelOpen) {
        void loadRoomPanelData({ silent: true });
      } else {
        void loadRoomBadgeState({ silent: true });
      }
    };

    const intervalId = window.setInterval(poll, 5000);
    const handleFocus = () => poll();
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [liveSession?.id, loadRoomBadgeState, loadRoomPanelData, roomPanelOpen, user?.id]);

  useEffect(() => {
    if (!roomPanelOpen || roomPanelTab !== 'chat') return undefined;
    const node = roomPanelChatListRef.current;
    if (!node) return undefined;
    const frame = window.requestAnimationFrame(() => {
      node.scrollTop = node.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [roomMessages, roomPanelOpen, roomPanelTab]);

  useEffect(() => {
    if (!roomPanelOpen || roomPanelTab !== 'chat' || !liveSession?.id || !user?.id) return undefined;

    let cancelled = false;

    const clearHostRoomNotifications = async () => {
      try {
        await markAllNotificationsRead(user.id, {
          scope: 'HOST_ROOM',
          resourceId: liveSession.id,
        });
        if (cancelled) return;
      } catch (err) {
        if (cancelled) return;
        setRoomPanelError(err.message || 'Failed to clear room notifications');
      }
    };

    void clearHostRoomNotifications();

    return () => {
      cancelled = true;
    };
  }, [liveSession?.id, roomPanelOpen, roomPanelTab, user?.id]);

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

    let cancelled = false;
    timeGoalPauseInFlightSessionIdRef.current = sessionId;

    const pauseForGoalReached = async () => {
      try {
        setSessionError('');
        const pausedSession = await pauseSession(user.id, sessionId);
        if (cancelled) return;
        setLiveSession((current) => (current?.id === pausedSession.id ? pausedSession : current));
        timeGoalPromptShownSessionIdsRef.current.add(sessionId);
        setGoalPanelOpen(false);
        setStopPanelOpen(false);
        setGoalReachedPromptOpen(true);
      } catch (err) {
        if (cancelled) return;
        setSessionError(err.message || 'Failed to update session state');
      } finally {
        if (timeGoalPauseInFlightSessionIdRef.current === sessionId) {
          timeGoalPauseInFlightSessionIdRef.current = null;
        }
      }
    };

    pauseForGoalReached();

    return () => {
      cancelled = true;
    };
  }, [
    liveSession?.endedAt,
    liveSession?.goalType,
    liveSession?.id,
    liveSession?.paused,
    liveTimeGoalDoneMinutes,
    liveTimeGoalTargetMinutes,
    user,
  ]);

  return (
    <div className={`home-stack${liveSession ? ' focus-mode' : ''}${liveSession && roomPanelOpen ? ' room-panel-open' : ''}${sessionCompleteModal ? ' session-complete-open' : ''}`}>
      {!liveSession && (
        <h1 className="page-title">Home</h1>
      )}
      {!liveSession && (
        <p className="home-page-subtitle">Keep your streak alive today</p>
      )}
      {!user && <p>Please <a href="/login">login</a> or <a href="/signup">sign up</a> to get started.</p>}
      {dashboardError && <p className="message-error">{dashboardError}</p>}
      {loading && <p>Loading...</p>}

      {user && (
        <>
          {liveSession && (
            <LiveSessionCard
              goalPanelOpen={goalPanelOpen}
              handleSaveLiveGoal={handleSaveLiveGoal}
              handleStopClick={handleStopClick}
              handleStopSession={handleStopSession}
              handleTogglePauseState={handleTogglePauseState}
              homeMomentumStats={homeMomentumStats}
              isSessionPaused={isSessionPaused}
              liveCardAccentClass={liveCardAccentClass}
              liveFocusLabel={liveFocusLabel}
              liveGoalForm={liveGoalForm}
              liveMetricKind={liveMetricKind}
              liveMetricLabel={liveMetricLabel}
              livePhaseStates={livePhaseStates}
              liveRingCircumference={liveRingCircumference}
              liveRingDashOffset={liveRingDashOffset}
              liveRingRadius={liveRingRadius}
              liveSessionInsights={liveSessionInsights}
              liveSessionType={liveSessionType}
              liveStartedAtLabel={liveStartedAtLabel}
              liveTimerDisplay={liveTimerDisplay}
              liveTrackingLabel={liveTrackingLabel}
              liveVisibilityLabel={liveVisibilityLabel}
              openRoomPanel={openRoomPanel}
              roomAlertBadgeCount={roomAlertBadgeCount}
              roomPanelOpen={roomPanelOpen}
              savingGoal={savingGoal}
              savingPauseState={savingPauseState}
              sessionError={sessionError}
              sessionNotice={sessionNotice}
              setGoalPanelOpen={setGoalPanelOpen}
              setLiveGoalForm={setLiveGoalForm}
              setStopMetricValue={setStopMetricValue}
              setStopPanelOpen={setStopPanelOpen}
              showStopMetricInput={showStopMetricInput}
              stopMetricValue={stopMetricValue}
              stopPanelOpen={stopPanelOpen}
            />
          )}

          {liveSession && (
            <SessionToolsCard
              formatGoalValue={formatGoalValue}
              goalPanelOpen={goalPanelOpen}
              handleAdjustMetricProgress={handleAdjustMetricProgress}
              hasLiveGoal={hasLiveGoal}
              hasLiveQuickNote={hasLiveQuickNote}
              isSessionPaused={isSessionPaused}
              liveGoalDoneNumeric={liveGoalDoneNumeric}
              liveGoalPercentLabel={liveGoalPercentLabel}
              liveGoalProgressPct={liveGoalProgressPct}
              liveGoalStatusSecondaryLabel={liveGoalStatusSecondaryLabel}
              liveGoalStatusSecondaryValue={liveGoalStatusSecondaryValue}
              liveGoalTargetLabel={liveGoalTargetLabel}
              liveMetricKind={liveMetricKind}
              liveMetricLabel={liveMetricLabel}
              liveQuickNote={liveQuickNote}
              liveSession={liveSession}
              liveStartedAtLabel={liveStartedAtLabel}
              liveTrackingLabel={liveTrackingLabel}
              liveVisibilityLabel={liveVisibilityLabel}
              metricProgressDraft={metricProgressDraft}
              openRoomPanel={openRoomPanel}
              persistMetricProgress={persistMetricProgress}
              quickNoteSaveState={quickNoteSaveState}
              roomAlertBadgeCount={roomAlertBadgeCount}
              roomPanelOpen={roomPanelOpen}
              savingProgress={savingProgress}
              sessionToolsGoalPreview={sessionToolsGoalPreview}
              sessionToolsNotesPreview={sessionToolsNotesPreview}
              sessionToolsOpen={sessionToolsOpen}
              setGoalPanelOpen={setGoalPanelOpen}
              setLiveQuickNote={setLiveQuickNote}
              setMetricProgressDraft={setMetricProgressDraft}
              setSessionToolsOpen={setSessionToolsOpen}
            />
          )}

          {!liveSession && (
            <section className="home-no-live-layout">
              <StartSessionCard
                activityTypes={activityTypes}
                goalEnabled={goalEnabled}
                handleStartSession={handleStartSession}
                moreOptionsOpen={moreOptionsOpen}
                notesOpen={notesOpen}
                notesPreview={notesPreview}
                selectedStartActivityType={selectedStartActivityType}
                sessionError={sessionError}
                sessionForm={sessionForm}
                sessionNotice={sessionNotice}
                setGoalEnabled={setGoalEnabled}
                setMoreOptionsOpen={setMoreOptionsOpen}
                setNotesOpen={setNotesOpen}
                setSessionForm={setSessionForm}
              />

              <HomeContextRail
                activeDaysWidget={activeDaysWidget}
                getInitial={getInitial}
                homeMomentumStats={homeMomentumStats}
                user={user}
              />
            </section>
          )}

        </>
      )}

      {roomPanelOpen && liveSession && (
        <RoomPanel
          memberCount={roomMemberCount}
          pendingCount={pendingRequestCount}
          activeTab={roomPanelTab}
          onTabChange={setRoomPanelTab}
          onClose={() => setRoomPanelOpen(false)}
          error={roomPanelError}
          loading={roomPanelLoading}
          joinRequests={incomingJoinRequests}
          decidingRequestId={decidingJoinRequestId}
          onDecideRequest={handleJoinRequestDecision}
          participants={roomPanelParticipants}
          messages={roomMessages}
          currentUserId={user.id}
          chatListRef={roomPanelChatListRef}
          messageInputRef={roomPanelMessageInputRef}
          draft={roomMessageDraft}
          onDraftChange={setRoomMessageDraft}
          sendingMessage={sendingRoomMessage}
          onSendMessage={handleSendRoomPanelMessage}
        />
      )}

      {goalReachedPromptOpen && liveSession && (
        <GoalReachedModal
          goalLabel={liveGoalTargetLabel}
          saving={savingPauseState}
          onResume={handleResumeFromGoalReachedPrompt}
          onStop={handleStopFromGoalReachedPrompt}
        />
      )}

      {sessionCompleteModal && (
        <SessionCompleteModal
          summary={sessionCompleteModal}
          reflectionRef={sessionCompleteReflectionRef}
          reflection={sessionCompleteReflection}
          onReflectionChange={setSessionCompleteReflection}
          onDismiss={handleDismissSessionCompleteModal}
        />
      )}

      <AppToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default Home;
