import { ArrowRight, BookOpen, Clock3, Compass, Mountain, Sparkles } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider.jsx';
import { ButtonLink, Card } from '../components/ui.jsx';
import { categories, sampleQuests, steps } from '../content/landing.js';

function SampleQuest({ quest }) {
  return (
    <Card as="article" className="overflow-hidden">
      <img className="aspect-[16/10] w-full object-cover" src={quest.image} alt="" loading="lazy" width="720" height="480" />
      <div className="px-5 pt-5 pb-4 sm:px-6">
        <p className={`quest-category ink-${quest.tone}`}>{quest.category}</p>
        <h3 className="mt-2 text-[1.6rem] leading-tight">{quest.title}</h3>
        <p className="mt-2 min-h-[3rem] text-sm leading-6 text-muted">{quest.description}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-sm font-medium">
          <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden="true" size={15} />{quest.duration} min</span>
          <span>{quest.cost === 0 ? 'Free' : `Est. ₹${quest.cost}`}</span>
        </div>
      </div>
    </Card>
  );
}

function PassportPreview() {
  return (
    <section id="passport" tabIndex={-1} aria-labelledby="passport-title" className="page-section ot-container">
      <div className="passport-panel grid items-center gap-10 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[1fr_.9fr] lg:gap-20 lg:px-16 lg:py-16">
        <div>
          <p className="eyebrow text-mustard">Adventure passport preview</p>
          <h2 id="passport-title" className="mt-4 max-w-lg text-[clamp(2.35rem,5vw,4rem)] leading-[.98] text-parchment">
            A little book of <em>big memories.</em>
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-[#e2e7db]">
            Your first completed adventure earns an achievement. Complete quests in new categories to collect stamps.
          </p>
        </div>
        <figure className="passport-book" aria-label="Sample passport showing an exploration stamp and a first adventure stamp">
          <div className="passport-page" aria-hidden="true">
            <BookOpen size={21} strokeWidth={1.5} />
            <p className="font-editorial text-lg">Adventure<br />Passport</p>
            <span className="eyebrow mt-auto">Sample</span>
          </div>
          <div className="passport-page passport-stamps" aria-hidden="true">
            <div className="passport-stamp text-forest"><Mountain size={26} strokeWidth={1.5} /><span>Exploration</span></div>
            <div className="passport-stamp text-rust"><Sparkles size={24} strokeWidth={1.5} /><span>First adventure</span></div>
          </div>
        </figure>
      </div>
    </section>
  );
}

export default function HomePage() {
  const { user } = useAuth();

  return (
    <>
      <section className="ot-container hero-layout grid items-center gap-10 lg:grid-cols-[.9fr_1.1fr] lg:gap-8" aria-labelledby="home-title">
        <div className="hero-copy">
          <p className="eyebrow inline-flex items-center gap-2 text-rust"><Compass aria-hidden="true" size={17} /> Real-world side quests</p>
          <h1 id="home-title" className="hero-title mt-4 text-forest">
            Life beyond <em className="block text-rust">the usual.</em>
          </h1>
          <p className="mt-6 max-w-[26rem] text-[1.075rem] leading-7 text-muted sm:text-lg sm:leading-8">
            A little adventure can change your whole day. Find real-world side quests that fit your mood, your time, and your budget.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <ButtonLink to={user ? '/discover' : '/register'}>
              {user ? 'Discover a quest' : 'Get started'} <ArrowRight aria-hidden="true" size={18} />
            </ButtonLink>
            <ButtonLink to="/#side-quests" variant="text">See sample quests</ButtonLink>
          </div>
        </div>
        <figure className="hero-postcard relative">
          <img
            className="aspect-[4/3] w-full object-cover"
            src="/images/western-ghats.webp"
            alt="Illustrated postcard of a walker following a winding trail through the Western Ghats at sunrise"
            width="1200" height="900" fetchPriority="high"
          />
          <figcaption className="flex items-center justify-between gap-3 px-1 pt-3 text-xs font-medium text-muted">
            <span>Illustration inspired by the Western Ghats, India</span>
            <Compass aria-hidden="true" size={15} />
          </figcaption>
        </figure>
      </section>

      <section id="how-it-works" tabIndex={-1} aria-labelledby="how-title" className="page-section ot-container">
        <div className="border-t border-line pt-10 sm:pt-12">
          <h2 id="how-title" className="section-title">How it works</h2>
          <ol className="mt-6 grid gap-y-5 md:grid-cols-3 md:gap-x-8 lg:gap-x-11">
            {steps.map(({ title, description, icon: Icon }) => (
              <li key={title} className="border-b border-line py-5">
                <span className="category-icon tone-green"><Icon aria-hidden="true" size={23} strokeWidth={1.65} /></span>
                <h3 className="mt-4 text-2xl">{title}</h3>
                <p className="mt-2 max-w-[19rem] text-sm leading-6 text-muted">{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="side-quests" tabIndex={-1} aria-labelledby="quest-title" className="page-section bg-wash py-11 sm:py-15">
        <div className="ot-container">
          <h2 id="quest-title" className="section-title">Sample side quests</h2>
          <p className="mt-3 text-base text-muted">A few ideas from the OutThere quest library.</p>
          <div className="mt-7 grid gap-4 md:grid-cols-3 lg:gap-6">
            {sampleQuests.map((quest) => <SampleQuest key={quest.title} quest={quest} />)}
          </div>
        </div>
      </section>

      <section id="categories" tabIndex={-1} aria-labelledby="categories-title" className="page-section ot-container">
        <h2 id="categories-title" className="section-title">Adventure categories</h2>
        <ul className="mt-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
          {categories.map(({ title, description, icon: Icon, tone }) => (
            <Card as="li" key={title} className="px-4 py-5 sm:px-5">
              <span className={`category-icon tone-${tone}`}><Icon aria-hidden="true" size={20} strokeWidth={1.7} /></span>
              <h3 className="mt-3 text-lg leading-tight">{title}</h3>
              <p className="mt-1.5 text-sm leading-5 text-muted">{description}</p>
            </Card>
          ))}
        </ul>
      </section>

      <PassportPreview />
    </>
  );
}
