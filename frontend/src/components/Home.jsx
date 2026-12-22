import { useEffect, useMemo, useState } from 'react';
import { getStoredUser } from '../lib/api';
import AppToast from './AppToast';
import HomeContextRail from './home/HomeContextRail';
import LiveSessionCard from './home/LiveSessionCard';
import useHomeData from '../hooks/useHomeData';
import useLiveGoalForm from '../hooks/useLiveGoalForm';
import useLiveNote from '../hooks/useLiveNote';
import useLiveSessionSync from '../hooks/useLiveSessionSync';
import useMetricProgress from '../hooks/useMetricProgress';
import usePauseResume from '../hooks/usePauseResume';
import useRoomPanel from '../hooks/useRoomPanel';
import useSessionMessages from '../hooks/useSessionMessages';
import useStartSessionForm from '../hooks/useStartSessionForm';
import useStopSession from '../hooks/useStopSession';
import useTimeGoalPrompt from '../hooks/useTimeGoalPrompt';
import RoomPanel from './home/RoomPanel';
import SessionToolsCard from './home/SessionToolsCard';
import FocusRhythmCard from './home/FocusRhythmCard';
import StartSessionCard from './home/StartSessionCard';
import GoalReachedModal from './home/GoalReachedModal';
import SessionCompleteModal from './home/SessionCompleteModal';
import { formatTimeHmsFromMinutes, getActiveDaysWidget, getMomentumStats, getTodayTotalSeconds } from '../lib/homeHelpers';
import { formatGoalValue, getLiveGoalView } from '../lib/liveGoal';
import { formatClock, getElapsedSeconds } from '../lib/sessionTime';
import { getInitial } from '../lib/text';

