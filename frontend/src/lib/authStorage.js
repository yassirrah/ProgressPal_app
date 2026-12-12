const USER_STORAGE_KEY = 'progresspal_user';
const AUTH_STORAGE_KEY = 'progresspal_auth';

function safeParse(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function readAuthState() {
  const auth = safeParse(localStorage.getItem(AUTH_STORAGE_KEY));
  if (auth && auth.user && auth.user.id) {
    return {
      user: auth.user,
      token: typeof auth.token === 'string' && auth.token.trim() ? auth.token.trim() : null,
    };
  }

  const legacyUser = safeParse(localStorage.getItem(USER_STORAGE_KEY));
  if (legacyUser && legacyUser.id) {
    return { user: legacyUser, token: null };
  }

  return null;
}

function persistAuthState(state) {
  if (!state || !state.user) {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('progresspal-auth-changed'));
    }
    return;
  }

  const normalized = {
    user: state.user,
    token: typeof state.token === 'string' && state.token.trim() ? state.token.trim() : null,
  };

  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(normalized));
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalized.user));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('progresspal-auth-changed'));
  }
}

export function authHeaders(userId) {
  const state = readAuthState();
  if (state?.token) {
    return { Authorization: `Bearer ${state.token}` };
  }

  const fallbackUserId = userId || state?.user?.id;
  if (fallbackUserId) {
    return { 'X-User-Id': fallbackUserId };
  }

  return {};
}

export function getStoredAuth() {
  return readAuthState();
}

export function getStoredAuthToken() {
  return readAuthState()?.token || null;
}

export function getStoredUser() {
  return readAuthState()?.user || null;
}

export function setStoredUser(user, token = null) {
  persistAuthState({ user, token });
}

export function setStoredAuthToken(token) {
  const state = readAuthState();
  if (!state?.user) return;
  persistAuthState({ user: state.user, token });
}

export function clearStoredUser() {
  persistAuthState(null);
}
