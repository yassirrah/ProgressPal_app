import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getStoredUser, getUserProfile, sendFriendRequest } from '../lib/api';
import { imageSrc } from '../lib/imageSrc';

const CHART_PALETTE = [
  'var(--chart-series-1)',
  'var(--chart-series-2)',
  'var(--chart-series-3)',
  'var(--chart-series-4)',
];

const scopeLabel = (scope) => {
  if (scope === 'OWNER') return 'Your view';
  if (scope === 'FRIEND') return 'Friend view';
  return 'Public view';
};

const formatVisibility = (visibility) => {
  if (visibility === 'FRIENDS') return 'Friends';
  if (visibility === 'PRIVATE') return 'Private';
  return 'Public';
};

const formatDurationCompact = (rawSeconds) => {
  const seconds = Math.max(0, Number(rawSeconds) || 0);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${remainingSeconds}s`;
  return `${remainingSeconds}s`;
};

const formatRelativeFromNow = (value) => {
  if (!value) return 'Unknown';
  const ts = new Date(value).getTime();
  if (Number.isNaN(ts)) return 'Unknown';
  const diffSeconds = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

const calculateRecentStreak = (sessions) => {
  if (!Array.isArray(sessions) || sessions.length === 0) return 0;

  const dayKeys = new Set();
  sessions.forEach((session) => {
    if (!session?.startedAt) return;
    const started = new Date(session.startedAt);
    if (Number.isNaN(started.getTime())) return;
    started.setHours(0, 0, 0, 0);
    dayKeys.add(started.getTime());
  });

  if (dayKeys.size === 0) return 0;

  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!dayKeys.has(cursor.getTime())) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  for (let i = 0; i < 31; i += 1) {
    if (!dayKeys.has(cursor.getTime())) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
};

const getInitial = (text) => (text || '?').trim().charAt(0).toUpperCase() || '?';
const truncateLabel = (text, max = 22) => (text && text.length > max ? `${text.slice(0, max - 1)}...` : text);

const UserProfile = () => {
  const { userId } = useParams();
  const currentUser = useMemo(() => getStoredUser(), []);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestSending, setRequestSending] = useState(false);
  const [requestMessage, setRequestMessage] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      if (!currentUser?.id || !userId) return;
      setLoading(true);
      setProfile(null);
      setError('');
      setRequestMessage('');
      try {
        const data = await getUserProfile(currentUser.id, userId);
        setProfile(data);
      } catch (err) {
        setProfile(null);
        setError(err.message || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [currentUser, userId]);

  if (!currentUser) {
    return (
      <p>
        Please <Link to="/login">log in</Link> to view profiles.
      </p>
    );
  }

  const stats = profile?.stats || {};
  const topActivities = stats.topActivityTypesByVisibleDuration || [];
  const recentSessions = stats.recentSessions || [];
  const username = profile?.username || 'Unknown user';
  const bio = profile?.bio || 'No bio yet.';
  const profileImage = profile?.profileImage || '';
  const totalSessions = Number(stats.totalSessions) || 0;
  const totalVisibleDurationSeconds = Number(stats.totalVisibleDurationSeconds) || 0;
  const recentStreak = calculateRecentStreak(recentSessions);
  const isOwner = profile?.viewerScope === 'OWNER';
  const isFriendViewer = profile?.viewerScope === 'FRIEND';
  const topActivityDurationTotal = topActivities
    .reduce((acc, item) => acc + (Number(item.totalDurationSeconds) || 0), 0);

  let cumulativePercent = 0;
  const donutSlices = (topActivities || []).map((item, index) => {
    const duration = Number(item.totalDurationSeconds) || 0;
    const percent = topActivityDurationTotal > 0 ? (duration / topActivityDurationTotal) * 100 : 0;
    const start = cumulativePercent;
    cumulativePercent += percent;
    return {
      ...item,
      color: CHART_PALETTE[index % CHART_PALETTE.length],
      percent,
      start,
      end: cumulativePercent,
    };
  });
  const donutGradient = donutSlices.length > 0
    ? `conic-gradient(${donutSlices.map((slice) => `${slice.color} ${slice.start}% ${slice.end}%`).join(', ')})`
    : 'conic-gradient(var(--border-soft) 0% 100%)';

  const sortedRecentSessions = [...recentSessions]
    .filter((session) => session && session.startedAt)
    .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());

  const recentMaxDuration = Math.max(
    1,
    ...sortedRecentSessions.map((session) => Number(session.durationSeconds) || 0),
  );

  const sparklinePoints = sortedRecentSessions
    .map((session, index) => {
      const x = sortedRecentSessions.length === 1 ? 50 : (index / (sortedRecentSessions.length - 1)) * 100;
      const y = 100 - (((Number(session.durationSeconds) || 0) / recentMaxDuration) * 100);
      return `${x},${Math.max(4, Math.min(96, y))}`;
    })
    .join(' ');

  const latestSession = sortedRecentSessions.length > 0
    ? sortedRecentSessions[sortedRecentSessions.length - 1]
    : null;
  const topActivityLabel = topActivities[0]?.activityTypeName || 'No activity yet';
  const visibilityContextCopy = isOwner
    ? 'This profile includes your private, friends-only, and public sessions.'
    : isFriendViewer
      ? 'You can see public and friends-only sessions from this profile.'
      : 'You can only see public sessions from this profile.';
  const relationshipLabel = isOwner
    ? 'Owner'
    : isFriendViewer
      ? 'Friend'
      : requestMessage === 'Friend request sent.'
        ? 'Request sent'
        : 'Not connected';

  const canSendFriendRequest = profile?.viewerScope === 'PUBLIC';

  const handleSendFriendRequest = async () => {
    if (!currentUser?.id || !profile?.userId) return;
    try {
      setRequestSending(true);
      setError('');
      setRequestMessage('');
      await sendFriendRequest(currentUser.id, profile.userId);
      setRequestMessage('Friend request sent.');
    } catch (err) {
      setError(err.message || 'Failed to send friend request');
    } finally {
      setRequestSending(false);
    }
  };

  const statItems = [
    { label: 'Sessions', value: totalSessions },
    { label: 'Focus time', value: formatDurationCompact(totalVisibleDurationSeconds) },
    { label: 'Streak', value: recentStreak > 0 ? `${recentStreak} day${recentStreak === 1 ? '' : 's'}` : '—' },
    { label: 'Top activity', value: truncateLabel(topActivityLabel, 20) },
    { label: 'Last active', value: latestSession ? formatRelativeFromNow(latestSession.startedAt) : '—' },
  ];

  if (loading) {
    return (
      <div className="user-profile-page">
        <p className="message-muted">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="user-profile-page">
      <section className="user-profile-header">
        <div className="user-profile-identity">
          {profileImage ? (
            <img src={imageSrc(profileImage)} alt={`${username} profile`} className="user-profile-image" />
          ) : (
            <div className="user-profile-avatar" aria-hidden="true">
              {getInitial(username)}
            </div>
          )}
          <div className="user-profile-text">
            <div className="user-profile-title-row">
              <h1 className="user-profile-name">{username}</h1>
              <span className="user-profile-meta-chip">{relationshipLabel}</span>
            </div>
            <p className="user-profile-bio">{bio}</p>
            <p className="user-profile-context-line">
              {scopeLabel(profile?.viewerScope)} · {visibilityContextCopy}
            </p>
          </div>
          {canSendFriendRequest && (
            <div className="user-profile-actions">
              <button
                type="button"
                className="compact-button"
                onClick={handleSendFriendRequest}
                disabled={requestSending || requestMessage === 'Friend request sent.'}
              >
                {requestSending ? 'Sending...' : requestMessage === 'Friend request sent.' ? 'Request sent' : 'Add friend'}
              </button>
              {requestMessage && <span className="user-profile-inline-feedback">{requestMessage}</span>}
            </div>
          )}
        </div>

        {profile && (
          <dl className="user-profile-stats" aria-label="Profile summary">
            {statItems.map((item) => (
              <div className="user-profile-stat" key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {error && <p className="message-error">{error}</p>}

      {profile && (
        <>
          <section className="user-profile-section">
            <h2 className="user-profile-section-title">Activity</h2>
            {topActivities.length === 0 && sortedRecentSessions.length === 0 ? (
              <div className="user-profile-empty-state">
                <p className="user-profile-empty-title">No visible sessions yet</p>
                <p className="message-muted">
                  Insights will appear once this profile has shareable session activity.
                </p>
              </div>
            ) : (
              <div className="user-profile-chart-grid">
                <article className="user-profile-panel">
                  <p className="user-profile-panel-title">Time by activity</p>
                  <div className="user-profile-donut-wrap">
                    <div className="user-profile-donut" style={{ background: donutGradient }}>
                      <div className="user-profile-donut-center">
                        <strong>{formatDurationCompact(totalVisibleDurationSeconds)}</strong>
                        <span>total</span>
                      </div>
                    </div>
                    <div className="user-profile-donut-legend">
                      {donutSlices.map((slice) => (
                        <div className="user-profile-donut-legend-item" key={slice.activityTypeId}>
                          <span
                            className="user-profile-donut-dot"
                            style={{ backgroundColor: slice.color }}
                            aria-hidden="true"
                          />
                          <span className="user-profile-donut-name">{truncateLabel(slice.activityTypeName)}</span>
                          <span className="user-profile-donut-value">
                            {formatDurationCompact(slice.totalDurationSeconds)} · {Math.round(slice.percent)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>

                <article className="user-profile-panel">
                  <p className="user-profile-panel-title">Recent session length</p>
                  {sortedRecentSessions.length < 2 ? (
                    <p className="message-muted">Needs at least 2 sessions to draw a trend.</p>
                  ) : (
                    <>
                      <svg
                        className="user-profile-sparkline"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        aria-label="Recent session duration trend"
                      >
                        <polyline points={sparklinePoints} vectorEffect="non-scaling-stroke" />
                      </svg>
                      <div className="user-profile-sparkline-axis">
                        <span>Oldest</span>
                        <span>Newest</span>
                      </div>
                    </>
                  )}
                </article>
              </div>
            )}
          </section>

          <section className="user-profile-section">
            <h2 className="user-profile-section-title">Recent sessions</h2>
            {recentSessions.length === 0 ? (
              <div className="user-profile-empty-state">
                <p className="user-profile-empty-title">No sessions visible yet</p>
                <p className="message-muted">Sessions shared with your access level will appear here.</p>
              </div>
            ) : (
              <div className="user-profile-list">
                {recentSessions.map((session) => (
                  <article key={session.id} className="user-profile-row">
                    <div className="user-profile-row-main">
                      <p className="user-profile-row-title">{session.title || session.activityTypeName}</p>
                      <p className="user-profile-row-meta">
                        {session.activityTypeName} · {formatRelativeFromNow(session.startedAt)} · {formatVisibility(session.visibility)}
                      </p>
                    </div>
                    <span className="user-profile-row-duration">{formatDurationCompact(session.durationSeconds)}</span>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default UserProfile;
