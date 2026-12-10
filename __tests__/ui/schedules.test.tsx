import { fireEvent, render, screen } from '@testing-library/react-native';
import { SchedulesScreen } from '../../src/screens/SchedulesScreen';
import { createLockStore } from '../../src/state/store';
import { parseHHMM } from '../../src/domain/time';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const t = (s: string) => new Date(s).getTime();
let ids = 0;

beforeEach(async () => {
  await require('@react-native-async-storage/async-storage').clear();
});

async function setup(at: string) {
  let clock = t('2026-12-09T09:00:00');
  const store = createLockStore({ now: () => clock, newId: () => `id${++ids}`, onChange: () => {} });
  await store.getState().hydrate();
  store.getState().addSchedule({ days: [3], start: parseHHMM('21:00'), end: parseHHMM('22:00') });
  clock = t(at);
  await render(<SchedulesScreen store={store} now={() => clock} />);
  return store;
}

test('adds a schedule from the form', async () => {
  const store = await setup('2026-12-10T10:00:00');
  await fireEvent.press(screen.getByRole('button', { name: '월' }));
  await fireEvent.changeText(screen.getByLabelText('시작 시각'), '07:00');
  await fireEvent.changeText(screen.getByLabelText('끝 시각'), '08:30');
  await fireEvent.press(screen.getByRole('button', { name: '예약 추가' }));
  const added = store.getState().app.lock.schedules.at(-1)!;
  expect(added).toMatchObject({ days: [0], start: 420, end: 510 });
});

test('delete shows next-day notice and keeps today\'s schedule listed', async () => {
  const store = await setup('2026-12-10T10:00:00');
  await fireEvent.press(screen.getByRole('button', { name: '삭제' }));
  expect(screen.getByText('변경은 내일부터 적용돼요')).toBeTruthy();
  expect(store.getState().app.lock.schedules[0].activeUntil).toBe('2026-12-11');
  expect(screen.getByText(/목 21:00~22:00/)).toBeTruthy();
  expect(screen.getByText(/내일부터 없어짐/)).toBeTruthy();
});

test('controls disabled during lock', async () => {
  await setup('2026-12-10T21:30:00');
  expect(screen.getByText('잠금 중에는 바꿀 수 없어요')).toBeTruthy();
  expect(screen.getByRole('button', { name: '예약 추가' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();
});

test('invalid time shows error', async () => {
  const store = await setup('2026-12-10T10:00:00');
  await fireEvent.press(screen.getByRole('button', { name: '월' }));
  await fireEvent.changeText(screen.getByLabelText('시작 시각'), '25:00');
  await fireEvent.press(screen.getByRole('button', { name: '예약 추가' }));
  expect(screen.getByText('시각은 00:00~24:00 형식으로 적어 주세요')).toBeTruthy();
  expect(store.getState().app.lock.schedules).toHaveLength(1);
});
