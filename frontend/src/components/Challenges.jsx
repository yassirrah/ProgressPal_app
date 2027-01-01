import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  acceptChallenge,
  createChallenge,
  declineChallenge,
  getFriends,
  getMyChallenges,
  getStoredUser,
} from '../lib/api';
import { formatDateRange } from '../lib/challengeHelpers';

const DURATIONS = [3, 7, 14, 30];

function formatFocus(seconds) {
  const minutes = Math.floor(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

const STATE_LABEL = { ACTIVE: 'Active', UPCOMING: 'Upcoming', ENDED: 'Ended' };

const Challenges = () => {
  const user = useMemo(() => getStoredUser(), []);
  const [challenges, setChallenges] = useState([]);
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [days, setDays] = useState(7);
  const [selected, setSelected] = useState([]);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setError('');
    try {
      const [list, friendList] = await Promise.all([
        getMyChallenges(user.id),
        getFriends(user.id).catch(() => []),
      ]);
      setChallenges(Array.isArray(list) ? list : []);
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

  const toggleFriend = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Give your challenge a name.');
      return;
    }
    setCreating(true);
    setError('');
    try {
      await createChallenge(user.id, { title: title.trim(), durationDays: days, friendIds: selected });
      setTitle('');
      setSelected([]);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const respond = async (challenge, accept) => {
    setError('');
    try {
      await (accept ? acceptChallenge : declineChallenge)(user.id, challenge.id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!user) return <p className="message-error">Please log in to see challenges.</p>;

  return (
    <div className="challenges-page">
      <header className="challenges-head">
        <h1>Challenges</h1>
        <p className="feed-side-muted">Compete with friends on total focus time. Private sessions don&apos;t count.</p>
      </header>

      {error && <p className="message-error">{error}</p>}

      <form className="feed-side-card challenge-form" onSubmit={handleCreate}>
        <p className="feed-side-kicker">New challenge</p>
        <input
          type="text"
          value={title}
          maxLength={80}
          placeholder="e.g. Exam week grind"
          onChange={(event) => setTitle(event.target.value)}
          aria-label="Challenge name"
        />
        <div className="challenge-chips" role="group" aria-label="Duration">
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              className={`challenge-chip${days === d ? ' is-active' : ''}`}
              aria-pressed={days === d}
              onClick={() => setDays(d)}
            >
              {d} days
            </button>
          ))}
        </div>
        {friends.length > 0 ? (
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
        ) : (
          <p className="feed-side-muted">Add friends to invite them to a challenge.</p>
        )}
        <button type="submit" className="challenge-submit" disabled={creating}>
          {creating ? 'Creating...' : 'Start challenge'}
        </button>
      </form>

      {loading && <p className="feed-side-muted">Loading...</p>}
      {!loading && challenges.length === 0 && (
        <p className="feed-side-muted">No challenges yet. Start one and invite a friend.</p>
      )}

      {challenges.map((challenge) => {
        const top = Math.max(1, ...challenge.standings.map((s) => s.focusSeconds));
        return (
          <article className="feed-side-card challenge-card" key={challenge.id}>
            <div className="challenge-card-head">
              <h2>{challenge.title}</h2>
              <span className={`challenge-state state-${challenge.state.toLowerCase()}`}>
                {STATE_LABEL[challenge.state] || challenge.state}
              </span>
            </div>
            <p className="feed-side-muted">{formatDateRange(challenge.startsOn, challenge.endsOn)}</p>

            {challenge.myStatus === 'INVITED' && (
              <div className="challenge-invite">
                <span>You&apos;re invited!</span>
                <button type="button" className="challenge-chip is-active" onClick={() => respond(challenge, true)}>Join</button>
                <button type="button" className="challenge-chip" onClick={() => respond(challenge, false)}>Decline</button>
              </div>
            )}

            <ol className="challenge-standings">
              {challenge.standings.map((s) => (
                <li key={s.userId} className={s.userId === user.id ? 'is-me' : ''}>
                  <span className="challenge-rank">{s.rank ?? '-'}</span>
                  <span className="challenge-name">
                    {s.username}{s.status === 'INVITED' ? ' (invited)' : ''}
                  </span>
                  <span className="challenge-bar" aria-hidden="true">
                    <span style={{ width: `${Math.round((s.focusSeconds / top) * 100)}%` }} />
                  </span>
                  <span className="challenge-time">{formatFocus(s.focusSeconds)}</span>
                </li>
              ))}
            </ol>
          </article>
        );
      })}
    </div>
  );
};

export default Challenges;
