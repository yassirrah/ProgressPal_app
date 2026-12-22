import { useEffect, useState } from 'react';
import { getActivityDays, getActivityTypes, getLiveSession, getMySessions } from '../lib/api';

/** Everything the home page loads, and reloading it after a session starts or ends. */
export default function useHomeData(user) {
  const [activityTypes, setActivityTypes] = useState([]);
  const [mySessions, setMySessions] = useState([]);
  const [activityDays, setActivityDays] = useState([]);
  const [liveSession, setLiveSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setDashboardError('');

    try {
      const [types, live, mySessionsResponse, days] = await Promise.all([
        user ? getActivityTypes(user.id, 'ALL', { initiator: 'Home:initialLoad' }) : Promise.resolve([]),
        user ? getLiveSession(user.id, { initiator: 'Home:initialLoad' }) : Promise.resolve(null),
        user ? getMySessions(user.id, { page: 0, size: 100, status: 'ALL' }, { initiator: 'Home:initialLoad' }).catch(() => ({ content: [] })) : Promise.resolve({ content: [] }),
        user ? getActivityDays(user.id).catch(() => []) : Promise.resolve([]),
      ]);

      setActivityTypes(types);
      setLiveSession(live);
      setMySessions(Array.isArray(mySessionsResponse?.content) ? mySessionsResponse.content : []);
      setActivityDays(days);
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

  return {
    activityTypes, mySessions, activityDays, liveSession, setLiveSession, loading, dashboardError, loadData,
  };
}
