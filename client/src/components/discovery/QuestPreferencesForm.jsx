import { Binoculars, Compass, House, Leaf, Sparkles, Trees, UserRound, Users, Zap } from 'lucide-react';
import { interestOptions } from '../../content/questPreferences.js';
import { Button, Card, Field, Input } from '../ui.jsx';

const moods = [
  ['curious', 'Curious', Binoculars],
  ['calm', 'Calm', Leaf],
  ['energetic', 'Energetic', Zap],
  ['adventurous', 'Adventurous', Compass],
  ['social', 'Social', Users],
];
const company = [['solo', 'Solo', UserRound], ['group', 'Group', Users]];
const environments = [['indoor', 'Indoor', House], ['outdoor', 'Outdoor', Trees]];
const difficulties = [['easy', 'Easy'], ['moderate', 'Moderate'], ['challenging', 'Challenging']];

export function initialQuestPreferences(user) {
  const { preferences = {}, interests = [] } = user;
  return {
    mood: preferences.mood ?? 'curious',
    availableMinutes: String(preferences.availableMinutes ?? 30),
    maxBudgetInr: String(preferences.maxBudgetInr ?? 0),
    company: preferences.company ?? 'solo',
    environment: 'outdoor',
    difficulty: 'easy',
    interests: interestOptions
      .filter(([value, , legacy]) => interests.includes(value) || interests.includes(legacy))
      .map(([value]) => value),
  };
}

function ChoiceGroup({ name, label, value, choices, onChange, className = '' }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className={`grid gap-2 ${className}`}>
        {choices.map(([option, text, Icon]) => (
          <label className="quest-choice" key={option}>
            <input className="sr-only" type="radio" name={name} value={option} checked={value === option}
              onChange={() => onChange(name, option)} />
            <span className="quest-choice-label">
              {Icon && <Icon aria-hidden="true" size={17} strokeWidth={1.7} />}
              {text}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function InterestChoices({ interests, onChange }) {
  function toggle(interest, checked) {
    onChange('interests', checked ? [...interests, interest] : interests.filter((value) => value !== interest));
  }

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">Interests <span className="font-normal text-muted">(optional)</span></legend>
      <div className="flex flex-wrap gap-2">
        {interestOptions.map(([value, label]) => (
          <label className="quest-choice" key={value}>
            <input className="sr-only" type="checkbox" name="interests" value={value} checked={interests.includes(value)}
              onChange={(event) => toggle(value, event.target.checked)} />
            <span className="quest-choice-label quest-interest">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function QuestPreferencesForm({ values, busy, onChange, onSubmit, headingRef }) {
  return (
    <Card as="form" className="min-w-0 p-5 sm:p-7" onSubmit={onSubmit} aria-labelledby="preferences-title" aria-busy={busy}>
      <h2 id="preferences-title" ref={headingRef} tabIndex={-1} className="text-[1.75rem] leading-tight text-forest">Set the scene</h2>
      <fieldset disabled={busy} className="mt-5 grid min-w-0 gap-5">
        <ChoiceGroup name="mood" label="Current mood" value={values.mood} choices={moods} onChange={onChange}
          className="quest-mood grid-cols-2 min-[460px]:grid-cols-3 xl:grid-cols-5" />

        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <Field label="Available time (minutes)">
            <Input name="availableMinutes" type="number" inputMode="numeric" min={1} max={1440} step={1} required
              value={values.availableMinutes} onChange={(event) => onChange('availableMinutes', event.target.value)} />
          </Field>
          <Field label="Maximum budget (INR)">
            <Input name="maxBudgetInr" type="number" inputMode="numeric" min={0} max={Number.MAX_SAFE_INTEGER} step={1} required
              value={values.maxBudgetInr} onChange={(event) => onChange('maxBudgetInr', event.target.value)} />
          </Field>
        </div>

        <div className="grid gap-5 min-[460px]:grid-cols-2">
          <ChoiceGroup name="company" label="Company" value={values.company} choices={company}
            onChange={onChange} className="grid-cols-2" />
          <ChoiceGroup name="environment" label="Setting" value={values.environment} choices={environments}
            onChange={onChange} className="grid-cols-2" />
        </div>
        <ChoiceGroup name="difficulty" label="Difficulty" value={values.difficulty} choices={difficulties}
          onChange={onChange} className="grid-cols-3" />
        <InterestChoices interests={values.interests} onChange={onChange} />

        <div className="border-t border-line pt-4">
          <Button type="submit" disabled={busy} className="w-full min-[460px]:w-auto">
            <Sparkles aria-hidden="true" size={18} /> Surprise me
          </Button>
        </div>
      </fieldset>
    </Card>
  );
}
