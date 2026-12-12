import axios from 'axios';
import { clearStoredUser } from './authStorage';
import { clearKeycloakSession } from './oidc';
import { attachDevRequestTelemetry } from './requestTelemetry';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';
const AUTH_ROUTE_PATHS = new Set(['/login', '/signup', '/auth/callback']);

let unauthorizedRedirectInFlight = false;

export const client = axios.create({
  baseURL: API_BASE_URL,
});

attachDevRequestTelemetry(client);

export function withAuditConfig(config = {}, options = {}) {
  if (!options?.initiator) return config;
  return {
    ...config,
    progresspalInitiator: options.initiator,
  };
}

function shouldRedirectUnauthorized() {
  if (typeof window === 'undefined') return false;
  return !AUTH_ROUTE_PATHS.has(window.location.pathname);
}

function attachUnauthorizedRedirect() {
  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (
        error?.response?.status === 401
        && shouldRedirectUnauthorized()
        && !unauthorizedRedirectInFlight
      ) {
        unauthorizedRedirectInFlight = true;
        clearKeycloakSession();
        clearStoredUser();
        window.location.replace('/login');
      }
      return Promise.reject(error);
    },
  );
}

export function toErrorMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

attachUnauthorizedRedirect();
