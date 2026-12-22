import PropTypes from 'prop-types';
import { imageSrc } from '../../lib/imageSrc';
import WeeklyTargetCard from './WeeklyTargetCard';

const HomeContextRail = ({
  activeDaysWidget,
  getInitial,
  homeMomentumStats,
  refreshKey,
  user,
}) => (
  <aside className="home-context-rail home-context-rail--secondary" aria-label="Profile and momentum">
    <article className="feed-side-card home-context-card home-context-card--compact">
      <p className="feed-side-kicker">Profile</p>
      <div className="feed-identity-row">
        {user.profileImage ? (
          <img src={imageSrc(user.profileImage)} alt="" className="feed-identity-avatar-image" aria-hidden="true" />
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

    <WeeklyTargetCard userId={user?.id} refreshKey={refreshKey} />

    <article className="feed-side-card home-context-card home-context-card--compact home-heatmap-card">
      <div className="home-heatmap-head">
        <p className="feed-side-kicker">Activity</p>
        <span className="home-heatmap-count">
          {activeDaysWidget.activeDaysCount} active day{activeDaysWidget.activeDaysCount === 1 ? '' : 's'}
        </span>
      </div>
      <div
        className="home-heatmap"
        role="img"
        aria-label={`${activeDaysWidget.activeDaysCount} active days in the last ${activeDaysWidget.weekCount} weeks`}
      >
        {activeDaysWidget.weeks.map((week) => (
          <div className="home-heatmap-week" key={week.key}>
            {week.days.map((day) => (
              <span
                key={day.key}
                title={day.tooltip}
                className={`home-heatmap-cell level-${day.level}${day.isToday ? ' is-today' : ''}${day.isFuture ? ' is-future' : ''}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="home-heatmap-foot">
        <span>Last {activeDaysWidget.weekCount} weeks</span>
        <span className="home-heatmap-scale" aria-hidden="true">
          Less
          <span className="home-heatmap-cell level-0" />
          <span className="home-heatmap-cell level-1" />
          <span className="home-heatmap-cell level-2" />
          <span className="home-heatmap-cell level-3" />
          More
        </span>
      </div>
    </article>
  </aside>
);

HomeContextRail.propTypes = {
  activeDaysWidget: PropTypes.any,
  getInitial: PropTypes.func,
  homeMomentumStats: PropTypes.any,
  refreshKey: PropTypes.any,
  user: PropTypes.any,
};

export default HomeContextRail;
