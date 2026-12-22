import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getActivityTypes,
  getMyDashboardByActivityType,
  getMyDashboardSummary,
  getMyDashboardTrends,
  getMySessions,
  getStoredUser,
} from '../lib/api';
import FilterBar from './my-sessions/FilterBar';
import QuickStats from './my-sessions/QuickStats';
import SessionHistory from './my-sessions/SessionHistory';
import Insights from './my-sessions/Insights';

const MySessions = () => {
  const user = useMemo(() => getStoredUser(), []);
  const [activityTypes, setActivityTypes] = useState([]);
  const [activityTypesError, setActivityTypesError] = useState('');
  const [sessionsError, setSessionsError] = useState('');
  const [loading, setLoading] = useState(() => Boolean(getStoredUser()));
  const [summaryError, setSummaryError] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [breakdownError, setBreakdownError] = useState('');
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const [trendsError, setTrendsError] = useState('');
  const [trendsLoading, setTrendsLoading] = useState(false);

  const [filters, setFilters] = useState({
    page: 0,
    size: 10,
    from: '',
    to: '',
    activityTypeId: '',
    visibility: '',
    status: 'ALL',
  });

  const [pageData, setPageData] = useState({
    content: [],
    totalElements: 0,
    totalPages: 0,
    number: 0,
    size: 10,
  });

  const [summary, setSummary] = useState({
    totalSessions: 0,
    totalDurationSeconds: 0,
    activeDays: 0,
    topActivityTypesByTime: [],
  });
  const [activityBreakdown, setActivityBreakdown] = useState([]);
  const [trendsFilters, setTrendsFilters] = useState({
    bucket: 'DAY',
    activityTypeId: '',
  });
  const [trendsData, setTrendsData] = useState({
    bucket: 'DAY',
    durationSeries: [],
    metricActivityTypeId: null,
    metricLabel: null,
    metricSeries: null,
  });
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [historyFiltersOpen, setHistoryFiltersOpen] = useState(false);

  useEffect(() => {
    const loadActivityTypes = async () => {
      if (!user) return;
      try {
        setActivityTypesError('');
        const data = await getActivityTypes(user.id, 'ALL');
        setActivityTypes(data || []);
      } catch (err) {
        setActivityTypesError(err.message || 'Failed to load activity types');
      }
    };

    loadActivityTypes();
  }, [user]);

  useEffect(() => {
    const loadSessions = async () => {
      if (!user) return;
      setLoading(true);
      setSessionsError('');
      try {
        const data = await getMySessions(user.id, filters);
        setPageData(data);
      } catch (err) {
        setSessionsError(err.message || 'Failed to load your sessions');
      } finally {
        setLoading(false);
      }
    };

    loadSessions();
  }, [user, filters]);

  useEffect(() => {
    const loadSummary = async () => {
      if (!user) return;
      setSummaryLoading(true);
      setSummaryError('');
      try {
        const data = await getMyDashboardSummary(user.id, {
          from: filters.from,
          to: filters.to,
        });
        setSummary(data || {
          totalSessions: 0,
          totalDurationSeconds: 0,
          activeDays: 0,
          topActivityTypesByTime: [],
        });
      } catch (err) {
        setSummaryError(err.message || 'Failed to load dashboard summary');
      } finally {
        setSummaryLoading(false);
      }
    };

    loadSummary();
  }, [user, filters.from, filters.to]);

  useEffect(() => {
    const loadTrends = async () => {
      if (!user || !insightsOpen) return;
      setTrendsLoading(true);
      setTrendsError('');
      try {
        const data = await getMyDashboardTrends(user.id, {
          from: filters.from,
          to: filters.to,
          bucket: trendsFilters.bucket,
          activityTypeId: trendsFilters.activityTypeId,
        });
        setTrendsData(data || {
          bucket: trendsFilters.bucket,
          durationSeries: [],
          metricActivityTypeId: trendsFilters.activityTypeId || null,
          metricLabel: null,
          metricSeries: null,
        });
      } catch (err) {
        setTrendsError(err.message || 'Failed to load trends');
      } finally {
        setTrendsLoading(false);
      }
    };

    loadTrends();
  }, [user, insightsOpen, filters.from, filters.to, trendsFilters.bucket, trendsFilters.activityTypeId]);

  useEffect(() => {
    const loadBreakdown = async () => {
      if (!user || !insightsOpen) return;
      setBreakdownLoading(true);
      setBreakdownError('');
      try {
        const data = await getMyDashboardByActivityType(user.id, {
          from: filters.from,
          to: filters.to,
        });
        setActivityBreakdown(Array.isArray(data) ? data : []);
      } catch (err) {
        setBreakdownError(err.message || 'Failed to load activity type breakdown');
      } finally {
        setBreakdownLoading(false);
      }
    };

    loadBreakdown();
  }, [user, insightsOpen, filters.from, filters.to]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({
      ...prev,
      [field]: value,
      page: field === 'page' ? value : 0,
    }));
  };

  const resetFilters = () => {
    setFilters((prev) => ({
      page: 0,
      size: prev.size,
      from: '',
      to: '',
      activityTypeId: '',
      visibility: '',
      status: 'ALL',
    }));
  };

  const formatInstant = (value) => {
    if (!value) return '-';
    return new Date(value).toLocaleString([], {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatVisibilityLabel = (value) => {
    const raw = String(value || '').trim();
    if (!raw) return 'Private';
    return `${raw.charAt(0)}${raw.slice(1).toLowerCase()}`;
  };

  const visibilityTone = (value) => {
    const normalized = String(value || '').toUpperCase();
    if (normalized === 'PUBLIC') return 'public';
    if (normalized === 'FRIENDS') return 'friends';
    return 'private';
  };

  const formatSessionDuration = (session) => {
    if (Number.isFinite(Number(session?.durationSeconds))) {
      return formatDuration(Number(session.durationSeconds));
    }

    const started = new Date(session?.startedAt).getTime();
    if (Number.isNaN(started)) return '-';
    const ended = session?.endedAt ? new Date(session.endedAt).getTime() : Date.now();
    if (Number.isNaN(ended)) return '-';

    const totalSeconds = Math.max(0, Math.floor((ended - started) / 1000));
    return formatDuration(totalSeconds);
  };

  const formatMetric = (session) => {
    if (session.metricValue == null) return null;
    const type = activityTypes.find((entry) => entry.id === session.activityTypeId);
    const label = type?.metricLabel || 'units';
    return `${session.metricValue} ${label}`;
  };

  const formatDuration = (seconds) => {
    const totalSeconds = Math.max(0, Number(seconds) || 0);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const remainingSeconds = totalSeconds % 60;
    return [hours, minutes, remainingSeconds].map((n) => String(n).padStart(2, '0')).join(':');
  };

  const formatMetricTotal = (row) => {
    if (row?.totalMetricValue == null) return null;
    if (!row?.metricLabel) return String(row.totalMetricValue);
    return `${row.totalMetricValue} ${row.metricLabel}`;
  };

  const metricEnabledTypes = useMemo(
    () => activityTypes.filter((type) => (type.metricKind || 'NONE') !== 'NONE'),
    [activityTypes],
  );
  const topActivity = summary.topActivityTypesByTime?.[0] || null;
  const averageDurationSeconds = summary.totalSessions
    ? Math.floor((Number(summary.totalDurationSeconds) || 0) / Number(summary.totalSessions))
    : 0;
  const activeDaysProgress = Math.min(100, Math.max(0, ((Number(summary.activeDays) || 0) / 30) * 100));
  const filterRangeLabel = filters.from || filters.to
    ? `${filters.from || 'Any start'} to ${filters.to || 'today'}`
    : 'All-time snapshot';

  useEffect(() => {
    if (!trendsFilters.activityTypeId) return;
    const exists = metricEnabledTypes.some((type) => type.id === trendsFilters.activityTypeId);
    if (exists) return;
    setTrendsFilters((prev) => ({ ...prev, activityTypeId: '' }));
  }, [metricEnabledTypes, trendsFilters.activityTypeId]);

  const durationMax = Math.max(
    1,
    ...(Array.isArray(trendsData.durationSeries) ? trendsData.durationSeries.map((p) => Number(p.totalDurationSeconds) || 0) : [0]),
  );
  const metricMax = Math.max(
    1,
    ...((Array.isArray(trendsData.metricSeries) ? trendsData.metricSeries : []).map((p) => Number(p.totalMetricValue) || 0)),
  );

  if (!user) {
    return <p>Please log in to view your sessions.</p>;
  }

  return (
    <div className="my-sessions-page">
      <header className="my-sessions-page-header">
        <div>
          <h1 className="my-sessions-page-title">My Sessions</h1>
          <p className="my-sessions-page-subtitle">{filterRangeLabel}</p>
        </div>
        <Link to="/" className="my-sessions-cta">
          Start Session
        </Link>
      </header>

      <FilterBar
        filters={filters}
        handleFilterChange={handleFilterChange}
      />

      <QuickStats
        activeDaysProgress={activeDaysProgress}
        averageDurationSeconds={averageDurationSeconds}
        formatDuration={formatDuration}
        summary={summary}
        summaryError={summaryError}
        summaryLoading={summaryLoading}
        topActivity={topActivity}
      />

      <SessionHistory
        activityTypes={activityTypes}
        activityTypesError={activityTypesError}
        filters={filters}
        formatInstant={formatInstant}
        formatMetric={formatMetric}
        formatSessionDuration={formatSessionDuration}
        formatVisibilityLabel={formatVisibilityLabel}
        handleFilterChange={handleFilterChange}
        historyFiltersOpen={historyFiltersOpen}
        loading={loading}
        pageData={pageData}
        resetFilters={resetFilters}
        sessionsError={sessionsError}
        setHistoryFiltersOpen={setHistoryFiltersOpen}
        visibilityTone={visibilityTone}
      />

      <Insights
        activityBreakdown={activityBreakdown}
        breakdownError={breakdownError}
        breakdownLoading={breakdownLoading}
        durationMax={durationMax}
        formatDuration={formatDuration}
        formatMetricTotal={formatMetricTotal}
        insightsOpen={insightsOpen}
        metricEnabledTypes={metricEnabledTypes}
        metricMax={metricMax}
        setInsightsOpen={setInsightsOpen}
        setTrendsFilters={setTrendsFilters}
        trendsData={trendsData}
        trendsError={trendsError}
        trendsFilters={trendsFilters}
        trendsLoading={trendsLoading}
      />
    </div>
  );
};

export default MySessions;
