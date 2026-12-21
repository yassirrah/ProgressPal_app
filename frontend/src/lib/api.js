// Public API surface for the frontend. Implementation lives in apiClient.js,
// authStorage.js and endpoints/*.js; components keep importing from './lib/api'.
export {
  getStoredAuth,
  getStoredAuthToken,
  getStoredUser,
  setStoredUser,
  setStoredAuthToken,
  clearStoredUser,
} from './authStorage';
export * from './endpoints/account';
export * from './endpoints/feed';
export * from './endpoints/activityTypes';
export * from './endpoints/sessions';
export * from './endpoints/friends';
export * from './endpoints/notifications';
export * from './endpoints/social';
export * from './endpoints/challenges';
export * from './endpoints/plans';
