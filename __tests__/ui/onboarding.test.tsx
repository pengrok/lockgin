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
