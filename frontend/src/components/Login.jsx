import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loginUser, setStoredUser } from '../lib/api';
import { beginKeycloakLogin, clearKeycloakSession, isKeycloakConfigured } from '../lib/oidc';
import AuthValueColumn from './AuthValueColumn';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [nativeSubmitting, setNativeSubmitting] = useState(false);
  const [oidcLoadingTarget, setOidcLoadingTarget] = useState('');
  const [oidcError, setOidcError] = useState('');
  const navigate = useNavigate();
  const oidcReady = isKeycloakConfigured();
  const passwordFormVisible = !oidcReady || showPasswordForm;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNativeSubmitting(true);
    try {
      const auth = await loginUser(email, password);
      clearKeycloakSession();
      setStoredUser(auth.user, auth.token);
      setError('');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setNativeSubmitting(false);
    }
  };

  const startKeycloakFlow = async (options, fallbackMessage) => {
    setOidcError('');
    setOidcLoadingTarget(options.idpHint ? 'google' : 'email');
    try {
      await beginKeycloakLogin(options);
    } catch (err) {
      setOidcError(err.message || fallbackMessage);
      setOidcLoadingTarget('');
    }
  };

  const handleGoogleLogin = async () => {
    await startKeycloakFlow(
      { context: 'login-google', idpHint: 'google' },
      'Could not start Google sign-in',
    );
  };

  const handleEmailLogin = async () => {
    await startKeycloakFlow(
      { context: 'login-email' },
      'Could not start email sign-in',
    );
  };

  return (
    <div className="auth-page auth-page--login">
      <section className="auth-login-split" aria-label="Login">
        <AuthValueColumn />

        <section className="auth-login-form-col">
          <header className="auth-card-head">
            <h1 className="auth-title">Welcome back</h1>
            <p className="auth-subtitle">Continue where you left off.</p>
          </header>

          {oidcReady && (
            <>
              <div className="auth-oidc-stack">
                <div className="auth-oidc-actions">
                  <button
                    type="button"
                    className="auth-primary-button auth-oidc-button"
                    onClick={() => { void handleGoogleLogin(); }}
                    disabled={nativeSubmitting || !!oidcLoadingTarget}
                  >
                    {oidcLoadingTarget === 'google' ? 'Opening Google...' : 'Continue with Google'}
                  </button>
                  <button
                    type="button"
                    className="auth-secondary-submit auth-oidc-button auth-oidc-email-button"
                    onClick={() => { void handleEmailLogin(); }}
                    disabled={nativeSubmitting || !!oidcLoadingTarget}
                  >
                    {oidcLoadingTarget === 'email' ? 'Opening sign-in...' : 'Continue with Email'}
                  </button>
                </div>
                <p className="auth-oidc-helper">Email opens our secure sign-in page.</p>
                {oidcError && <p className="message-error auth-error">{oidcError}</p>}
              </div>

              <div className="auth-password-toggle-row">
                <span>Signed up here with a password?</span>
                <button
                  type="button"
                  className="auth-password-toggle"
                  aria-expanded={showPasswordForm}
                  onClick={() => setShowPasswordForm((current) => !current)}
                >
                  {showPasswordForm ? 'Hide' : 'Use your password'}
                </button>
              </div>
            </>
          )}

          {passwordFormVisible && (
            <>
              {oidcReady && (
                <div className="auth-divider" aria-hidden="true">
                  <span>or</span>
                </div>
              )}

              {error && <p className="message-error auth-error">{error}</p>}

              <form className="auth-form auth-form--login" onSubmit={handleSubmit}>
                <div>
                  <label htmlFor="login-email">Email</label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="login-password">Password</label>
                  <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className={oidcReady ? 'auth-secondary-submit' : 'auth-primary-button'}
                  disabled={nativeSubmitting || !!oidcLoadingTarget}
                >
                  {nativeSubmitting ? 'Signing in...' : 'Log in'}
                </button>
              </form>
            </>
          )}

          <p className="auth-secondary-row">
            Don&apos;t have an account?
            {' '}
            <Link to="/signup" className="auth-secondary-link">Sign up</Link>
          </p>
        </section>
      </section>
    </div>
  );
};

export default Login;
