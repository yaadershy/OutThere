// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { AuthProvider } from '../src/auth/AuthProvider.jsx';
import DiscoverPage from '../src/pages/DiscoverPage.jsx';
import JournalPage from '../src/pages/JournalPage.jsx';

const profile = {
  id: 'test-user',
  name: 'Anita Test',
  interests: ['exploration'],
  preferences: { mood: 'calm', availableMinutes: 45, maxBudgetInr: 0, company: 'solo' },
};

const quest = {
  _id: 'quest-1',
  title: 'The Unfamiliar Turn',
  description: 'Take a different public route and notice three details.',
  category: 'exploration',
  estimatedDurationMinutes: 20,
  estimatedCostInr: 0,
  difficulty: 'easy',
  xpReward: 15,
  safetyNotes: 'Stay on public paths.',
};

const adventure = {
  _id: 'adventure-1',
  quest: quest._id,
  questCategory: quest.category,
  questDetails: quest,
  completedAt: '2026-12-01T12:00:00.000Z',
  awardedXp: 15,
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function renderJourney(path, handlers) {
  const fetch = vi.fn(async (url, options) => {
    const { pathname } = new URL(url, 'http://localhost');
    const key = `${options.method ?? 'GET'} ${pathname}`;
    if (key === 'GET /api/v1/auth/me') return json({ user: profile });
    if (!handlers[key]) throw new Error(`Unexpected request: ${key}`);
    return handlers[key](options.body ? JSON.parse(options.body) : undefined, options);
  });
  vi.stubGlobal('fetch', fetch);
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/journal" element={<JournalPage />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('selects all preferences, submits the real API shape and rerolls with the same values', async () => {
  const recommend = vi.fn(() => json({ quest }));
  const reroll = vi.fn(() => json({ quest: { ...quest, _id: 'quest-2', title: 'The Second Turn' } }));
  const user = renderJourney('/discover', {
    'POST /api/v1/recommendations': recommend,
    'POST /api/v1/recommendations/reroll': reroll,
  });
  const minutes = await screen.findByRole('spinbutton', { name: 'Available time (minutes)' });
  expect(minutes.value).toBe('45');
  await user.clear(minutes);
  await user.type(minutes, '30');
  const budget = screen.getByRole('spinbutton', { name: 'Maximum budget (INR)' });
  await user.clear(budget);
  await user.type(budget, '120');
  for (const name of ['Adventurous', 'Group', 'Indoor', 'Moderate']) {
    await user.click(screen.getByRole('radio', { name }));
  }
  await user.click(screen.getByRole('checkbox', { name: 'Creativity' }));
  await user.click(screen.getByRole('button', { name: 'Surprise me' }));
  await screen.findByRole('heading', { name: quest.title });
  const values = {
    mood: 'adventurous', availableMinutes: 30, maxBudgetInr: 120,
    company: 'group', environment: 'indoor', difficulty: 'moderate', interests: ['exploration', 'creativity'],
  };
  expect(recommend).toHaveBeenCalledExactlyOnceWith(values, expect.objectContaining({ credentials: 'same-origin' }));
  await user.click(screen.getByRole('button', { name: 'Reroll' }));
  await screen.findByRole('heading', { name: 'The Second Turn' });
  expect(reroll).toHaveBeenCalledExactlyOnceWith(values, expect.any(Object));
});

test('announces a pending recommendation and prevents duplicate submission until it resolves', async () => {
  const pending = deferred();
  const recommend = vi.fn(() => pending.promise);
  const user = renderJourney('/discover', { 'POST /api/v1/recommendations': recommend });
  const submit = await screen.findByRole('button', { name: 'Surprise me' });
  await user.click(submit);
  expect(screen.getByRole('status').textContent).toMatch(/Looking for a quest/);
  expect(submit.disabled).toBe(true);
  expect(screen.getByRole('spinbutton', { name: 'Available time (minutes)' }).matches(':disabled')).toBe(true);
  await user.click(submit);
  expect(recommend).toHaveBeenCalledTimes(1);
  await act(async () => { pending.resolve(json({ quest })); });
  await screen.findByRole('heading', { name: quest.title });
  expect(submit.disabled).toBe(false);
});

