import { useState } from 'react';
import { Navigate } from 'react-router';
import { logout, savePreferences } from '../api/client.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import { PreferencesForm } from '../components/AccountForms.jsx';
import { Button, Card, LoadingState } from '../components/ui.jsx';

export default function AccountPage() {
  const { user, status, setUser, retry } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [signedOut, setSignedOut] = useState(false);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (failure) {
      if (failure.status === 401) setUser(null);
      setError(failure.status ? failure.message : 'Unable to reach OutThere. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (status === 'guest') return <Navigate replace to="/login" state={{ signedOut, returnTo: '/account' }} />;

  return (
    <section className="ot-container account-layout" aria-labelledby="account-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 id="account-title" className="section-title">Your account</h1>
          {user && <p className="mt-2 break-all text-muted">{user.name} · {user.email}</p>}
        </div>
        {user && (
          <Button variant="outline" disabled={busy} onClick={() => run(async () => {
            await logout();
            setSignedOut(true);
            setUser(null);
          })}>Sign out</Button>
        )}
      </div>
      {status === 'loading' && <LoadingState>Loading your account…</LoadingState>}
      {status === 'error' && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <p className="feedback feedback--error" role="alert">Unable to load your account.</p>
          <Button variant="outline" onClick={retry}>Try again</Button>
        </div>
      )}
      {user && (
        <Card className="mt-6 px-5 py-6 sm:px-8 sm:py-8">
          <h2 className="mb-4 text-2xl text-forest">Adventure preferences</h2>
          {error && <p className="feedback feedback--error mb-4" role="alert">{error}</p>}
          {notice && <p className="feedback mb-4" role="status">{notice}</p>}
          <PreferencesForm key={user.updatedAt} user={user} busy={busy} onSubmit={(fields) => {
            if (!Object.keys(fields).length) {
              setError('');
              setNotice('No preference changes to save.');
              return;
            }
            run(async () => {
              const { user: profile } = await savePreferences(fields);
              setUser(profile);
              setNotice('Preferences saved.');
            });
          }} />
        </Card>
      )}
    </section>
  );
}
