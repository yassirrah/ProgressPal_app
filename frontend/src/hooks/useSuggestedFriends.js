import { useCallback, useEffect, useState } from 'react';
import { getFriendSuggestions, sendFriendRequest } from '../lib/api';

/** Up to three people you may know, and sending them a friend request. */
export default function useSuggestedFriends({ currentUser, onSent, onError }) {
  const [suggestedFriends, setSuggestedFriends] = useState([]);
  const [sendingSuggestionId, setSendingSuggestionId] = useState('');
  const [suggestionsLoading, setSuggestionsLoading] = useState(true);

  const loadSuggestedFriends = useCallback(async () => {
    if (!currentUser?.id) {
      setSuggestedFriends([]);
      setSuggestionsLoading(false);
      return;
    }
    try {
      const suggestions = await getFriendSuggestions(currentUser.id, 3);
      setSuggestedFriends(Array.isArray(suggestions) ? suggestions.slice(0, 3) : []);
    } catch {
      setSuggestedFriends([]);
    } finally {
      setSuggestionsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadSuggestedFriends();
  }, [loadSuggestedFriends]);

  const handleSendSuggestionRequest = async (candidate) => {
    if (!currentUser?.id || !candidate?.userId) return;
    try {
      setSendingSuggestionId(candidate.userId);
      onError('');
      await sendFriendRequest(currentUser.id, candidate.userId);
      setSuggestedFriends((prev) => prev.filter((item) => item.userId !== candidate.userId));
      onSent(candidate);
    } catch (err) {
      onError(err.message || 'Failed to send friend request');
    } finally {
      setSendingSuggestionId('');
    }
  };

  return {
    suggestedFriends, suggestionsLoading, sendingSuggestionId, handleSendSuggestionRequest,
  };
}
