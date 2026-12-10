import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { TargetsScreen } from '../../src/screens/TargetsScreen';
import { FakeEngine } from '../../src/engine/FakeEngine';
import { createLockStore } from '../../src/state/store';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const now = new Date('2026-12-10T10:00:00').getTime();
beforeEach(async () => { await require('@react-native-async-storage/async-storage').clear(); });

async function setup(platform: 'ios' | 'android') {
  const store = createLockStore({ now: () => now, newId: () => 'x', onChange: () => {} });
  await store.getState().hydrate();
  store.getState().setTarget(platform === 'ios' ? { platform: 'ios', selection: null } : { platform: 'android', mode: 'apps', allExcept: false, packages: [] });
  const engine = new FakeEngine();
  await render(<TargetsScreen store={store} engine={engine} now={() => now} />);
  await act(async () => {});
  return store;
}

test('android: full lock mode', async () => {
  const store = await setup('android');
  await fireEvent.press(screen.getByRole('radio', { name: '폰 전체 잠금' }));
  expect(store.getState().app.target).toEqual({ platform: 'android', mode: 'full', allExcept: false, packages: [] });
});

test('android: select all then uncheck one saves packages', async () => {
  const store = await setup('android');
  await fireEvent.press(screen.getByRole('checkbox', { name: '전체 선택' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: '카카오톡' }));
  expect(store.getState().app.target).toEqual({ platform: 'android', mode: 'apps', allExcept: true, packages: ['com.kakao.talk'] });
});

test('ios: picker button stores selection', async () => {
  const store = await setup('ios');
  await fireEvent.press(screen.getByRole('button', { name: '잠글 앱 고르기' }));
  expect(store.getState().app.target).toEqual({ platform: 'ios', selection: 'fake-selection' });
});

test('locked: controls disabled', async () => {
  const store = createLockStore({ now: () => now, newId: () => 'x', onChange: () => {} });
  await store.getState().hydrate();
  store.getState().setTarget({ platform: 'android', mode: 'apps', allExcept: false, packages: [] });
  store.getState().startTimer(60);
  await render(<TargetsScreen store={store} engine={new FakeEngine()} now={() => now + 1} />);
  await act(async () => {});
  expect(screen.getByText('잠금 중에는 바꿀 수 없어요')).toBeTruthy();
  expect(screen.getByRole('radio', { name: '폰 전체 잠금' })).toBeDisabled();
});
