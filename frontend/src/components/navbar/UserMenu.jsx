import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';

const UserMenu = ({
  handleLogout,
  menuOpen,
  menuRef,
  setMenuOpen,
  setNotificationsOpen,
  setSearchOpen,
  user,
  userInitial,
}) => (
  <div className="nav-user-menu" ref={menuRef}>
    <button
      type="button"
      className="nav-user-chip nav-user-chip-button"
      title={user.username}
      onClick={() => {
        setNotificationsOpen(false);
        setSearchOpen(false);
        setMenuOpen((prev) => !prev);
      }}
      aria-expanded={menuOpen}
      aria-haspopup="menu"
    >
      <span className="nav-user-avatar" aria-hidden="true">{userInitial}</span>
      <span className="nav-user-name">{user.username}</span>
      <span className="nav-user-caret" aria-hidden="true">{menuOpen ? '▴' : '▾'}</span>
    </button>
    {menuOpen && (
      <div className="nav-user-dropdown" role="menu">
        <Link
          to="/account"
          className="nav-user-dropdown-item"
          role="menuitem"
          onClick={() => setMenuOpen(false)}
        >
          Account settings
        </Link>
        <button
          type="button"
          className="nav-user-dropdown-item nav-user-dropdown-button"
          role="menuitem"
          onClick={handleLogout}
        >
          Logout
        </button>
      </div>
    )}
  </div>
);

UserMenu.propTypes = {
  handleLogout: PropTypes.func,
  menuOpen: PropTypes.any,
  menuRef: PropTypes.shape({ current: PropTypes.any }),
  setMenuOpen: PropTypes.func,
  setNotificationsOpen: PropTypes.func,
  setSearchOpen: PropTypes.func,
  user: PropTypes.any,
  userInitial: PropTypes.any,
};

export default UserMenu;
