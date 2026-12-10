import { BookOpen, ExternalLink, Star } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';
import { getAdventureJournal, saveJournalEntry } from '../api/client.js';
import { AdventureHeading, AdventurePage, EmptyAdventures, PageControls, RetryMessage } from '../components/adventures/AdventureUI.jsx';
import { useAdventureData, useAdventureMutation } from '../components/adventures/useAdventureRequests.js';
import { Button, Card, Field, Input, LoadingState } from '../components/ui.jsx';
import { interestOptions } from '../content/questPreferences.js';

function safeImageUrl(value) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
}

function JournalImage({ url }) {
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="mt-3 border-t border-line pt-2">
      <Button variant="text" onClick={() => setVisible((value) => !value)} aria-expanded={visible}>
        {visible ? 'Hide attached image' : 'Show attached image'}
      </Button>
      {visible && (
        failed ? <p className="text-sm text-muted" role="status">This image could not be loaded.</p> : (
          <img className="max-h-72 max-w-full object-contain" alt="Image attached to your journal entry" src={url}
            referrerPolicy="no-referrer" loading="lazy" onError={() => setFailed(true)} />
        )
      )}
      <a href={url} target="_blank" rel="noreferrer noopener" className="ml-3 inline-flex items-center gap-1 text-sm font-semibold text-forest underline">
        Open image <ExternalLink aria-hidden="true" size={14} /><span className="sr-only"> in a new tab</span>
      </a>
    </div>
  );
}

function JournalEntry({ adventure, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [imageError, setImageError] = useState('');
  const editButton = useRef(null);
  const hintId = useId();
  const mutation = useAdventureMutation();
  const imageUrl = safeImageUrl(adventure.imageUrl);

  function closeEditor() {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const image = fields.get('imageUrl').trim();
    const rating = fields.get('experienceRating');
    const draft = {
      reflection: fields.get('reflection').trim(),
      experienceRating: rating ? Number(rating) : null,
      imageUrl: image || null,
    };
    const baseline = {
      reflection: adventure.reflection ?? '',
      experienceRating: adventure.experienceRating ?? null,
      imageUrl: adventure.imageUrl ?? null,
    };
    const changes = Object.fromEntries(Object.entries(draft).filter(([field, value]) => baseline[field] !== value));
    if (changes.imageUrl && !safeImageUrl(changes.imageUrl)) {
      setImageError('Enter an HTTP or HTTPS image URL without credentials.');
      return;
    }
    setImageError('');
    if (Object.keys(changes).length === 0) {
      closeEditor();
      return;
    }
    mutation.run((signal) => saveJournalEntry(adventure._id, changes, { signal }), ({ adventure: updated }) => {
      onSaved(updated);
      closeEditor();
      setSaved(true);
    });
  }

  return (
    <Card as="article" className="postcard-entry min-w-0 p-5 sm:p-6">
      <AdventureHeading adventure={adventure} />
      <div className="journal-stub mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 py-3 text-sm font-semibold text-forest">
        <span>{adventure.awardedXp} XP earned</span>
        {adventure.experienceRating && <span className="inline-flex items-center gap-1.5">
          <Star aria-hidden="true" size={16} /> Rated {adventure.experienceRating} of 5
        </span>}
      </div>
      {editing ? (
        <form onSubmit={submit} className="mt-4 grid gap-4" aria-label="Edit journal entry" aria-busy={mutation.busy}>
          {(imageError || mutation.error) && <p className="feedback feedback--error" role="alert">{imageError || mutation.error}</p>}
          <Field label="Personal reflection">
            <textarea autoFocus disabled={mutation.busy} className="ot-input min-h-24" name="reflection" maxLength={4000} defaultValue={adventure.reflection} />
          </Field>
          <Field label="Experience rating">
            <select disabled={mutation.busy} className="ot-input" name="experienceRating" defaultValue={adventure.experienceRating ?? ''}>
              <option value="">Unrated</option>
              {[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} out of 5</option>)}
            </select>
          </Field>
          <div>
            <Field label="Image URL (optional)">
              <Input disabled={mutation.busy} type="url" name="imageUrl" maxLength={2048} defaultValue={adventure.imageUrl} aria-describedby={hintId} />
            </Field>
            <p id={hintId} className="mt-1 text-sm text-muted">Paste an existing image link. Clear the field to remove it.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={mutation.busy} type="submit">{mutation.busy ? 'Saving…' : 'Save entry'}</Button>
            <Button disabled={mutation.busy} variant="outline" onClick={closeEditor}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="mt-4">
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted">{adventure.reflection || 'No reflection yet.'}</p>
          {imageUrl && <JournalImage key={imageUrl} url={imageUrl} />}
          {saved && <p className="feedback mt-3" role="status">Journal entry saved.</p>}
          <Button ref={editButton} className="mt-3" variant="outline" onClick={() => {
            setSaved(false);
            setImageError('');
            mutation.clearError();
            setEditing(true);
          }}>{adventure.reflection || adventure.experienceRating || imageUrl ? 'Edit entry' : 'Add reflection'}</Button>
        </div>
      )}
    </Card>
  );
}

function Journal() {
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const entries = useRef(null);
  const journal = useAdventureData(useCallback((signal) => getAdventureJournal({ page, limit: 6, category, signal }), [page, category]));

  return (
    <section className="ot-container adventure-page">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="section-title">Adventure journal</h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted"><BookOpen aria-hidden="true" size={17} /> Your private record of completed quests.</p>
        </div>
        <Field label="Filter by category">
          <select className="ot-input" value={category} onChange={(event) => {
            setCategory(event.target.value);
            setPage(1);
          }}>
            <option value="">All categories</option>
            {interestOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
      </header>
      <section ref={entries} tabIndex={-1} className="mt-6 border-t border-line pt-5" aria-label="Journal entries">
        {journal.loading && <LoadingState>Loading your journal…</LoadingState>}
        {journal.error && <RetryMessage error={journal.error} onRetry={journal.reload} />}
        {journal.data && (
          <>
            {journal.data.adventures.length ? (
              <div className="grid items-start gap-4 md:grid-cols-2">
                {journal.data.adventures.map((adventure) => (
                  <JournalEntry key={adventure._id} adventure={adventure} onSaved={(updated) => journal.update((data) => ({
                    ...data, adventures: data.adventures.map((entry) => entry._id === updated._id ? { ...entry, ...updated,
                      experienceRating: updated.experienceRating, imageUrl: updated.imageUrl,
                    } : entry),
                  }))} />
                ))}
              </div>
            ) : (
              <EmptyAdventures title={category ? 'No entries in this category' : 'Your journal is empty'} showDiscovery={!category}>
                {category ? 'Choose another category to see more adventures.' : 'Complete a quest to start your journal.'}
              </EmptyAdventures>
            )}
            <PageControls pagination={journal.data.pagination} onPage={(nextPage) => {
              setPage(nextPage);
              entries.current?.focus();
            }} label="Journal pages" />
          </>
        )}
      </section>
    </section>
  );
}

export default function JournalPage() {
  return <AdventurePage path="/journal" title="Adventure journal">{(user) => <Journal key={user.id} />}</AdventurePage>;
}
