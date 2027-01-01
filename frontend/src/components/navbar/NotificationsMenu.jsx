import PropTypes from 'prop-types';
import PushToggle from './PushToggle';
import { formatRelativeFromNow, notificationDisplay } from '../../lib/notificationHelpers';

const badgeText = (count) => (count > 99 ? '99+' : String(count));

const NotificationsMenu = ({
  handleClearAll,
  handleMarkAllRead,
  handleNotificationClick,
  handleToggleNotifications,
  notifications,
  notificationsError,
  notificationsLoading,
  notificationsOpen,
  notificationsRef,
  unreadCount,
  userId,
}) => (
  <div className="nav-notifications" ref={notificationsRef}>
    <button
      type="button"
      className="nav-notification-button"
      onClick={handleToggleNotifications}
      aria-expanded={notificationsOpen}
      aria-haspopup="menu"
      aria-label={unreadCount > 0 ? `Open notifications, ${badgeText(unreadCount)} unread` : 'Open notifications'}
    >
      <span className="nav-notification-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path
            d="M15.8 17.5H8.2c-1 0-1.6-1.1-1-2l1-1.4V10a3.8 3.8 0 1 1 7.6 0v4.1l1 1.4c.6.9 0 2-1 2z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.2 18.5a1.8 1.8 0 0 0 3.6 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {unreadCount > 0 && (
        <span className="nav-notification-badge" aria-hidden="true">
          {badgeText(unreadCount)}
        </span>
      )}
    </button>
    {notificationsOpen && (
      <div className="nav-notifications-dropdown" role="menu">
        <div className="nav-notifications-head">
          <p>Notifications</p>
          <div className="nav-notifications-actions">
            <button
              type="button"
              className="nav-notifications-mark-all"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0}
            >
              Mark all read
            </button>
            <button
              type="button"
              className="nav-notifications-clear"
              onClick={handleClearAll}
              disabled={notifications.length === 0}
            >
              Clear
            </button>
          </div>
        </div>

        {notificationsError && <p className="nav-notifications-error">{notificationsError}</p>}
        {notificationsLoading && <p className="nav-notifications-empty">Loading...</p>}
        {!notificationsLoading && notifications.length === 0 && (
          <p className="nav-notifications-empty">No notifications yet.</p>
        )}

        {notifications.length > 0 && (
          <ul className="nav-notifications-list">
            {notifications.map((notification) => {
              const display = notificationDisplay(notification);
              return (
                <li key={notification.id}>
                  <button
                    type="button"
                    className={`nav-notification-item${notification.readAt ? '' : ' unread'}`}
                    onClick={() => handleNotificationClick(notification)}
                  >
                    {notification.actorProfileImage ? (
                      <img
                        src={notification.actorProfileImage}
                        alt=""
                        className="nav-notification-avatar-image"
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="nav-notification-avatar" aria-hidden="true">
                        {display.actorUsername.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="nav-notification-body">
                      <span className="nav-notification-message">
                        <span className="nav-notification-actor">{display.actorUsername}</span>{' '}
                        {display.message}
                      </span>
                      <span className="nav-notification-time">{formatRelativeFromNow(notification.createdAt)}</span>
                    </span>
                    {!notification.readAt && <span className="nav-notification-dot" aria-label="Unread" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <PushToggle userId={userId} />
      </div>
    )}
  </div>
);

NotificationsMenu.propTypes = {
  handleClearAll: PropTypes.func,
  handleMarkAllRead: PropTypes.func,
  handleNotificationClick: PropTypes.func,
  handleToggleNotifications: PropTypes.func,
  notifications: PropTypes.any,
  notificationsError: PropTypes.any,
  notificationsLoading: PropTypes.any,
  notificationsOpen: PropTypes.any,
  notificationsRef: PropTypes.shape({ current: PropTypes.any }),
  unreadCount: PropTypes.any,
  userId: PropTypes.string,
};

export default NotificationsMenu;
