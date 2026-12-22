import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  cancelPlannedSession,
  createPlannedSession,
  getFriends,
  getPlannedSessions,
  getStoredUser,
  rsvpPlannedSession,
} from '../lib/api';

function defaultWhen() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const formatWhen = (iso) => new Date(iso).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

const Plans = () => {
  const user = useMemo(() => getStoredUser(), []);
  const [plans, setPlans] = useState([]);
  const [friends, setFriends] = useState([]);
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState(defaultWhen);
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [list, friendList] = await Promise.all([getPlannedSessions(user.id), getFriends(user.id).catch(() => [])]);
      setPlans(Array.isArray(list) ? list : []);
      setFriends(Array.isArray(friendList) ? friendList : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleFriend = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Give your plan a name.');
      return;
    }
    const scheduled = new Date(when);
    if (Number.isNaN(scheduled.getTime()) || scheduled.getTime() <= Date.now()) {
      setError('Pick a time in the future.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createPlannedSession(user.id, { title: title.trim(), scheduledAt: scheduled.toISOString(), friendIds: selected });
      setTitle('');
      setSelected([]);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const act = async (fn) => {
    setError('');
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!user) return <p className="message-error">Please log in to plan sessions.</p>;

  return (
    <div className="challenges-page">
      <header className="challenges-head">
        <h1>Plan a session</h1>
        <p className="feed-side-muted">Pick a time, invite friends, and everyone gets a reminder right before it starts.</p>
      </header>

      {error && <p className="message-error">{error}</p>}

      <form className="feed-side-card challenge-form" onSubmit={handleCreate}>
        <input type="text" value={title} maxLength={80} placeholder="e.g. Library night" aria-label="Plan name" onChange={(e) => setTitle(e.target.value)} />
        <input type="datetime-local" value={when} aria-label="Start time" onChange={(e) => setWhen(e.target.value)} />
        {friends.length > 0 && (
          <div className="challenge-chips" role="group" aria-label="Invite friends">
            {friends.map((friend) => (
              <button
                key={friend.FriendId}
                type="button"
                className={`challenge-chip${selected.includes(friend.FriendId) ? ' is-active' : ''}`}
                aria-pressed={selected.includes(friend.FriendId)}
                onClick={() => toggleFriend(friend.FriendId)}
              >
                {friend.friendusername}
              </button>
            ))}
          </div>
        )}
        <button type="submit" className="challenge-submit" disabled={saving}>{saving ? 'Saving...' : 'Schedule'}</button>
      </form>

      {loading && <p className="feed-side-muted">Loading...</p>}
      {!loading && plans.length === 0 && <p className="feed-side-muted">Nothing planned yet.</p>}

      {plans.map((plan) => (
        <article className="feed-side-card challenge-card" key={plan.id}>
          <div className="challenge-card-head">
            <h2>{plan.title}</h2>
            <span className="challenge-state">{formatWhen(plan.scheduledAt)}</span>
          </div>
          <p className="feed-side-muted">
            Hosted by {plan.myStatus === 'HOST' ? 'you' : plan.hostUsername}
            {plan.attendees.length > 0 && ` · ${plan.attendees.map((a) => `${a.username}${a.status === 'GOING' ? '' : ' (invited)'}`).join(', ')}`}
          </p>
          {plan.myStatus === 'INVITED' && (
            <div className="challenge-invite">
              <button type="button" className="challenge-chip is-active" onClick={() => act(() => rsvpPlannedSession(user.id, plan.id, true))}>I&apos;m in</button>
              <button type="button" className="challenge-chip" onClick={() => act(() => rsvpPlannedSession(user.id, plan.id, false))}>Can&apos;t make it</button>
            </div>
          )}
          {plan.myStatus === 'GOING' && (
            <div className="challenge-invite">
              <span>You&apos;re going</span>
              <button type="button" className="challenge-chip" onClick={() => act(() => rsvpPlannedSession(user.id, plan.id, false))}>Leave</button>
            </div>
          )}
          {plan.myStatus === 'HOST' && (
            <div className="challenge-invite">
              <button type="button" className="challenge-chip" onClick={() => act(() => cancelPlannedSession(user.id, plan.id))}>Cancel plan</button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
};

export default Plans;
