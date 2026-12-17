import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import { reactToSession, unreactToSession } from '../../lib/api';
import { FEED_REACTIONS, reactionStateFromItem, reactionStateFromSummary } from '../../lib/reactions';

/** Fire / clap / strong buttons for one feed session. Toggles on tap and updates optimistically. */
const FeedReactions = ({ item, userId, onError }) => {
  const [state, setState] = useState(() => reactionStateFromItem(item));
  const [pending, setPending] = useState('');

  useEffect(() => {
    setState(reactionStateFromItem(item));
  }, [item]);

  const toggle = async (type) => {
    if (!userId) {
      onError?.('Please log in to react to sessions');
      return;
    }
    if (pending) return;
    const active = state.mine.includes(type);
    const previous = state;
    setPending(type);
    setState({
      counts: { ...state.counts, [type]: Math.max(0, (state.counts[type] || 0) + (active ? -1 : 1)) },
      mine: active ? state.mine.filter((t) => t !== type) : [...state.mine, type],
    });
    try {
      const summary = active
        ? await unreactToSession(userId, item.id, type)
        : await reactToSession(userId, item.id, type);
      setState(reactionStateFromSummary(summary));
    } catch (err) {
      setState(previous);
      onError?.(err.message || 'Failed to update reaction');
    } finally {
      setPending('');
    }
  };

  return (
    <div className="feed-reactions" role="group" aria-label="Reactions">
      {FEED_REACTIONS.map(({ type, glyph, label }) => {
        const active = state.mine.includes(type);
        const count = state.counts[type] || 0;
        return (
          <button
            key={type}
            type="button"
            className={`feed-action-icon-button feed-reaction-button ${active ? 'active' : ''}`}
            onClick={() => toggle(type)}
            disabled={Boolean(pending)}
            aria-pressed={active}
            aria-label={`${label} reaction${count ? `, ${count}` : ''}`}
            title={label}
            data-testid={`feed-reaction-${type.toLowerCase()}`}
          >
            <span className="feed-reaction-glyph" aria-hidden="true">{glyph}</span>
            {count > 0 && <span className="feed-action-count">{count}</span>}
          </button>
        );
      })}
    </div>
  );
};

FeedReactions.propTypes = {
  item: PropTypes.shape({
    id: PropTypes.string.isRequired,
    reactionCounts: PropTypes.objectOf(PropTypes.number),
    myReactions: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
  userId: PropTypes.string,
  onError: PropTypes.func,
};

FeedReactions.defaultProps = {
  userId: null,
  onError: undefined,
};

export default FeedReactions;
