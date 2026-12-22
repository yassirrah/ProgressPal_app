import { useEffect, useState } from 'react';
import { updateSessionGoal } from '../lib/api';
import { formatNumber, formatTimeHmsFromMinutes } from '../lib/homeHelpers';
import { buildGoalPayload } from '../lib/liveGoal';

/** Editing the goal of the live session. */
export default function useLiveGoalForm({ user, liveSession, setLiveSession, setSessionError, setSessionNotice, setToast }) {
  const [goalPanelOpen, setGoalPanelOpen] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [liveGoalForm, setLiveGoalForm] = useState({
    goalType: 'NONE',
    goalTarget: '',
    goalNote: '',
  });

  useEffect(() => {
    setGoalPanelOpen(false);
  }, [liveSession?.id]);

  useEffect(() => {
    if (!liveSession) {
      setLiveGoalForm({
        goalType: 'NONE',
        goalTarget: '',
        goalNote: '',
      });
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
  }, [liveSession]);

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

  return {
    goalPanelOpen, setGoalPanelOpen, savingGoal, liveGoalForm, setLiveGoalForm, handleSaveLiveGoal,
  };
}
