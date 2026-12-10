import { ArrowRight, Award, BookOpen, Compass, Sparkles } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { abandonAdventure, completeAdventure, getActiveAdventures, getAdventureJournal, getAdventureProgress } from '../api/client.js';
import {
  AdventureDate, AdventureHeading, AdventurePage, EmptyAdventures, PageControls, RetryMessage,
} from '../components/adventures/AdventureUI.jsx';
import { useAdventureData, useAdventureMutation } from '../components/adventures/useAdventureRequests.js';
import { Button, ButtonLink, Card, LoadingState } from '../components/ui.jsx';
import { categoryLabel } from '../content/questPreferences.js';

function ActiveCard({ adventure, busy, onComplete, onAbandon }) {
  const [confirm, setConfirm] = useState(false);
  const abandonButton = useRef(null);
  return (
    <Card as="article" className="postcard-entry p-5 sm:p-6">
      <AdventureHeading adventure={adventure} date="acceptedAt" />
      {adventure.questDetails?.description && <p className="mt-3 text-sm leading-6 text-muted">{adventure.questDetails.description}</p>}
      {adventure.questDetails?.safetyNotes && <p className="mt-2 text-sm leading-6"><strong>Safety:</strong> {adventure.questDetails.safetyNotes}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {confirm ? (
          <div className="w-full border-t border-line pt-3" role="group" aria-label="Confirm abandonment">
            <p className="text-sm">Abandon this adventure? It will leave your active list.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="outline" autoFocus disabled={busy} onClick={() => {
                setConfirm(false);
                requestAnimationFrame(() => abandonButton.current?.focus());
              }}>Keep adventure</Button>
              <Button disabled={busy} onClick={onAbandon}>Abandon adventure</Button>
            </div>
          </div>
        ) : (
          <>
            <Button disabled={busy} onClick={onComplete}>Complete quest</Button>
            <Button ref={abandonButton} variant="text" disabled={busy} onClick={() => setConfirm(true)}>Abandon quest</Button>
          </>
        )}
      </div>
    </Card>
  );
}

function Dashboard({ user }) {
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const activeHeading = useRef(null);
  const active = useAdventureData(useCallback((signal) => getActiveAdventures({ page, limit: 4, signal }), [page]));
  const summary = useAdventureData(useCallback(async (signal) => {
    const [progress, recent] = await Promise.all([
      getAdventureProgress({ signal }), getAdventureJournal({ limit: 3, signal }),
    ]);
    return { progress, recent: recent.adventures };
  }, []));
  const mutation = useAdventureMutation();

  function refresh() {
    activeHeading.current?.focus();
    if (page > 1 && active.data?.adventures.length === 1) setPage(page - 1);
    else active.reload();
    summary.reload();
  }

  function finish(adventure, action) {
    setNotice('');
    const change = action === 'complete' ? completeAdventure : abandonAdventure;
    mutation.run((signal) => change(adventure._id, { signal }), ({ adventure: updated }) => {
      setNotice(action === 'complete' ? `Quest completed. ${updated.awardedXp} XP earned.` : 'Adventure abandoned.');
      refresh();
    }, refresh);
  }

  const name = user.name.trim().split(/\s+/)[0];
  return (
    <section className="ot-container adventure-page">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow text-rust">Your adventures</p>
          <h1 className="section-title mt-2 break-words">Hello, {name}.</h1>
        </div>
        <ButtonLink to="/discover"><Compass aria-hidden="true" size={18} /> Discover a quest</ButtonLink>
      </header>

      <div className="mt-6">
        {summary.loading && <LoadingState>Loading your progress…</LoadingState>}
        {summary.error && <RetryMessage error={summary.error} onRetry={summary.reload} />}
        {summary.data && (
          <dl className="grid gap-3 sm:grid-cols-2">
            <Card className="relative p-4 pl-[4.6rem] sm:p-5 sm:pl-20">
              <dt className="text-sm font-medium text-muted">
                <span className="category-icon tone-green absolute top-4 left-4 sm:top-5 sm:left-5"><Award aria-hidden="true" size={21} /></span>
                Completed adventures
              </dt>
              <dd className="font-editorial text-3xl text-forest">{summary.data.progress.totalCompleted}</dd>
            </Card>
            <Card className="relative p-4 pl-[4.6rem] sm:p-5 sm:pl-20">
              <dt className="text-sm font-medium text-muted">
                <span className="category-icon tone-gold absolute top-4 left-4 sm:top-5 sm:left-5"><Sparkles aria-hidden="true" size={21} /></span>
                Total earned XP
              </dt>
              <dd className="font-editorial text-3xl text-forest">{summary.data.progress.totalXp}</dd>
            </Card>
          </dl>
        )}
      </div>

      <section aria-labelledby="active-title" className="mt-9 border-t border-line pt-6">
        <h2 id="active-title" ref={activeHeading} tabIndex={-1} className="text-3xl text-forest">Active adventures</h2>
        <div className="mt-4 space-y-3">
          {notice && <p className="feedback" role="status">{notice}</p>}
          {mutation.error && <p className="feedback feedback--error" role="alert">{mutation.error}</p>}
          {mutation.busy && <LoadingState>Updating your adventure…</LoadingState>}
          {active.loading && <LoadingState>Loading active adventures…</LoadingState>}
          {active.error && <RetryMessage error={active.error} onRetry={active.reload} />}
          {active.data && (
            <>
              {active.data.adventures.length ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {active.data.adventures.map((adventure) => <ActiveCard key={adventure._id} adventure={adventure} busy={mutation.busy}
                    onComplete={() => finish(adventure, 'complete')} onAbandon={() => finish(adventure, 'abandon')} />)}
                </div>
              ) : <EmptyAdventures title="No active adventures" showDiscovery>Accept a quest to see it here.</EmptyAdventures>}
              <PageControls pagination={active.data.pagination} disabled={mutation.busy} label="Active adventure pages" onPage={(nextPage) => {
                setPage(nextPage);
                activeHeading.current?.focus();
              }} />
            </>
          )}
        </div>
      </section>

      {summary.data && (
        <div className="mt-9 grid gap-6 md:grid-cols-[1.2fr_1fr]">
          <section aria-labelledby="recent-title">
            <h2 id="recent-title" className="text-3xl text-forest">Recently completed</h2>
            {summary.data.recent.length ? (
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {summary.data.recent.map((adventure) => (
                  <li key={adventure._id} className="flex flex-wrap items-center justify-between gap-1 py-3">
                    <span className="font-semibold">{adventure.questDetails?.title ?? 'Archived quest'}</span>
                    <AdventureDate value={adventure.completedAt} />
                  </li>
                ))}
              </ul>
            ) : <p className="mt-4 text-sm text-muted">Completed quests will appear here.</p>}
            <ButtonLink to="/journal" variant="text" className="mt-2"><BookOpen aria-hidden="true" size={16} /> Open journal <ArrowRight aria-hidden="true" size={16} /></ButtonLink>
          </section>
          <section aria-labelledby="favourites-title">
            <h2 id="favourites-title" className="text-3xl text-forest">Favourite categories</h2>
            {summary.data.progress.categoryCounts.length ? (
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {summary.data.progress.categoryCounts.slice(0, 3).map(({ category, completions }) => (
                  <li key={category} className="flex items-center justify-between gap-2 py-3 text-sm">
                    <span className="font-semibold">{categoryLabel(category)}</span><span>{completions} completed</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-4 text-sm text-muted">Your most-completed categories will appear here.</p>}
          </section>
        </div>
      )}
    </section>
  );
}

export default function DashboardPage() {
  return <AdventurePage path="/dashboard" title="Your adventures">{(user) => <Dashboard key={user.id} user={user} />}</AdventurePage>;
}
