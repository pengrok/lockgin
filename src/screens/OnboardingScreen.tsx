import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, Text } from 'react-native';
import type { LockEngine, Permission, PermissionStatus } from '../engine/LockEngine';
import { Button, Card, styles } from './ui';

export const ACCESSIBILITY_DISCLOSURE =
  'Lockgin은 잠금 시간 동안 사용자가 고른 앱이 열리는 것을 막기 위해 접근성 서비스를 사용해요. 이 서비스로 지금 화면에 열린 앱이 무엇인지만 확인하고, 잠긴 앱이면 잠금 화면으로 돌려보내요. 화면 내용, 입력한 글자, 개인정보는 읽거나 저장하거나 보내지 않아요.';

const COPY: Record<Permission, { title: string; body: string }> = {
  screenTime: { title: '스크린타임 권한', body: '고른 앱을 잠그려면 스크린타임 권한이 필요해요.' },
  accessibility: { title: '접근성 서비스 사용 안내', body: ACCESSIBILITY_DISCLOSURE },
  deviceAdmin: { title: '기기 관리자 권한', body: '잠금 중에 Lockgin이 삭제되지 않도록 기기 관리자 권한을 사용해요.' },
  overlay: { title: '다른 앱 위에 표시', body: '폰 전체 잠금 화면을 띄우려면 다른 앱 위에 표시 권한이 필요해요.' },
};

export function OnboardingScreen({ engine }: { engine: LockEngine }) {
  const [missing, setMissing] = useState<Permission[] | null>(null);

  const apply = useCallback((s: PermissionStatus) => {
    setMissing(s.missing);
    if (s.granted) router.replace('/');
  }, []);
  const refresh = useCallback(async () => apply(await engine.getPermissionStatus()), [engine, apply]);

  useEffect(() => {
    let alive = true;
    const check = () => engine.getPermissionStatus().then(s => { if (alive) apply(s); });
    check();
    // 시스템 설정에서 권한을 켜고 돌아오면 자동으로 다시 확인한다
    const sub = AppState.addEventListener('change', state => { if (state === 'active') check(); });
    return () => { alive = false; sub.remove(); };
  }, [engine, apply]);

  if (!missing || missing.length === 0) return null;
  const step = missing[0];
  const copy = COPY[step];
  const request = async () => {
    await engine.requestPermission(step);
    await refresh();
  };

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={{ fontSize: 16, lineHeight: 24 }}>{copy.body}</Text>
        <Button label={step === 'accessibility' ? '동의하고 계속' : '허용하러 가기'} onPress={request} />
        <Button tone="plain" label="다시 확인" onPress={refresh} />
      </Card>
      <Text style={styles.label}>남은 단계 {missing.length}개</Text>
    </ScrollView>
  );
}
