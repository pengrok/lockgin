import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { HomeScreen } from '../../src/screens/HomeScreen';
import { FakeEngine } from '../../src/engine/FakeEngine';
import { createLockStore } from '../../src/state/store';
import { formatDuration } from '../../src/screens/format';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));

const now = new Date('2026-12-10T10:00:00').getTime();

beforeEach(async () => {
  await require('@react-native-async-storage/async-storage').clear();
});

async function setup() {
  const store = createLockStore({ now: () => now, newId: () => 'x', onChange: () => {} });
  await store.getState().hydrate();
  const engine = new FakeEngine();
  await render(<HomeScreen store={store} engine={engine} now={() => now} />);
  await act(async () => {});
  return { store, engine };
}

test('starting a 1h timer shows locked status and enables emergency button', async () => {
  await setup();
  await fireEvent.press(screen.getByText('1시간'));
  expect(screen.getByText(/^잠금 중 · /)).toBeTruthy();
  const btn = screen.getByRole('button', { name: '긴급 해제 (오늘 2회 남음)' });
  expect(btn).toBeEnabled();
});

test('emergency button disabled when not locked', async () => {
  await setup();
  expect(screen.getByText('잠금 해제됨')).toBeTruthy();
  expect(screen.getByRole('button', { name: '긴급 해제 (오늘 2회 남음)' })).toBeDisabled();
});

test('custom timer accepts days, hours and minutes', async () => {
  const { store } = await setup();
  await fireEvent.changeText(screen.getByLabelText('일'), '7');
  await fireEvent.changeText(screen.getByLabelText('시간'), '0');
  await fireEvent.changeText(screen.getByLabelText('분'), '0');
  await fireEvent.press(screen.getByText('시작'));
  expect(store.getState().app.lock.timers[0].end).toBe(now + 7 * 24 * 3600_000);
});

test('custom timer over a week shows error', async () => {
  const { store } = await setup();
  await fireEvent.changeText(screen.getByLabelText('일'), '8');
  await fireEvent.press(screen.getByText('시작'));
  expect(store.getState().app.lock.timers).toHaveLength(0);
  expect(screen.getByText('5분에서 7일 사이로 정해 주세요')).toBeTruthy();
});

test('stats render in hours and minutes', () => {
  expect(formatDuration(85 * 60_000)).toBe('1시간 25분');
  expect(formatDuration(0)).toBe('0분');
});

test('redirects to onboarding when permissions missing', async () => {
  const { router } = require('expo-router');
  const store = createLockStore({ now: () => now, newId: () => 'x', onChange: () => {} });
  await store.getState().hydrate();
  const engine = new FakeEngine();
  engine.status = { granted: false, missing: ['accessibility'] };
  await render(<HomeScreen store={store} engine={engine} now={() => now} />);
  await act(async () => {});
  expect(router.replace).toHaveBeenCalledWith('/onboarding');
});
