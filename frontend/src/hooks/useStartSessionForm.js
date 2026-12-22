import { useEffect, useMemo, useState } from 'react';
import { createSession } from '../lib/api';
import { buildGoalPayload } from '../lib/liveGoal';

/** The "start a session" form: its fields, what is expanded, and submitting it. */
export default function useStartSessionForm({ user, activityTypes, onStarted, setSessionError, setSessionNotice }) {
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

  useEffect(() => {
    if (activityTypes.length === 0) return;
    setSessionForm((prev) => (prev.activityTypeId ? prev : { ...prev, activityTypeId: activityTypes[0].id }));
  }, [activityTypes]);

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

  const notesPreview = (() => {
    const value = (sessionForm.description || '').trim();
    if (!value) return '';
    if (value.length <= 90) return value;
    return `${value.slice(0, 90)}...`;
  })();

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
      await onStarted();
    } catch (err) {
      setSessionError(err.message || 'Failed to start session');
    }
  };

  return {
    sessionForm,
    setSessionForm,
    moreOptionsOpen,
    setMoreOptionsOpen,
    notesOpen,
    setNotesOpen,
    goalEnabled,
    setGoalEnabled,
    selectedStartActivityType,
    notesPreview,
    handleStartSession,
  };
}
