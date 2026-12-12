import PropTypes from 'prop-types';

const Insights = ({
  activityBreakdown,
  breakdownError,
  breakdownLoading,
  durationMax,
  formatDuration,
  formatMetricTotal,
  insightsOpen,
  metricEnabledTypes,
  metricMax,
  setInsightsOpen,
  setTrendsFilters,
  trendsData,
  trendsError,
  trendsFilters,
  trendsLoading,
}) => (
  <section className="my-sessions-section my-sessions-insights-section">
    <div className="my-sessions-section-head">
      <div>
        <h2>Insights</h2>
        <p>
          Trends and breakdowns are hidden by default to keep history focused.
        </p>
      </div>
      <button
        type="button"
        className="my-sessions-filter-toggle"
        onClick={() => setInsightsOpen((prev) => !prev)}
      >
        {insightsOpen ? 'Hide Trends' : 'View Trends'}
      </button>
    </div>

    {!insightsOpen ? (
      <p className="my-sessions-state">
        Open Insights to view trends and activity-type analytics for the selected date range.
      </p>
    ) : (
      <div className="insights-stack">
        <section className="insights-panel">
          <div className="my-sessions-panel-head">
            <div>
              <h3>Trends</h3>
              <p className="message-muted my-sessions-tight-copy">
                Time series by {trendsFilters.bucket.toLowerCase()} for the selected date range.
              </p>
            </div>
          </div>

          <div className="home-filter-grid my-sessions-trend-controls">
            <div>
              <label>Bucket</label>
              <select
                value={trendsFilters.bucket}
                onChange={(e) => setTrendsFilters((prev) => ({ ...prev, bucket: e.target.value }))}
              >
                <option value="DAY">DAY</option>
                <option value="WEEK">WEEK</option>
              </select>
            </div>
            <div>
              <label>Metric Activity Type (optional)</label>
              <select
                value={trendsFilters.activityTypeId}
                onChange={(e) => setTrendsFilters((prev) => ({ ...prev, activityTypeId: e.target.value }))}
              >
                <option value="">None</option>
                {metricEnabledTypes.map((type) => (
                  <option key={type.id} value={type.id}>{type.name}</option>
                ))}
              </select>
            </div>
          </div>

          {trendsError && <p className="message-error">{trendsError}</p>}

          {trendsLoading ? (
            <p className="my-sessions-state">Loading trends...</p>
          ) : (
            <div className="trends-layout">
              <div className="trends-panel">
                <p className="summary-top-title">Duration ({trendsData.bucket || trendsFilters.bucket})</p>
                {trendsData.durationSeries?.length ? (
                  <div className="trend-series-list">
                    {trendsData.durationSeries.map((point) => (
                      <div key={`dur-${point.bucketStart}`} className="trend-row">
                        <span className="trend-label">{point.bucketStart}</span>
                        <div className="trend-bar-track" aria-hidden="true">
                          <div
                            className="trend-bar-fill"
                            style={{ width: `${Math.max(4, ((Number(point.totalDurationSeconds) || 0) / durationMax) * 100)}%` }}
                          />
                        </div>
                        <span className="trend-value">{formatDuration(point.totalDurationSeconds)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="message-muted my-sessions-tight-copy">No duration trend data for this range.</p>
                )}
              </div>

              <div className="trends-panel">
                <p className="summary-top-title">
                  Metric Trend
                  {trendsData.metricLabel ? ` (${trendsData.metricLabel})` : ''}
                </p>
                {trendsFilters.activityTypeId ? (
                  Array.isArray(trendsData.metricSeries) && trendsData.metricSeries.length ? (
                    <div className="trend-series-list">
                      {trendsData.metricSeries.map((point) => (
                        <div key={`met-${point.bucketStart}`} className="trend-row">
                          <span className="trend-label">{point.bucketStart}</span>
                          <div className="trend-bar-track" aria-hidden="true">
                            <div
                              className="trend-bar-fill metric"
                              style={{ width: `${Math.max(4, ((Number(point.totalMetricValue) || 0) / metricMax) * 100)}%` }}
                            />
                          </div>
                          <span className="trend-value">
                            {point.totalMetricValue}
                            {trendsData.metricLabel ? ` ${trendsData.metricLabel}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="message-muted my-sessions-tight-copy">
                      No metric trend data available for the selected activity type.
                    </p>
                  )
                ) : (
                  <p className="message-muted my-sessions-tight-copy">
                    Select a metric-enabled activity type to view metric trends.
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="insights-panel">
          <div className="my-sessions-panel-head">
            <div>
              <h3>By Activity Type</h3>
              <p className="message-muted my-sessions-tight-copy">
                Aggregated totals for the selected date range.
              </p>
            </div>
          </div>
          {breakdownError && <p className="message-error">{breakdownError}</p>}
          {breakdownLoading ? (
            <p className="my-sessions-state">Loading activity breakdown...</p>
          ) : activityBreakdown.length ? (
            <div className="summary-top-list my-sessions-breakdown-list">
              {activityBreakdown.map((row) => {
                const metricTotal = formatMetricTotal(row);
                return (
                  <article key={row.activityTypeId} className="breakdown-card">
                    <div className="my-session-head">
                      <div>
                        <p className="feed-user">{row.name || 'Unknown activity'}</p>
                        <p className="feed-activity">{row.category || 'No category'}</p>
                      </div>
                      <span className="feed-status-badge ended">{formatDuration(row.totalDurationSeconds)}</span>
                    </div>

                    <div className="feed-meta">
                      <div className="feed-meta-row">
                        <span className="feed-meta-label">Sessions</span>
                        <span>{row.totalSessions ?? 0}</span>
                      </div>
                      <div className="feed-meta-row">
                        <span className="feed-meta-label">Duration</span>
                        <span>{formatDuration(row.totalDurationSeconds)}</span>
                      </div>
                      {metricTotal && (
                        <div className="feed-meta-row">
                          <span className="feed-meta-label">Total Metric</span>
                          <span>{metricTotal}</span>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="message-muted">No activity breakdown available for the selected date range.</p>
          )}
        </section>
      </div>
    )}
  </section>
);

Insights.propTypes = {
  activityBreakdown: PropTypes.any,
  breakdownError: PropTypes.any,
  breakdownLoading: PropTypes.any,
  durationMax: PropTypes.any,
  formatDuration: PropTypes.func,
  formatMetricTotal: PropTypes.func,
  insightsOpen: PropTypes.any,
  metricEnabledTypes: PropTypes.any,
  metricMax: PropTypes.any,
  setInsightsOpen: PropTypes.func,
  setTrendsFilters: PropTypes.func,
  trendsData: PropTypes.any,
  trendsError: PropTypes.any,
  trendsFilters: PropTypes.any,
  trendsLoading: PropTypes.any,
};

export default Insights;
