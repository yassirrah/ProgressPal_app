import PropTypes from 'prop-types';

const QuickStats = ({
  activeDaysProgress,
  averageDurationSeconds,
  formatDuration,
  summary,
  summaryError,
  summaryLoading,
  topActivity,
}) => (
  <section className="my-sessions-section" aria-label="Quick stats">
    {summaryError && <p className="message-error">{summaryError}</p>}
    {summaryLoading ? (
      <p className="my-sessions-state">Loading summary...</p>
    ) : (
      <div className="my-sessions-stats-grid">
        <article className="my-sessions-stat-card">
          <p className="my-sessions-stat-label">Total sessions</p>
          <p className="my-sessions-stat-value">{summary.totalSessions ?? 0}</p>
          <p className="my-sessions-stat-sub">Logged in this range</p>
        </article>
        <article className="my-sessions-stat-card">
          <p className="my-sessions-stat-label">Total duration</p>
          <p className="my-sessions-stat-value my-sessions-stat-value--compact">{formatDuration(summary.totalDurationSeconds)}</p>
          <p className="my-sessions-stat-sub">Avg {formatDuration(averageDurationSeconds)} / session</p>
        </article>
        <article className="my-sessions-stat-card">
          <p className="my-sessions-stat-label">Active days</p>
          <p className="my-sessions-stat-value">{summary.activeDays ?? 0}</p>
          <p className="my-sessions-stat-sub muted">of the selected period</p>
          <div className="my-sessions-progress-track" aria-hidden="true">
            <span className="my-sessions-progress-fill amber" style={{ width: `${Math.max(4, activeDaysProgress)}%` }} />
          </div>
        </article>
        <article className="my-sessions-stat-card">
          <p className="my-sessions-stat-label">Top activity</p>
          <p className="my-sessions-stat-value my-sessions-stat-value--activity">
            {topActivity?.activityTypeName || '-'}
          </p>
          <p className="my-sessions-stat-sub muted">
            {topActivity ? formatDuration(topActivity.totalDurationSeconds) : 'No data'}
          </p>
          <div className="my-sessions-progress-track" aria-hidden="true">
            <span className="my-sessions-progress-fill teal" style={{ width: topActivity ? '100%' : '4%' }} />
          </div>
        </article>
      </div>
    )}
  </section>
);

QuickStats.propTypes = {
  activeDaysProgress: PropTypes.any,
  averageDurationSeconds: PropTypes.any,
  formatDuration: PropTypes.func,
  summary: PropTypes.any,
  summaryError: PropTypes.any,
  summaryLoading: PropTypes.any,
  topActivity: PropTypes.any,
};

export default QuickStats;