const Home = () => {
  const user = useMemo(() => getStoredUser(), []);
  const {
    activityTypes, mySessions, activityDays, liveSession, setLiveSession, loading, dashboardError, loadData,
  } = useHomeData(user);
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState(null);
  const [sessionToolsOpen, setSessionToolsOpen] = useState(false);

  const {
    sessionError, setSessionError, sessionNotice, setSessionNotice,
  } = useSessionMessages(liveSession);
  useLiveSessionSync({ user, liveSession, setLiveSession });
  const messages = { setSessionError, setSessionNotice };
  const live = { user, liveSession, setLiveSession };

  const {
    roomPanelOpen,
    setRoomPanelOpen,
    roomPanelLoading,
    roomPanelError,
    roomPanelTab,
    setRoomPanelTab,
    incomingJoinRequests,
    roomMessages,
    roomMessageDraft,
    setRoomMessageDraft,
    sendingRoomMessage,
    decidingJoinRequestId,
    roomPanelChatListRef,
    roomPanelMessageInputRef,
    handleJoinRequestDecision,
    handleSendRoomPanelMessage,
    pendingRequestCount,
    roomMemberCount,
    roomPanelParticipants,
    roomAlertBadgeCount,
    openRoomPanel,
  } = useRoomPanel({ user, liveSession });
  const {
    note: liveQuickNote,
    saveState: quickNoteSaveState,
    changeNote: setLiveQuickNote,
    flushNote: flushLiveNote,
    saveNote: saveSessionNote,
  } = useLiveNote({ userId: user?.id, liveSession });

  useEffect(() => {
    if (!liveSession?.startedAt) return;
    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [liveSession?.startedAt]);

  useEffect(() => {
    setSessionToolsOpen(false);
  }, [liveSession?.id]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeoutId = window.setTimeout(() => setToast(null), toast.durationMs || 2200);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  const liveSessionType = liveSession
    ? activityTypes.find((type) => type.id === liveSession.activityTypeId)
    : null;
  const liveMetricKind = liveSessionType?.metricKind || 'NONE';
  const liveMetricLabel = liveSessionType?.metricLabel || 'metric';
  const showStopMetricInput = !!liveSession && liveMetricKind !== 'NONE';
  const isSessionPaused = !!liveSession?.paused;
  const liveElapsedSeconds = liveSession ? getElapsedSeconds(liveSession, now) : 0;

  const {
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
  } = useStartSessionForm({
    user, activityTypes, onStarted: loadData, ...messages,
  });
  const {
    goalPanelOpen, setGoalPanelOpen, savingGoal, liveGoalForm, setLiveGoalForm, handleSaveLiveGoal,
  } = useLiveGoalForm({ ...live, ...messages, setToast });
  const {
    metricProgressDraft, setMetricProgressDraft, savingProgress, persistMetricProgress, handleAdjustMetricProgress,
  } = useMetricProgress({
    ...live, ...messages, liveMetricKind, liveMetricLabel, setToast,
  });
  const { savingPauseState, handleTogglePauseState, resumeQuietly } = usePauseResume({ ...live, ...messages, setToast });
  const {
    stopPanelOpen,
    setStopPanelOpen,
    stopMetricValue,
    setStopMetricValue,
    sessionCompleteModal,
    setSessionCompleteModal,
    handleStopSession,
    handleStopClick,
  } = useStopSession({
    user,
    liveSession,
    activityName: liveSessionType?.name || 'Session',
    liveMetricKind,
    liveMetricLabel,
    now,
    mySessions,
    activityDays,
    note: liveQuickNote,
    flushNote: flushLiveNote,
    onStopped: loadData,
    ...messages,
  });

  const {
    hasLiveGoal,
    liveGoalDoneNumeric,
    liveTimeGoalTargetMinutes,
    liveTimeGoalDoneMinutes,
    liveGoalProgressPct,
    liveGoalTargetLabel,
    liveGoalPercentLabel,
    liveGoalStatusSecondaryLabel,
    liveGoalStatusSecondaryValue,
  } = getLiveGoalView({
    liveSession, elapsedSeconds: liveElapsedSeconds, metricProgressDraft, liveMetricLabel,
  });
  const { goalReachedPromptOpen, setGoalReachedPromptOpen } = useTimeGoalPrompt({
    ...live,
    liveTimeGoalTargetMinutes,
    liveTimeGoalDoneMinutes,
    setSessionError,
    onReached: () => {
      setGoalPanelOpen(false);
      setStopPanelOpen(false);
    },
  });

  const handleResumeFromGoalReachedPrompt = async () => {
    if (await resumeQuietly()) setGoalReachedPromptOpen(false);
  };

  const handleStopFromGoalReachedPrompt = () => {
    if (!liveSession) return;
    setSessionError('');
    setGoalReachedPromptOpen(false);
    setStopPanelOpen(true);
  };

  const liveTimerDisplay = formatClock(liveElapsedSeconds);
  const hasLiveTimeGoal = Number.isFinite(liveTimeGoalTargetMinutes) && liveTimeGoalTargetMinutes > 0;
  const liveProgressTargetMinutes = hasLiveTimeGoal ? liveTimeGoalTargetMinutes : 25;
  const liveProgress = Math.min(1, Math.max(0, liveElapsedSeconds / (liveProgressTargetMinutes * 60)));
  const liveProgressLabel = hasLiveTimeGoal
    ? `of ${formatTimeHmsFromMinutes(liveProgressTargetMinutes)} goal`
    : 'of a 25 min focus block';
  const liveSessionInsights = useMemo(
    () => ({ todayTotalSeconds: getTodayTotalSeconds(mySessions, liveSession, now) }),
    [liveSession, mySessions, now],
  );
  const homeMomentumStats = useMemo(() => getMomentumStats(mySessions, activityDays), [activityDays, mySessions]);
  const activeDaysWidget = useMemo(() => getActiveDaysWidget(mySessions, activityDays), [activityDays, mySessions]);

  const liveStartedAtLabel = liveSession?.startedAt
    ? new Date(liveSession.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '-';
  const liveVisibilityLabel = liveSession?.visibility
    ? `${liveSession.visibility.charAt(0)}${liveSession.visibility.slice(1).toLowerCase()}`
    : 'Private';
  const liveTrackingLabel = liveMetricKind === 'NONE' ? 'Time only' : `${liveMetricLabel} tracking`;
  const hasLiveQuickNote = liveQuickNote.trim().length > 0;
  const sessionToolsGoalPreview = hasLiveGoal
    ? `Goal: ${liveGoalPercentLabel === '-' ? 'active' : `${liveGoalPercentLabel} complete`}`
    : 'Goal: No goal set';
  const sessionToolsNotesPreview = hasLiveQuickNote ? 'Notes: added' : 'Notes: empty';

  return (
    <div className={`home-stack${liveSession ? ' focus-mode' : ''}${liveSession && roomPanelOpen ? ' room-panel-open' : ''}${sessionCompleteModal ? ' session-complete-open' : ''}`}>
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
              liveGoalForm={liveGoalForm}
              liveMetricKind={liveMetricKind}
              liveMetricLabel={liveMetricLabel}
              liveProgress={liveProgress}
              liveProgressLabel={liveProgressLabel}
              liveSessionInsights={liveSessionInsights}
              liveSessionType={liveSessionType}
              liveStartedAtLabel={liveStartedAtLabel}
              liveTimerDisplay={liveTimerDisplay}
              liveTrackingLabel={liveTrackingLabel}
              liveVisibilityLabel={liveVisibilityLabel}
              libraryPath={`/sessions/${liveSession.hostSessionId || liveSession.id}/room`}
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
            <FocusRhythmCard
              sessionId={liveSession.id}
              elapsedSeconds={liveElapsedSeconds}
              isPaused={isSessionPaused}
              onNudge={(text) => setToast({ text, durationMs: 8000 })}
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
                loadingTypes={loading}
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
                refreshKey={`${mySessions.length}-${liveSession?.id ?? 'none'}`}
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
          onSaveNote={(note) => saveSessionNote(sessionCompleteModal.sessionId, note)}
          onDismiss={() => setSessionCompleteModal(null)}
        />
      )}

      <AppToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default Home;
