import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { lockStore, useLockStore } from '../state/store';

export default function RootLayout() {
  const hydrated = useLockStore(s => s.hydrated);
  useEffect(() => { void lockStore.getState().hydrate(); }, []);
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
