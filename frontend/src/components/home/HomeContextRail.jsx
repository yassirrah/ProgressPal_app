import PropTypes from 'prop-types';

const HomeContextRail = ({
  activeDaysWidget,
  getInitial,
  homeMomentumStats,
  user,
}) => (
  <aside className="home-context-rail home-context-rail--secondary" aria-label="Profile and momentum">
    <article className="feed-side-card home-context-card home-context-card--compact">
      <p className="feed-side-kicker">Profile</p>
      <div className="feed-identity-row">
        {user.profileImage ? (
          <img src={user.profileImage} alt="" className="feed-identity-avatar-image" aria-hidden="true" />
        ) : (
          <span className="feed-identity-avatar" aria-hidden="true">{getInitial(user.username)}</span>
        )}
        <div className="feed-identity-text">
          <p className="feed-identity-name">{user.username || 'User'}</p>
          <p className="feed-side-muted">Ready for your next focus block.</p>
        </div>
      </div>
      {!!user.bio?.trim() && <p className="feed-identity-bio">{user.bio.trim()}</p>}
    </article>

    <article className="feed-side-card home-context-card home-context-card--compact">
      <p className="feed-side-kicker">Momentum</p>
      <p className="feed-momentum-main">{homeMomentumStats.streak} day streak</p>
      <p className="feed-side-muted">Active on {homeMomentumStats.activeDaysLast7} of the last 7 days</p>
      <p className={`feed-momentum-trend ${homeMomentumStats.trendTone}`}>{homeMomentumStats.trendText}</p>
    </article>

    <article className="feed-side-card home-context-card home-context-card--compact home-active-days-card">
      <div className="home-active-days-head">
        <p className="feed-side-kicker">Active days</p>
        <span className="home-active-days-month">{activeDaysWidget.monthLabel}</span>
      </div>
      <div className="home-active-days-weekdays" aria-hidden="true">
        <span>S</span>
        <span>M</span>
        <span>T</span>
        <span>W</span>
        <span>T</span>
        <span>F</span>
        <span>S</span>
      </div>
      <div className="home-active-days-grid" role="grid" aria-label="Active days this month">
        {activeDaysWidget.cells.map((cell) => (
          cell.isEmpty ? (
            <span key={cell.key} className="home-active-day-cell home-active-day-cell--empty" aria-hidden="true" />
          ) : (
            <span
              key={cell.key}
              role="gridcell"
              title={cell.tooltip}
              className={`home-active-day-cell${cell.intensity !== 'none' ? ` is-${cell.intensity}` : ''}${cell.isToday ? ' is-today' : ''}`}
            >
              {cell.day}
            </span>
          )
        ))}
      </div>
      <div className="home-active-days-legend" aria-label="Active day legend">
        <div className="home-active-days-legend-items">
          <span className="home-active-days-legend-item">
            <span className="home-active-days-swatch is-low" aria-hidden="true" />
            <span>1 session</span>
          </span>
          <span className="home-active-days-legend-item">
            <span className="home-active-days-swatch is-high" aria-hidden="true" />
            <span>2+ sessions</span>
          </span>
          <span className="home-active-days-legend-item">
            <span className="home-active-days-swatch is-today" aria-hidden="true" />
            <span>today</span>
          </span>
        </div>
        <span className="home-active-days-count">
          {activeDaysWidget.activeDaysCount} day{activeDaysWidget.activeDaysCount === 1 ? '' : 's'}
        </span>
      </div>
    </article>
  </aside>
);

HomeContextRail.propTypes = {
  activeDaysWidget: PropTypes.any,
  getInitial: PropTypes.func,
  homeMomentumStats: PropTypes.any,
  user: PropTypes.any,
};

export default HomeContextRail;
