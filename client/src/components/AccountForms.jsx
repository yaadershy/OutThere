import { ArrowRight } from 'lucide-react';
import { interestOptions } from '../content/questPreferences.js';
import { Button, Field, Input } from './ui.jsx';

const moods = ['curious', 'calm', 'energetic', 'adventurous', 'social'];

export function CredentialsForm({ mode, busy, onSubmit }) {
  const registering = mode === 'register';

  function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    onSubmit(fields);
  }

  return (
    <form className="grid gap-4" onSubmit={submit} aria-busy={busy}>
      {registering && (
        <Field label="Name">
          <Input name="name" autoComplete="name" maxLength={100} required />
        </Field>
      )}
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" maxLength={254} required />
      </Field>
      <Field label="Password">
        <Input
          name="password"
          type="password"
          autoComplete={registering ? 'new-password' : 'current-password'}
          minLength={registering ? 12 : undefined}
          aria-describedby={registering ? 'password-hint' : undefined}
          required
        />
      </Field>
      {registering && <p id="password-hint" className="text-sm text-muted">Use at least 12 characters and at most 72 UTF-8 bytes.</p>}
      <Button className="mt-1" type="submit" disabled={busy}>
        {busy ? 'Please wait…' : registering ? 'Create account' : 'Log in'}
        <ArrowRight aria-hidden="true" size={17} />
      </Button>
    </form>
  );
}

function PreferenceSelect({ label, name, values, value }) {
  return (
    <Field label={label}>
      <select className="ot-input" name={name} defaultValue={value ?? ''}>
        <option value="">Any</option>
        {values.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </Field>
  );
}

export function PreferencesForm({ user, busy, onSubmit }) {
  const preferences = user.preferences ?? {};
  const selected = interestOptions
    .filter(([value, , legacy]) => user.interests.includes(value) || user.interests.includes(legacy))
    .map(([value]) => value);

  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const numberOrNull = (key) => fields.get(key) ? Number(fields.get(key)) : null;
    const interests = fields.getAll('interests');
    const draft = {
      mood: fields.get('mood') || null,
      company: fields.get('company') || null,
      availableMinutes: numberOrNull('availableMinutes'),
      maxBudgetInr: numberOrNull('maxBudgetInr'),
    };
    const changes = Object.fromEntries(Object.entries(draft).filter(([field, value]) => value !== (preferences[field] ?? null)));
    const sameInterests = interests.length === selected.length && interests.every((value) => selected.includes(value));
    onSubmit({
      ...(!sameInterests && { interests }),
      ...(Object.keys(changes).length > 0 && { preferences: changes }),
    });
  }

  return (
    <form onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy} className="grid min-w-0 gap-5">
        <fieldset>
          <legend className="text-sm font-semibold">Interests</legend>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {interestOptions.map(([value, label]) => (
              <label className="flex items-center gap-2" key={value}>
                <input
                  className="size-4 accent-forest" type="checkbox" name="interests" value={value}
                  defaultChecked={selected.includes(value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <PreferenceSelect label="Mood" name="mood" values={moods} value={preferences.mood} />
        <PreferenceSelect label="Company" name="company" values={['solo', 'group']} value={preferences.company} />
        <Field label="Available minutes">
          <Input name="availableMinutes" type="number" min={1} max={1440} defaultValue={preferences.availableMinutes} />
        </Field>
        <Field label="Budget in INR">
          <Input name="maxBudgetInr" type="number" min={0} max={Number.MAX_SAFE_INTEGER} defaultValue={preferences.maxBudgetInr} />
        </Field>
        <Button className="justify-self-start" type="submit">{busy ? 'Saving…' : 'Save preferences'}</Button>
      </fieldset>
    </form>
  );
}
