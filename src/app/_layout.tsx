import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { buildEnforcementPlan } from '../domain/plan';
import { getEngine } from '../engine';
import { lockStore, useLockStore } from '../state/store';

export default function RootLayout() {
  const hydrated = useLockStore(s => s.hydrated);
  useEffect(() => {
    void lockStore.getState().hydrate();
    // 앱으로 돌아올 때마다 네이티브에 최신 계획을 다시 보낸다
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && lockStore.getState().hydrated) {
        void getEngine().sync(buildEnforcementPlan(lockStore.getState().app, Date.now()));
      }
    });
    return () => sub.remove();
  }, []);
  if (!hydrated) return null;
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Lockgin' }} />
      <Stack.Screen name="schedules" options={{ title: '예약' }} />
      <Stack.Screen name="targets" options={{ title: '잠글 앱' }} />
      <Stack.Screen name="onboarding" options={{ title: '권한 설정' }} />
    </Stack>
  );
}
