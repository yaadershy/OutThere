import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { submitCredentials } from '../api/client.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import { CredentialsForm } from '../components/AccountForms.jsx';
import { Card, LoadingState } from '../components/ui.jsx';

export default function AuthPage({ mode }) {
  const { user, status, setUser } = useAuth();
  const { state } = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const registering = mode === 'register';
  const returnTo = ['/account', '/dashboard', '/journal', '/passport'].includes(state?.returnTo) ? state.returnTo : '/discover';

  async function submit(fields) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { user: profile } = await submitCredentials(mode, fields);
      setUser(profile);
    } catch (failure) {
      setError(failure.status ? failure.message : 'Unable to reach OutThere. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (user) return <Navigate replace to={returnTo} />;

  return (
    <section className="ot-container auth-layout" aria-labelledby="auth-title">
      <Card className="auth-card px-6 py-8 sm:px-9 sm:py-10">
        <h1 id="auth-title" className="text-[clamp(2.1rem,5vw,3.2rem)] leading-[1.05] text-forest">
          {registering ? 'Create your account' : 'Log in to OutThere'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          {registering ? 'Create a place to keep your adventure preferences.' : 'Sign in to view and update your adventure preferences.'}
        </p>
        <div className="mt-6 grid gap-4">
          {state?.signedOut && <p className="feedback" role="status">You’re signed out.</p>}
          {error && <p className="feedback feedback--error" role="alert">{error}</p>}
          {status === 'loading' ? <LoadingState>Checking your session…</LoadingState> : (
            <CredentialsForm mode={mode} busy={busy} onSubmit={submit} />
          )}
        </div>
        <p className="mt-6 border-t border-line pt-5 text-sm text-muted">
          {registering ? 'Already have an account? ' : 'New to OutThere? '}
          <Link className="font-semibold text-forest underline underline-offset-4"
            to={registering ? '/login' : '/register'} state={{ returnTo }}>
            {registering ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </Card>
      <figure className="auth-art" aria-hidden="true">
        <img src="/images/western-ghats.webp" alt="" width="1200" height="900" />
      </figure>
    </section>
  );
}
