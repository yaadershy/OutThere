import {
  BadgeCheck, Binoculars, BookOpen, Compass, Footprints, HeartHandshake, Leaf, LockKeyhole, Map, Palette, Soup, Sparkles, Users, Wallet,
} from 'lucide-react';
import { getAdventureProgress } from '../api/client.js';
import { AdventureDate, AdventurePage, EmptyAdventures, RetryMessage } from '../components/adventures/AdventureUI.jsx';
import { useAdventureData } from '../components/adventures/useAdventureRequests.js';
import { Card, LoadingState } from '../components/ui.jsx';
import { categoryLabel } from '../content/questPreferences.js';

const categoryIcons = {
  exploration: Compass, creativity: Palette, 'social-connection': Users, mindfulness: Leaf,
  'food-and-culture': Soup, 'learning-and-curiosity': Binoculars, 'fitness-and-movement': Footprints, kindness: HeartHandshake,
};

const achievementIcons = {
  'first-adventure': Footprints, wanderer: Compass, 'curious-mind': Binoculars, 'creative-soul': Palette,
  'social-spark': Users, 'zero-budget-hero': Wallet, explorer: Map, adventurer: Sparkles,
};

const loadProgress = (signal) => getAdventureProgress({ signal });
const formatNumber = new Intl.NumberFormat();

function PassportTotals({ progress }) {
  const totals = [
    ['Completed adventures', progress.totalCompleted],
    ['Total XP', progress.totalXp],
    ['Explored categories', progress.categoryCounts.length],
  ];
  return (
    <dl className="passport-totals mt-4 grid grid-cols-1 sm:grid-cols-3">
      {totals.map(([label, value]) => (
        <div key={label} className="px-5 py-4 sm:px-6">
          <dt className="text-sm font-semibold text-muted">{label}</dt>
          <dd className="mt-1 break-words font-editorial text-[2rem] leading-none text-forest">{formatNumber.format(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function CategoryStamps({ stamps }) {
  return (
    <section className="mt-8 border-t border-line pt-6" aria-labelledby="stamps-title">
      <h2 id="stamps-title" className="text-3xl text-forest">Earned passport stamps</h2>
      <p className="mt-2 text-sm text-muted">Each stamp marks your first completed quest in that category.</p>
      <div className="mt-4">
        {stamps.length ? (
          <ul className="grid gap-3 min-[440px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {stamps.map(({ category, earnedAt }) => {
              const Icon = categoryIcons[category] ?? Compass;
              return (
                <li key={category} className="passport-stamp-slot">
                  <div className="passport-ink-stamp">
                    <Icon aria-hidden="true" size={27} strokeWidth={1.55} />
                    <span>{categoryLabel(category)}</span>
                  </div>
                  <AdventureDate value={earnedAt} />
                </li>
              );
            })}
          </ul>
        ) : <EmptyAdventures title="Your passport is waiting for its first stamp" showDiscovery>Complete a quest to mark your first experience.</EmptyAdventures>}
      </div>
    </section>
  );
}

function AchievementCard({ achievement }) {
  const { id, title, description, current, goal, earned } = achievement;
  const Icon = achievementIcons[id] ?? Sparkles;
  return (
    <Card as="li" className={`passport-milestone ${earned ? 'passport-milestone--earned' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`category-icon ${earned ? 'tone-clay' : 'tone-green'}`}><Icon aria-hidden="true" size={22} strokeWidth={1.65} /></span>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-forest">
          {earned ? <BadgeCheck aria-hidden="true" size={15} /> : <LockKeyhole aria-hidden="true" size={14} />}
          {earned ? 'Earned' : 'Locked'}
        </span>
      </div>
      <h3 className="mt-3 text-xl text-forest">{title}</h3>
      <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
      <div className="mt-auto pt-4">
        <div className="mb-2 flex justify-between gap-2 text-xs font-semibold">
          <span>Progress</span><span>{current} / {goal}</span>
        </div>
        <progress className="passport-progress" aria-label={`${title} progress`} value={current} max={goal} />
      </div>
    </Card>
  );
}

function Passport() {
  const { data, loading, error, reload } = useAdventureData(loadProgress);
  return (
    <section className="ot-container adventure-page" aria-labelledby="passport-heading">
      <header className="passport-panel flex flex-wrap items-center justify-between gap-5 px-6 py-7 sm:px-10 sm:py-9">
        <div>
          <h1 id="passport-heading" className="section-title text-parchment">Adventure Passport</h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-parchment">A record of the places, people, and discoveries your side quests brought into your day.</p>
        </div>
        <span className="passport-cover-mark" aria-hidden="true"><BookOpen size={39} strokeWidth={1.35} /></span>
      </header>
      <div className="mt-4">
        {loading && <LoadingState>Loading your passport…</LoadingState>}
        {error && <RetryMessage error={error} onRetry={reload} />}
      </div>
      {data && (
        <>
          <PassportTotals progress={data} />
          <CategoryStamps stamps={data.stamps} />
          <section aria-labelledby="achievements-title" className="mt-8 border-t border-line pt-6">
            <h2 id="achievements-title" className="text-3xl text-forest">Achievements</h2>
            <ul className="mt-4 grid gap-3 min-[530px]:grid-cols-2 lg:grid-cols-4">
              {data.achievementProgress.map((achievement) => <AchievementCard key={achievement.id} achievement={achievement} />)}
            </ul>
          </section>
        </>
      )}
    </section>
  );
}

export default function PassportPage() {
  return <AdventurePage path="/passport" title="Adventure Passport">{(user) => <Passport key={user.id} />}</AdventurePage>;
}
