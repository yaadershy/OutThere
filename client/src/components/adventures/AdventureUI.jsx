import { CalendarDays, Compass } from 'lucide-react';
import { Navigate } from 'react-router';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { categoryLabel } from '../../content/questPreferences.js';
import { Button, ButtonLink, Card, LoadingState } from '../ui.jsx';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function AdventurePage({ path, title, children }) {
  const { user, status, retry } = useAuth();
  if (status === 'guest') return <Navigate replace to="/login" state={{ returnTo: path }} />;
  if (user) return children(user);
  return (
    <section className="ot-container adventure-page">
      <h1 className="section-title">{title}</h1>
      {status === 'loading' ? <LoadingState>Checking your session…</LoadingState> : (
        <RetryMessage error="Unable to check your session." onRetry={retry} />
      )}
    </section>
  );
}

export function RetryMessage({ error, onRetry }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="feedback feedback--error" role="alert">{error}</p>
      <Button variant="outline" onClick={onRetry}>Try again</Button>
    </div>
  );
}

export function EmptyAdventures({ title, children, showDiscovery = false }) {
  return (
    <Card className="border-dashed p-6 sm:p-8">
      <Compass aria-hidden="true" className="mb-3 text-rust" size={24} />
      <h3 className="text-xl text-forest">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted">{children}</p>
      {showDiscovery && <ButtonLink to="/discover" className="mt-4">Discover a quest</ButtonLink>}
    </Card>
  );
}

export function AdventureDate({ value, prefix }) {
  if (!value) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      <CalendarDays aria-hidden="true" size={15} />
      {prefix && <span>{prefix}</span>}
      <time dateTime={value}>{dateFormat.format(new Date(value))}</time>
    </span>
  );
}

export function AdventureHeading({ adventure, date = 'completedAt' }) {
  return (
    <>
      <p className="quest-category text-rust">{categoryLabel(adventure.questCategory)}</p>
      <h3 className="mt-1 break-words text-[1.65rem] leading-tight text-forest">{adventure.questDetails?.title ?? 'Archived quest'}</h3>
      <div className="mt-2"><AdventureDate value={adventure[date]} prefix={date === 'acceptedAt' ? 'Accepted' : 'Completed'} /></div>
    </>
  );
}

export function PageControls({ pagination, onPage, disabled = false, label }) {
  const { page, totalPages } = pagination;
  if (totalPages <= 1 && page === 1) return null;
  return (
    <nav aria-label={label} className="mt-5 flex flex-wrap items-center justify-between gap-2">
      <Button variant="outline" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <span role="status" className="text-sm text-muted">Page {page} of {Math.max(totalPages, 1)}</span>
      <Button variant="outline" disabled={disabled || page >= totalPages} onClick={() => onPage(page + 1)}>Next</Button>
    </nav>
  );
}
