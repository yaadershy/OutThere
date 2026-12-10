import { Compass, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router';
import { acceptQuest, requestQuest } from '../api/client.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import QuestPreferencesForm, { initialQuestPreferences } from '../components/discovery/QuestPreferencesForm.jsx';
import QuestTicket from '../components/discovery/QuestTicket.jsx';
import { Button, Card, LoadingState } from '../components/ui.jsx';

const pendingMessages = {
  recommend: 'Looking for a quest…',
  reroll: 'Looking for another quest…',
  accept: 'Accepting your quest…',
};

function DiscoveryExperience({ user, onSessionExpired }) {
  const [draft, setDraft] = useState(() => initialQuestPreferences(user));
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  const operation = useRef(null);
  const formHeading = useRef(null);
  const resultPanel = useRef(null);
  const errorMessage = useRef(null);

  useEffect(() => () => operation.current?.abort(), []);

  useEffect(() => {
    if (error) errorMessage.current?.focus();
    else if (result) resultPanel.current?.focus();
  }, [result, error]);

  function changePreference(name, value) {
    setDraft((previous) => ({ ...previous, [name]: value }));
    setError('');
    setResult(null);
  }

  async function run(kind, request, onSuccess) {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setPending(kind);
    setError('');

    try {
      const data = await request(controller.signal);
      if (!controller.signal.aborted) onSuccess(data);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure.status === 401) onSessionExpired();
      else setError(failure.status ? failure.message : 'Unable to reach OutThere. Try again.');
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        if (!controller.signal.aborted) setPending(null);
      }
    }
  }

  function recommend(preferences, reroll = false) {
    return run(reroll ? 'reroll' : 'recommend',
      (signal) => requestQuest(preferences, { reroll, signal }),
      ({ quest }) => setResult({ quest, preferences, adventure: null }));
  }

  function submit(event) {
    event.preventDefault();
    recommend({
      ...draft,
      availableMinutes: Number(draft.availableMinutes),
      maxBudgetInr: Number(draft.maxBudgetInr),
    });
  }

  function modifyPreferences() {
    formHeading.current?.focus();
  }

  return (
    <section className="ot-container discovery-layout" aria-labelledby="discover-title">
      <div className="mb-7 sm:mb-9">
        <h1 id="discover-title" className="section-title">Find your next side quest.</h1>
        <p className="mt-3 max-w-xl leading-7 text-muted">Tell us what fits your day. We’ll find a real-world adventure for you to try.</p>
      </div>

      <div className="discovery-columns">
        <QuestPreferencesForm values={draft} busy={Boolean(pending)} headingRef={formHeading}
          onChange={changePreference} onSubmit={submit} />

        <section ref={resultPanel} tabIndex={-1} aria-label="Quest recommendation" className="min-w-0 space-y-3">
          {error && <p ref={errorMessage} tabIndex={-1} className="feedback feedback--error" role="alert">{error}</p>}
          {pending && <LoadingState>{pendingMessages[pending]}</LoadingState>}
          {result?.quest ? (
            <QuestTicket quest={result.quest} adventure={result.adventure} busy={Boolean(pending)}
              onAccept={() => run('accept',
                (signal) => acceptQuest(result.quest._id, { signal }),
                ({ adventure }) => setResult({ ...result, adventure }))}
              onReroll={() => recommend(result.preferences, true)}
              onModify={modifyPreferences} />
          ) : (
            <Card className="quest-placeholder">
              <div className="quest-placeholder-icon">
                {result ? <Search aria-hidden="true" size={38} strokeWidth={1.25} /> : <Compass aria-hidden="true" size={48} strokeWidth={1.2} />}
              </div>
              <h2 className="mt-5 text-2xl text-forest">{result ? 'No quest fits yet' : 'Your adventure ticket'}</h2>
              {!pending && (
                <p className="mt-2 max-w-xs text-sm leading-6 text-muted">
                  {result ? 'No available quests match these preferences. Change a preference and try again.'
                    : 'Your recommendation will appear here once you choose Surprise me.'}
                </p>
              )}
              {result && (
                <Button className="mt-4" variant="outline" disabled={Boolean(pending)} onClick={modifyPreferences}>
                  Modify preferences
                </Button>
              )}
            </Card>
          )}
        </section>
      </div>
    </section>
  );
}

export default function DiscoverPage() {
  const { user, status, setUser, retry } = useAuth();

  if (status === 'guest') return <Navigate replace to="/login" state={{ returnTo: '/discover' }} />;
  if (user) return <DiscoveryExperience key={user.id} user={user} onSessionExpired={() => setUser(null)} />;

  return (
    <section className="ot-container discovery-layout" aria-labelledby="discover-title">
      <h1 id="discover-title" className="section-title">Find your next side quest.</h1>
      {status === 'loading' ? <LoadingState>Checking your session…</LoadingState> : (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <p className="feedback feedback--error" role="alert">Unable to check your session.</p>
          <Button variant="outline" onClick={retry}>Try again</Button>
        </div>
      )}
    </section>
  );
}
