import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { OnboardingScreen, ACCESSIBILITY_DISCLOSURE } from '../../src/screens/OnboardingScreen';
import { FakeEngine } from '../../src/engine/FakeEngine';

jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));

test('accessibility permission requested only after consent', async () => {
  const engine = new FakeEngine();
  engine.status = { granted: false, missing: ['accessibility', 'deviceAdmin'] };
  await render(<OnboardingScreen engine={engine} />);
  await act(async () => {});
  expect(screen.getByText(ACCESSIBILITY_DISCLOSURE)).toBeTruthy();
  expect(engine.requested).toEqual([]);
  await fireEvent.press(screen.getByRole('button', { name: '동의하고 계속' }));
  expect(engine.requested).toEqual(['accessibility']);
});

test('device admin step explains purpose and requests on press', async () => {
  const engine = new FakeEngine();
  engine.status = { granted: false, missing: ['deviceAdmin'] };
  await render(<OnboardingScreen engine={engine} />);
  await act(async () => {});
  expect(screen.getByText('잠금 중에 Lockgin이 삭제되지 않도록 기기 관리자 권한을 사용해요.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: '허용하러 가기' }));
  expect(engine.requested).toEqual(['deviceAdmin']);
});

test('goes home when everything is granted', async () => {
  const { router } = require('expo-router');
  await render(<OnboardingScreen engine={new FakeEngine()} />);
  await act(async () => {});
  expect(router.replace).toHaveBeenCalledWith('/');
});

test('re-checks permissions when the app comes back from Settings', async () => {
  const { AppState } = require('react-native');
  const listeners: ((s: string) => void)[] = [];
  const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_e: unknown, cb: unknown) => {
    listeners.push(cb as (s: string) => void);
    return { remove: jest.fn() } as never;
  });
  const engine = new FakeEngine();
  engine.status = { granted: false, missing: ['accessibility', 'deviceAdmin'] };
  await render(<OnboardingScreen engine={engine} />);
  await act(async () => {});
  expect(screen.getByText('남은 단계 2개')).toBeTruthy();

  engine.status = { granted: false, missing: ['deviceAdmin'] }; // 설정에서 접근성을 켜고 돌아옴
  await act(async () => { listeners.forEach(l => l('active')); });
  expect(screen.getByText('남은 단계 1개')).toBeTruthy();
  spy.mockRestore();
});
