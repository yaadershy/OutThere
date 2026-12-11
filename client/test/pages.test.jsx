// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { AuthProvider } from '../src/auth/AuthProvider.jsx';
import DashboardPage from '../src/pages/DashboardPage.jsx';
import PassportPage from '../src/pages/PassportPage.jsx';
import AuthPage from '../src/pages/AuthPage.jsx';

const profile = {
  id: 'test-user',
  name: 'Anita Test',
  email: 'anita@example.com',
  interests: ['exploration'],
  preferences: { mood: 'calm', availableMinutes: 45, maxBudgetInr: 0, company: 'solo' },
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const questDetails = {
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

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderApp(path, handlers, { routeState } = {}) {
  const fetch = vi.fn(async (url, options) => {
    const parsed = new URL(url, 'http://localhost');
    if (parsed.pathname === '/api/v1/auth/me') return json({ user: profile });
    const key = `${options.method ?? 'GET'} ${parsed.pathname}`;
    const handler = handlers.get(key);
    if (!handler) throw new Error(`Unexpected request: ${key}`);
    return handler(options.body ? JSON.parse(options.body) : undefined, options, parsed);
  });
  vi.stubGlobal('fetch', fetch);
  render(
    <MemoryRouter initialEntries={[{ pathname: path, state: routeState }]}>
      <AuthProvider>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/passport" element={<PassportPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/discover" element={<div>Discover destination</div>} />
          <Route path="/journal" element={<div>Journal destination</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
  return { fetch, user: userEvent.setup() };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function activeAdventure(id = 'adventure-1') {
  return {
    _id: id,
    quest: questDetails._id,
    questCategory: questDetails.category,
    questDetails,
    status: 'accepted',
    acceptedAt: '2026-12-10T10:00:00.000Z',
    promisedXp: 15,
    awardedXp: 0,
  };
}

function dashboardHandlers({ active = [activeAdventure()], complete, abandon } = {}) {
  return new Map([
    ['GET /api/v1/adventures/active', () => json({
      adventures: active,
      pagination: { page: 1, limit: 4, total: active.length, totalPages: 1 },
    })],
    ['GET /api/v1/adventures/progress', () => json({
      totalCompleted: 2,
      totalXp: 30,
      achievements: ['first-adventure'],
      achievementProgress: [],
      stamps: [{ category: 'exploration', earnedAt: '2026-12-01T12:00:00.000Z' }],
      categoryCounts: [{ category: 'exploration', completions: 2 }],
    })],
    ['GET /api/v1/adventures/journal', () => json({
      adventures: [{ ...activeAdventure('recent-1'), status: 'completed', completedAt: '2026-12-01T12:00:00.000Z', awardedXp: 15 }],
      pagination: { page: 1, limit: 3, total: 1, totalPages: 1 },
    })],
    ...(complete ? [['POST /api/v1/adventures/adventure-1/complete', complete]] : []),
    ...(abandon ? [['POST /api/v1/adventures/adventure-1/abandon', abandon]] : []),
  ]);
}

test('dashboard completes an active adventure and refreshes progress', async () => {
  const active = [activeAdventure()];
  const complete = vi.fn(() => {
    const [adventure] = active.splice(0, 1);
    return json({ adventure: { ...adventure, status: 'completed', awardedXp: 15, completedAt: '2026-12-10T12:00:00.000Z' } });
  });
  const handlers = dashboardHandlers({ active, complete });
  const progress = vi.fn(handlers.get('GET /api/v1/adventures/progress'));
  handlers.set('GET /api/v1/adventures/progress', progress);
  const { user } = renderApp('/dashboard', handlers);

  await user.click(await screen.findByRole('button', { name: 'Complete quest' }));
  await screen.findByText(/Quest completed\. 15 XP earned\./);
  await screen.findByRole('heading', { name: 'No active adventures' });
  await waitFor(() => expect(progress).toHaveBeenCalledTimes(2));
  expect(complete).toHaveBeenCalledTimes(1);
  expect(complete.mock.calls[0][0]).toEqual({});
});

test('dashboard requires confirmation before abandoning and restores focus when cancelled', async () => {
  const abandon = vi.fn(() => json({ adventure: { ...activeAdventure(), status: 'abandoned' } }));
  const { user } = renderApp('/dashboard', dashboardHandlers({ abandon }));

  const abandonButton = await screen.findByRole('button', { name: 'Abandon quest' });
  await user.click(abandonButton);
  expect(screen.getByText('Abandon this adventure? It will leave your active list.')).toBeTruthy();
  expect(abandon).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Keep adventure' }));
  await waitFor(() => expect(document.activeElement?.textContent).toMatch(/Abandon quest/));
  expect(abandon).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Abandon quest' }));
  await user.click(screen.getByRole('button', { name: 'Abandon adventure' }));
  expect(abandon).toHaveBeenCalledTimes(1);
  expect(abandon.mock.calls[0][0]).toBeUndefined();
  await screen.findByText('Adventure abandoned.');
});

test('dashboard paginates active adventures', async () => {
  const first = activeAdventure('adventure-1');
  const second = { ...activeAdventure('adventure-2'), questDetails: { ...questDetails, _id: 'quest-2', title: 'The Second Turn' } };
  const handlers = dashboardHandlers({ active: [first] });
  handlers.set('GET /api/v1/adventures/active', (_body, _options, url) => {
    const page = Number(url.searchParams.get('page'));
    return json({
      adventures: [page === 2 ? second : first],
      pagination: { page, limit: 4, total: 2, totalPages: 2 },
    });
  });
  const { user } = renderApp('/dashboard', handlers);

  await screen.findByRole('heading', { name: 'The Unfamiliar Turn' });
  await user.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByRole('heading', { name: 'The Second Turn' });
  expect(screen.getByText('Page 2 of 2')).toBeTruthy();
});

test('passport renders totals, stamps, earned achievements and progress', async () => {
  const handlers = new Map([
    ['GET /api/v1/adventures/progress', () => json({
      totalCompleted: 2,
      totalXp: 30,
      achievements: ['first-adventure'],
      achievementProgress: [
        { id: 'first-adventure', title: 'First Step', description: 'Complete your first adventure.', current: 1, goal: 1, earned: true },
        { id: 'wanderer', title: 'Wanderer', description: 'Complete five exploration quests.', current: 2, goal: 5, earned: false },
      ],
      stamps: [{ category: 'exploration', earnedAt: '2026-12-01T12:00:00.000Z' }],
      categoryCounts: [{ category: 'exploration', completions: 2 }],
    })],
  ]);
  renderApp('/passport', handlers);

  await screen.findByRole('heading', { name: 'Adventure Passport' });
  expect(await screen.findByText('Completed adventures')).toBeTruthy();
  expect(screen.getByText('Total XP')).toBeTruthy();
  expect(screen.getByText('Explored categories')).toBeTruthy();
  expect(screen.getByText('Earned passport stamps')).toBeTruthy();
  expect(screen.getByText('First Step')).toBeTruthy();
  expect(screen.getByText('Earned')).toBeTruthy();
  expect(screen.getByText('Wanderer')).toBeTruthy();
  expect(screen.getByText('Locked')).toBeTruthy();
  expect(screen.getByText('2 / 5')).toBeTruthy();
  expect(screen.getByRole('progressbar', { name: 'Wanderer progress' }).getAttribute('value')).toBe('2');
});

test('login redirects only to allowlisted return paths', async () => {
  const login = vi.fn(() => json({ user: profile }));

  function renderLogin(routeState) {
    const fetch = vi.fn(async (url, options) => {
      const parsed = new URL(url, 'http://localhost');
      if (parsed.pathname === '/api/v1/auth/me') {
        return json({ error: { code: 'AUTH_REQUIRED', message: 'Sign in required.' } }, 401);
      }
      if (`${options.method ?? 'GET'} ${parsed.pathname}` === 'POST /api/v1/auth/login') return login();
      throw new Error(`Unexpected request: ${options.method} ${parsed.pathname}`);
    });
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: routeState }]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/discover" element={<div>Discover destination</div>} />
            <Route path="/journal" element={<div>Journal destination</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
    return userEvent.setup();
  }

  async function signIn(routeState) {
    const user = renderLogin(routeState);
    await user.type(await screen.findByLabelText('Email'), 'anita@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery staple');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
  }

  await signIn({ returnTo: '/journal' });
  await screen.findByText('Journal destination');
  expect(login).toHaveBeenCalledTimes(1);
  cleanup();
  vi.unstubAllGlobals();

  await signIn({ returnTo: 'https://evil.example/phish' });
  await screen.findByText('Discover destination');
  expect(login).toHaveBeenCalledTimes(2);
});