test('shows recommendation errors and supports retry and an empty result', async () => {
  const recommend = vi.fn()
    .mockResolvedValueOnce(json({ error: { message: 'Another recommendation is in progress.' } }, 409))
    .mockResolvedValueOnce(json({ quest: null, reason: 'NO_ELIGIBLE_QUESTS' }));
  const user = renderJourney('/discover', { 'POST /api/v1/recommendations': recommend });
  const submit = await screen.findByRole('button', { name: 'Surprise me' });
  await user.click(submit);
  expect((await screen.findByRole('alert')).textContent).toMatch(/Another recommendation is in progress/);
  expect(submit.disabled).toBe(false);
  await user.click(submit);
  await screen.findByRole('heading', { name: 'No quest fits yet' });
  expect(screen.queryByRole('alert')).toBeNull();
});

test('accepts the displayed quest once and shows success only after the API responds', async () => {
  const pending = deferred();
  const accept = vi.fn(() => pending.promise);
  const user = renderJourney('/discover', {
    'POST /api/v1/recommendations': () => json({ quest }),
    'POST /api/v1/adventures': accept,
  });
  await user.click(await screen.findByRole('button', { name: 'Surprise me' }));
  const acceptButton = await screen.findByRole('button', { name: 'Accept quest' });
  await user.click(acceptButton);
  expect(screen.getByRole('status').textContent).toMatch(/Accepting your quest/);
  expect(acceptButton.disabled).toBe(true);
  await user.click(acceptButton);
  expect(accept).toHaveBeenCalledExactlyOnceWith({ questId: quest._id }, expect.any(Object));
  await act(async () => { pending.resolve(json({ adventure: { ...adventure, status: 'accepted', promisedXp: 15 } }, 201)); });
  await screen.findByText(/Quest accepted/);
  expect(screen.queryByRole('button', { name: 'Accept quest' })).toBeNull();
});

function journalPage(entry = adventure) {
  return json({ adventures: [entry], pagination: { page: 1, limit: 6, total: 1, totalPages: 1 } });
}

test('submits a journal reflection, rating and image URL and renders the saved values', async () => {
  const entry = { reflection: 'The afternoon felt quieter.', experienceRating: 5, imageUrl: 'https://example.test/postcard.webp' };
  const save = vi.fn(() => json({ adventure: { ...adventure, ...entry } }));
  const user = renderJourney('/journal', {
    'GET /api/v1/adventures/journal': () => journalPage(),
    'PATCH /api/v1/adventures/adventure-1/journal': save,
  });
  await user.click(await screen.findByRole('button', { name: 'Add reflection' }));
  await user.type(screen.getByRole('textbox', { name: 'Personal reflection' }), entry.reflection);
  await user.selectOptions(screen.getByRole('combobox', { name: 'Experience rating' }), '5');
  await user.type(screen.getByRole('textbox', { name: 'Image URL (optional)' }), entry.imageUrl);
  await user.click(screen.getByRole('button', { name: 'Save entry' }));
  await screen.findByText('Journal entry saved.');
  expect(save).toHaveBeenCalledExactlyOnceWith(entry, expect.any(Object));
  expect(screen.getByText(entry.reflection)).toBeTruthy();
  expect(screen.getByText('Rated 5 of 5')).toBeTruthy();
  expect(screen.getByRole('link', { name: /Open image/ }).getAttribute('href')).toBe(entry.imageUrl);
});

test('keeps a failed journal edit available for retry and only patches the changed field', async () => {
  const original = { ...adventure, reflection: 'A private note.' };
  const saved = { ...original, reflection: 'An edit from another tab.', experienceRating: 4 };
  const save = vi.fn()
    .mockResolvedValueOnce(json({ error: { message: 'Unable to save right now.' } }, 500))
    .mockResolvedValueOnce(json({ adventure: saved }));
  const user = renderJourney('/journal', {
    'GET /api/v1/adventures/journal': () => journalPage(original),
    'PATCH /api/v1/adventures/adventure-1/journal': save,
  });
  await user.click(await screen.findByRole('button', { name: 'Edit entry' }));
  const rating = screen.getByRole('combobox', { name: 'Experience rating' });
  await user.selectOptions(rating, '4');
  await user.click(screen.getByRole('button', { name: 'Save entry' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/Unable to save/);
  expect(rating.value).toBe('4');
  await user.click(screen.getByRole('button', { name: 'Save entry' }));
  await screen.findByText(saved.reflection);
  expect(save.mock.calls.map(([body]) => body)).toEqual([{ experienceRating: 4 }, { experienceRating: 4 }]);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit entry' })));
});
