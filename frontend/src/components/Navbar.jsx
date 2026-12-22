import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import BrandMark from './navbar/BrandMark';
import {
  clearStoredUser,
  getActivityTypes,
  getMyNotifications,
  getMySessions,
  getStoredUser,
  getUnreadNotificationsCount,
  clearMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  searchUsersByUsername,
} from '../lib/api';
import { disablePushOnThisDevice } from '../lib/push';
import {
  clearKeycloakSession,
  getKeycloakLogoutUrl,
  getStoredKeycloakSession,
  hasStoredKeycloakSession,
} from '../lib/oidc';
import { notificationPath } from '../lib/notificationHelpers';
import NavSearch from './navbar/NavSearch';
import NotificationsMenu from './navbar/NotificationsMenu';
import UserMenu from './navbar/UserMenu';
import '../styles/nav-menus.css';

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState(getStoredUser());
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const menuRef = useRef(null);
  const notificationsRef = useRef(null);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const syncUser = () => setUser(getStoredUser());
    window.addEventListener('storage', syncUser);
    window.addEventListener('progresspal-auth-changed', syncUser);
    return () => {
      window.removeEventListener('storage', syncUser);
      window.removeEventListener('progresspal-auth-changed', syncUser);
    };
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!user?.id) {
      setUnreadCount(0);
      return;
    }
    try {
      const summary = await getUnreadNotificationsCount(user.id, { initiator: 'Navbar:unreadCount' });
      setUnreadCount(Number(summary?.unreadCount || 0));
    } catch {
      // Keep current badge value on transient failures.
    }
  }, [user]);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) {
      setNotifications([]);
      setNotificationsError('');
      return;
    }

    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const page = await getMyNotifications(user.id, 0, 12);
      setNotifications(Array.isArray(page?.content) ? page.content : []);
    } catch (err) {
      setNotificationsError(err.message || 'Failed to load notifications');
    } finally {
      setNotificationsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!menuOpen && !notificationsOpen && !searchOpen) return undefined;

    const handlePointerDown = (event) => {
      const inMenu = menuRef.current?.contains(event.target);
      const inNotifications = notificationsRef.current?.contains(event.target);
      const inSearch = searchRef.current?.contains(event.target);
      if (inMenu || inNotifications || inSearch) return;
      setMenuOpen(false);
      setNotificationsOpen(false);
      setSearchOpen(false);
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setNotificationsOpen(false);
        setSearchOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen, notificationsOpen, searchOpen]);

  useEffect(() => {
    setMobileNavOpen(false);
    setMenuOpen(false);
    setNotificationsOpen(false);
    setSearchOpen(false);
    setSearchQuery('');
    setSearchError('');
    setSearchResults([]);
    setSearchLoading(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!user?.id) {
      setNotifications([]);
      setNotificationsError('');
      setUnreadCount(0);
      return undefined;
    }

    void refreshUnreadCount();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshUnreadCount();
      }
    }, 15000);

    const handleFocus = () => {
      void refreshUnreadCount();
    };

    window.addEventListener('focus', handleFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [user, refreshUnreadCount]);

  useEffect(() => {
    if (!notificationsOpen) return;
    void loadNotifications();
  }, [notificationsOpen, loadNotifications]);

  const handleLogout = async () => {
    setMenuOpen(false);
    setNotificationsOpen(false);
    setSearchOpen(false);
    setMobileNavOpen(false);
    const keycloakSession = hasStoredKeycloakSession() ? getStoredKeycloakSession() : null;
    const keycloakLogoutUrl = keycloakSession ? getKeycloakLogoutUrl(keycloakSession) : null;
    clearStoredUser();
    clearKeycloakSession();
    if (keycloakLogoutUrl) {
      // Leaving the page would cut the sign-out cleanup off, so give it a moment first.
      await Promise.race([disablePushOnThisDevice(), new Promise((resolve) => { setTimeout(resolve, 2000); })]);
      window.location.assign(keycloakLogoutUrl);
      return;
    }
    navigate('/login');
  };

  const handleToggleNotifications = () => {
    setMenuOpen(false);
    setSearchOpen(false);
    setNotificationsOpen((prev) => !prev);
  };

  const handleToggleSearch = () => {
    setMenuOpen(false);
    setNotificationsOpen(false);
    setSearchOpen((prev) => !prev);
  };

  const handleNotificationClick = async (notification) => {
    if (!notification) return;

    if (!notification.readAt && user?.id) {
      try {
        const updated = await markNotificationRead(user.id, notification.id);
        setNotifications((prev) => prev.map((entry) => (
          entry.id === notification.id
            ? { ...entry, readAt: updated.readAt || new Date().toISOString() }
            : entry
        )));
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch (err) {
        setNotificationsError(err.message || 'Failed to mark notification as read');
      }
    }

    setNotificationsOpen(false);
    navigate(notificationPath(notification));
  };

  const handleMarkAllRead = async () => {
    if (!user?.id || unreadCount === 0) return;
    try {
      await markAllNotificationsRead(user.id);
      const nowIso = new Date().toISOString();
      setNotifications((prev) => prev.map((entry) => ({
        ...entry,
        readAt: entry.readAt || nowIso,
      })));
      setUnreadCount(0);
      setNotificationsError('');
    } catch (err) {
      setNotificationsError(err.message || 'Failed to mark all notifications as read');
    }
  };

  const handleClearAll = async () => {
    if (!user?.id || notifications.length === 0) return;
    const confirmed = window.confirm('Clear all notifications? This cannot be undone.');
    if (!confirmed) return;

    try {
      await clearMyNotifications(user.id);
      setNotifications([]);
      setUnreadCount(0);
      setNotificationsError('');
    } catch (err) {
      setNotificationsError(err.message || 'Failed to clear notifications');
    }
  };

  const navLinkClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;
  const userInitial = (user?.username || '?').trim().charAt(0).toUpperCase() || '?';
  const closeMobileNav = () => setMobileNavOpen(false);
  const isLoginRoute = location.pathname === '/login';
  const isSignupRoute = location.pathname === '/signup';
  const isCallbackRoute = location.pathname === '/auth/callback';
  const searchTargets = useMemo(() => {
    const baseTargets = [
      { id: 'home', label: 'Home', hint: 'Live and start session', path: '/', category: 'Page' },
      { id: 'my-sessions', label: 'My Sessions', hint: 'Browse your session history', path: '/my-sessions', category: 'Sessions' },
      { id: 'activity-types', label: 'Activity Types', hint: 'Manage focus activities', path: '/activity-types', category: 'Activity Types' },
      { id: 'feed', label: 'Feed', hint: 'Community sessions and updates', path: '/feed', category: 'Sessions' },
      { id: 'friends', label: 'Friends', hint: 'Search users and manage friends', path: '/friends', category: 'People' },
      { id: 'plans', label: 'Plans', hint: 'Schedule sessions with friends', path: '/plans', category: 'People' },
      { id: 'challenges', label: 'Challenges', hint: 'Compete with friends on focus time', path: '/challenges', category: 'People' },
    ];

    if (user) {
      baseTargets.push({
        id: 'account',
        label: 'Account Settings',
        hint: 'Profile, preferences, and account details',
        path: '/account',
        category: 'Profile',
      });
    }

    return baseTargets;
  }, [user]);

  useEffect(() => {
    if (!searchOpen) return undefined;

    const query = searchQuery.trim();
    const normalizedQuery = query.toLowerCase();
    if (normalizedQuery.length < 2) {
      setSearchResults([]);
      setSearchError('');
      setSearchLoading(false);
      return undefined;
    }

    let cancelled = false;
    const timeoutId = window.setTimeout(async () => {
      try {
        setSearchLoading(true);
        setSearchError('');

        const [users, activityTypes, mySessionsPage] = await Promise.all([
          searchUsersByUsername(query, user?.id).catch(() => []),
          user?.id ? getActivityTypes(user.id, 'ALL').catch(() => []) : Promise.resolve([]),
          user?.id ? getMySessions(user.id, { page: 0, size: 40, status: 'ALL' }).catch(() => ({ content: [] })) : Promise.resolve({ content: [] }),
        ]);

        if (cancelled) return;

        const userResults = (users || [])
          .filter((candidate) => candidate?.id)
          .slice(0, 4)
          .map((candidate) => ({
            id: `user-${candidate.id}`,
            label: candidate.username || 'User',
            hint: candidate.bio || 'View profile',
            path: `/users/${candidate.id}/profile`,
            category: 'User',
          }));

        const matchingActivityTypes = (activityTypes || [])
          .filter((type) => (type?.name || '').toLowerCase().includes(normalizedQuery))
          .slice(0, 3);

        const activityResults = matchingActivityTypes.map((type) => ({
          id: `activity-${type.id}`,
          label: type.name || 'Activity type',
          hint: type.custom ? 'Custom activity type' : 'Default activity type',
          path: '/activity-types',
          category: 'Activity',
        }));

        const activityTypeMap = new Map((activityTypes || []).map((type) => [type.id, type]));
        const sessions = Array.isArray(mySessionsPage?.content) ? mySessionsPage.content : [];
        const matchingSessions = sessions
          .filter((session) => {
            const activityTypeName = activityTypeMap.get(session.activityTypeId)?.name || '';
            const content = [
              session?.title || '',
              session?.description || '',
              activityTypeName,
            ].join(' ').toLowerCase();
            return content.includes(normalizedQuery);
          })
          .slice(0, 3);

        const sessionResults = matchingSessions.map((session) => {
          const activityTypeName = activityTypeMap.get(session.activityTypeId)?.name || 'Session';
          const sessionLabel = (session?.title || '').trim() || `${activityTypeName} session`;
          const startedAtLabel = session?.startedAt
            ? new Date(session.startedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })
            : null;
          const visibilityLabel = session?.visibility
            ? `${session.visibility.charAt(0)}${session.visibility.slice(1).toLowerCase()}`
            : null;
          const hintParts = [activityTypeName, visibilityLabel, startedAtLabel].filter(Boolean);
          return {
            id: `session-${session.id}`,
            label: sessionLabel,
            hint: hintParts.join(' • ') || 'Open My Sessions',
            path: '/my-sessions',
            category: 'Session',
          };
        });

        setSearchResults([
          ...userResults,
          ...activityResults,
          ...sessionResults,
        ]);
      } catch (err) {
        if (!cancelled) {
          setSearchError(err?.message || 'Failed to search');
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [searchOpen, searchQuery, user?.id]);

  const filteredSearchTargets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const quickTargets = !query
      ? searchTargets.slice(0, 6)
      : searchTargets
        .filter((target) => (
          target.label.toLowerCase().includes(query)
          || target.hint.toLowerCase().includes(query)
          || target.category.toLowerCase().includes(query)
        ))
        .slice(0, 6);

    if (query.length < 2) return quickTargets;
    if (searchResults.length === 0) return quickTargets;

    const merged = [...searchResults];
    quickTargets.forEach((target) => {
      const exists = merged.some((entry) => entry.path === target.path && entry.label === target.label);
      if (!exists) merged.push(target);
    });
    return merged.slice(0, 10);
  }, [searchQuery, searchTargets, searchResults]);

  const searchHintLabel = useMemo(() => {
    const query = searchQuery.trim();
    if (!query) return 'Quick links';
    if (query.length < 2) return 'Type at least 2 characters';
    return 'Results';
  }, [searchQuery]);

  const fallbackSearchTargets = useMemo(() => (
    searchTargets
      .filter((target) => (
        target.label.toLowerCase().includes('friends')
        || target.label.toLowerCase().includes('activity')
        || target.label.toLowerCase().includes('sessions')
      ))
      .slice(0, 3)
  ), [searchTargets]);

  const handleSearchSelect = (path) => {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchError('');
    setSearchResults([]);
    navigate(path);
  };

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
  }, [searchOpen]);

  if (isLoginRoute || isSignupRoute || isCallbackRoute) {
    return (
      <nav>
        <div className="nav-inner nav-inner--auth">
          <div className="nav-zone nav-zone-left">
            <Link to="/" className="brand-link" aria-label="ProgressPal home">
              <BrandMark />
            </Link>
          </div>
          <div className="nav-zone nav-zone-right">
            {isLoginRoute ? (
              <Link to="/signup" className="nav-auth-signup-link">Sign Up</Link>
            ) : isSignupRoute ? (
              <Link to="/login" className="nav-auth-login-link">Login</Link>
            ) : null}
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav>
      <div className="nav-inner">
        <div className="nav-zone nav-zone-left">
          <Link to="/" className="brand-link" aria-label="ProgressPal home">
            <BrandMark />
          </Link>
        </div>

        <button
          type="button"
          className="nav-mobile-toggle"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          aria-expanded={mobileNavOpen}
          aria-controls="main-nav-links"
          aria-label="Toggle navigation"
        >
          {mobileNavOpen ? '✕' : '☰'}
        </button>

        <div id="main-nav-links" className={`nav-links${mobileNavOpen ? ' open' : ''}`}>
          <NavLink to="/" end className={navLinkClass} onClick={closeMobileNav}>Home</NavLink>
          <NavLink to="/my-sessions" className={navLinkClass} onClick={closeMobileNav}>My Sessions</NavLink>
          <NavLink to="/activity-types" className={navLinkClass} onClick={closeMobileNav}>Activity Types</NavLink>
          <NavLink to="/feed" className={navLinkClass} onClick={closeMobileNav}>Feed</NavLink>
          <NavLink to="/friends" className={navLinkClass} onClick={closeMobileNav}>Friends</NavLink>
          <NavLink to="/challenges" className={navLinkClass} onClick={closeMobileNav}>Challenges</NavLink>
          <NavLink to="/plans" className={navLinkClass} onClick={closeMobileNav}>Plans</NavLink>
          {!user && (
            <>
              <NavLink to="/login" className={navLinkClass} onClick={closeMobileNav}>Login</NavLink>
              <NavLink to="/signup" className={navLinkClass} onClick={closeMobileNav}>Sign Up</NavLink>
            </>
          )}
        </div>

        {user ? (
          <div className="nav-zone nav-zone-right nav-user-actions">
            <NavSearch
              fallbackSearchTargets={fallbackSearchTargets}
              filteredSearchTargets={filteredSearchTargets}
              handleSearchSelect={handleSearchSelect}
              handleToggleSearch={handleToggleSearch}
              searchError={searchError}
              searchHintLabel={searchHintLabel}
              searchInputRef={searchInputRef}
              searchLoading={searchLoading}
              searchOpen={searchOpen}
              searchQuery={searchQuery}
              searchRef={searchRef}
              setSearchQuery={setSearchQuery}
            />

            <NotificationsMenu
              handleClearAll={handleClearAll}
              handleMarkAllRead={handleMarkAllRead}
              handleNotificationClick={handleNotificationClick}
              handleToggleNotifications={handleToggleNotifications}
              notifications={notifications}
              notificationsError={notificationsError}
              notificationsLoading={notificationsLoading}
              notificationsOpen={notificationsOpen}
              notificationsRef={notificationsRef}
              unreadCount={unreadCount}
              userId={user?.id}
            />

            <UserMenu
              handleLogout={handleLogout}
              menuOpen={menuOpen}
              menuRef={menuRef}
              setMenuOpen={setMenuOpen}
              setNotificationsOpen={setNotificationsOpen}
              setSearchOpen={setSearchOpen}
              user={user}
              userInitial={userInitial}
            />
          </div>
        ) : (
          <div className="nav-zone nav-zone-right" />
        )}
      </div>
    </nav>
  );
};

export default Navbar;
