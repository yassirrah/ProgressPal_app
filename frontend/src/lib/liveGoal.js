import { formatNumber, formatTimeHmsFromMinutes, parseTimeTargetToMinutes } from './homeHelpers';

export const formatGoalValue = (value, goalType, metricLabel) => {
  if (value == null || value === '') return '-';
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return String(value);
  if (goalType === 'TIME') return formatTimeHmsFromMinutes(numberValue);
  if (goalType === 'METRIC') return `${formatNumber(numberValue)} ${metricLabel || 'units'}`;
  return String(numberValue);
};

/** The goal fields the API expects. Throws if a time target can't be read. */
export const buildGoalPayload = ({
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

/** The message shown after a session ends. */
export const buildGoalFeedback = (stoppedSession, fallbackMetricLabel) => {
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

/** Where a live session stands against its goal, after `elapsedSeconds` of running. */
export const getLiveGoalView = ({
  liveSession, elapsedSeconds, metricProgressDraft, liveMetricLabel,
}) => {
const hasLiveGoal = !!liveSession && liveSession.goalType && liveSession.goalType !== 'NONE';
const liveGoalTargetNumeric = liveSession?.goalTarget == null ? null : Number(liveSession.goalTarget);
const liveGoalDoneNumeric = (() => {
  if (!liveSession || !hasLiveGoal) return null;
  if (liveSession.goalType === 'TIME') {
    const elapsedMinutes = elapsedSeconds / 60;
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
      ? (elapsedSeconds / (liveGoalTargetNumeric * 60)) * 100
      : (liveGoalDoneNumeric / liveGoalTargetNumeric) * 100
  )))
  : null;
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

  return {
    hasLiveGoal,
    liveGoalDoneNumeric,
    liveTimeGoalTargetMinutes,
    liveTimeGoalDoneMinutes,
    liveGoalProgressPct,
    liveGoalTargetLabel,
    liveGoalPercentLabel,
    liveGoalStatusSecondaryLabel,
    liveGoalStatusSecondaryValue,
  };
};
