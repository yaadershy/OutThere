import { BadgeCheck, Clock3, IndianRupee, ShieldAlert, Signal, Sparkles, Ticket } from 'lucide-react';
import { categoryLabel } from '../../content/questPreferences.js';
import { Button, ButtonLink, Card } from '../ui.jsx';

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

function Detail({ icon: Icon, label, children }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        <Icon aria-hidden="true" size={15} />{label}
      </dt>
      <dd className="mt-1 break-words text-base font-bold">{children}</dd>
    </div>
  );
}

export default function QuestTicket({ quest, adventure, busy, onAccept, onReroll, onModify }) {
  return (
    <Card as="article" className="quest-ticket min-w-0" aria-labelledby="quest-ticket-title">
      <div className="flex items-center justify-between gap-4 bg-forest px-5 py-4 text-parchment sm:px-7">
        <p className="eyebrow">Adventure ticket</p>
        <Ticket aria-hidden="true" size={23} strokeWidth={1.6} />
      </div>
      <div className="p-5 sm:p-7">
        <p className="quest-category text-rust">{categoryLabel(quest.category)}</p>
        <h2 id="quest-ticket-title" className="mt-2 text-[clamp(1.9rem,4vw,2.75rem)] leading-tight text-forest">{quest.title}</h2>
        <p className="mt-3 leading-7 text-muted">{quest.description}</p>
        <dl className="ticket-details mt-5 grid grid-cols-2 gap-x-4 gap-y-4 py-4">
          <Detail icon={Clock3} label="Estimated time">{quest.estimatedDurationMinutes} min</Detail>
          <Detail icon={IndianRupee} label="Estimated cost">{quest.estimatedCostInr === 0 ? 'Free' : rupees.format(quest.estimatedCostInr)}</Detail>
          <Detail icon={Signal} label="Difficulty"><span className="capitalize">{quest.difficulty}</span></Detail>
          <Detail icon={Sparkles} label="XP reward">{adventure?.promisedXp ?? quest.xpReward} XP</Detail>
        </dl>
        {quest.safetyNotes && (
          <div className="mt-5 flex items-start gap-2 rounded-xs bg-wash p-3 text-sm leading-6 text-charcoal">
            <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-rust" />
            <p><strong>Safety notes</strong><br />{quest.safetyNotes}</p>
          </div>
        )}
        {adventure ? (
          <div className="mt-5 grid gap-3">
            <p className="feedback flex items-center gap-2" role="status">
              <BadgeCheck aria-hidden="true" size={18} /> Quest accepted. It’s in your active adventures.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink to="/dashboard" variant="outline">View active adventures</ButtonLink>
              <Button variant="text" disabled={busy} onClick={onModify}>Modify preferences</Button>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button disabled={busy} onClick={onAccept}>Accept quest</Button>
            <Button variant="outline" disabled={busy} onClick={onReroll}>Reroll</Button>
            <Button variant="text" disabled={busy} onClick={onModify}>Modify preferences</Button>
          </div>
        )}
      </div>
    </Card>
  );
}
