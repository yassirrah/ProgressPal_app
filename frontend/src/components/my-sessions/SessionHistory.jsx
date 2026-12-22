import PropTypes from 'prop-types';

const SessionHistory = ({
  activityTypes,
  activityTypesError,
  filters,
  formatInstant,
  formatMetric,
  formatSessionDuration,
  formatVisibilityLabel,
  handleFilterChange,
  historyFiltersOpen,
  loading,
  pageData,
  resetFilters,
  sessionsError,
  setHistoryFiltersOpen,
  visibilityTone,
}) => (
  <section className="my-sessions-section my-sessions-history-section" aria-label="Session history">
    <div className="my-sessions-section-head">
      <div>
        <h2>Session history</h2>
        <p>
          {loading ? 'Loading...' : `${pageData.totalElements ?? 0} sessions · page ${(pageData.number ?? 0) + 1} of ${Math.max(pageData.totalPages || 1, 1)}`}
        </p>
      </div>
      <div className="my-sessions-history-controls">
        <button
          type="button"
          className={`my-sessions-filter-toggle${historyFiltersOpen ? ' open' : ''}`}
          onClick={() => setHistoryFiltersOpen((prev) => !prev)}
        >
          {historyFiltersOpen ? 'Hide filters' : 'Filters'}
        </button>
      </div>
    </div>

    {activityTypesError && <p className="message-error">{activityTypesError}</p>}
    {sessionsError && <p className="message-error">{sessionsError}</p>}

    {historyFiltersOpen && (
      <div className="my-sessions-history-filters">
        <div className="home-filter-grid my-sessions-history-filter-grid">
          <div>
            <label>Status</label>
            <select value={filters.status} onChange={(e) => handleFilterChange('status', e.target.value)}>
              <option value="ALL">ALL</option>
              <option value="LIVE">LIVE</option>
              <option value="ENDED">ENDED</option>
            </select>
          </div>

          <div>
            <label>Visibility</label>
            <select value={filters.visibility} onChange={(e) => handleFilterChange('visibility', e.target.value)}>
              <option value="">Any</option>
              <option value="FRIENDS">FRIENDS</option>
              <option value="PUBLIC">PUBLIC</option>
              <option value="PRIVATE">PRIVATE</option>
            </select>
          </div>

          <div>
            <label>Activity Type</label>
            <select value={filters.activityTypeId} onChange={(e) => handleFilterChange('activityTypeId', e.target.value)}>
              <option value="">All activity types</option>
              {activityTypes.map((type) => (
                <option key={type.id} value={type.id}>{type.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label>Page Size</label>
            <select value={filters.size} onChange={(e) => handleFilterChange('size', Number(e.target.value))}>
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        <div className="my-sessions-history-filter-actions">
          <button type="button" className="my-sessions-filter-clear" onClick={resetFilters}>
            Reset Filters
          </button>
        </div>
      </div>
    )}

    {loading ? (
      <p className="my-sessions-state">Loading your sessions...</p>
    ) : pageData.content?.length ? (
      <>
        <div className="my-sessions-list">
          {pageData.content.map((session) => {
            const type = activityTypes.find((entry) => entry.id === session.activityTypeId);
            const metricText = formatMetric(session);
            const isLive = !session.endedAt;
            const statusLabel = isLive ? 'Live' : 'Completed';
            const timelineLabel = isLive
              ? `Started ${formatInstant(session.startedAt)} · ongoing`
              : `${formatInstant(session.startedAt)} to ${formatInstant(session.endedAt)}`;

            return (
              <article key={session.id} className="my-session-item my-session-history-item">
                <div className="my-session-card-top">
                  <div className="my-session-card-title">
                    <p className="my-session-activity-name">{type?.name || 'Activity'}</p>
                    <p className="my-session-timeline">{timelineLabel}</p>
                  </div>
                  <span className={`my-session-status-badge ${isLive ? 'live' : 'completed'}`}>
                    {isLive && <span className="my-session-live-dot" aria-hidden="true" />}
                    {statusLabel}
                  </span>
                </div>

                {session.title && <p className="my-session-subtitle">{session.title}</p>}
                {session.description && <p className="my-session-note">{session.description}</p>}

                <div className="my-session-facts">
                  <div className="my-session-fact">
                    <span>Duration</span>
                    <strong className={isLive ? 'live' : 'done'}>{formatSessionDuration(session)}</strong>
                  </div>
                  <div className="my-session-fact">
                    <span>Visibility</span>
                    <strong className={`my-session-visibility my-session-visibility--${visibilityTone(session.visibility)}`}>
                      {formatVisibilityLabel(session.visibility)}
                    </strong>
                  </div>
                  {metricText && (
                    <div className="my-session-fact">
                      <span>Metric</span>
                      <strong>{metricText}</strong>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="my-sessions-pagination-row">
          <p className="my-sessions-pagination-meta">
            Showing {(pageData.number ?? 0) + 1} / {Math.max(pageData.totalPages || 1, 1)}
          </p>
          <div className="my-sessions-pagination-actions">
            <button
              type="button"
              className="my-sessions-page-button"
              disabled={(pageData.number ?? 0) <= 0}
              onClick={() => handleFilterChange('page', Math.max(0, (pageData.number ?? 0) - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              className="my-sessions-page-button"
              disabled={(pageData.number ?? 0) + 1 >= (pageData.totalPages || 0)}
              onClick={() => handleFilterChange('page', (pageData.number ?? 0) + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </>
    ) : (
      <p className="my-sessions-empty">No sessions match the current filters.</p>
    )}
  </section>
);

SessionHistory.propTypes = {
  activityTypes: PropTypes.any,
  activityTypesError: PropTypes.any,
  filters: PropTypes.any,
  formatInstant: PropTypes.func,
  formatMetric: PropTypes.func,
  formatSessionDuration: PropTypes.func,
  formatVisibilityLabel: PropTypes.func,
  handleFilterChange: PropTypes.func,
  historyFiltersOpen: PropTypes.any,
  loading: PropTypes.any,
  pageData: PropTypes.any,
  resetFilters: PropTypes.func,
  sessionsError: PropTypes.any,
  setHistoryFiltersOpen: PropTypes.func,
  visibilityTone: PropTypes.func,
};

export default SessionHistory;
