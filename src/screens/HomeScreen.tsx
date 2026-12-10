import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useStore, type StoreApi } from 'zustand';
import { emergenciesLeft, getLockStatus, TIMER_MAX_MINUTES, TIMER_MIN_MINUTES } from '../domain/lock';
import { computeStats } from '../domain/stats';
import type { LockEngine } from '../engine/LockEngine';
import type { LockStoreState } from '../state/store';
import { formatClock, formatDuration } from './format';
import { Button, Card, styles } from './ui';
import { useClock } from './useClock';

type Props = { store: StoreApi<LockStoreState>; engine: LockEngine; now?: () => number };

const PRESETS = [
  { label: '30분', minutes: 30 },
  { label: '1시간', minutes: 60 },
  { label: '2시간', minutes: 120 },
];

export function HomeScreen({ store, engine, now = Date.now }: Props) {
  const app = useStore(store, s => s.app);
  const actions = store.getState();
  const [days, setDays] = useState('0');
  const [hours, setHours] = useState('1');
  const [mins, setMins] = useState('0');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    engine.getPermissionStatus().then(p => {
      if (alive && !p.granted) router.replace('/onboarding');
    });
    return () => { alive = false; };
  }, [engine]);

  const t = useClock(now);
  const status = getLockStatus(app.lock, t);
  const left = emergenciesLeft(app.lock, t);
  // 통계는 분 단위로만 바뀌므로 1분에 한 번만 다시 계산한다
  const minute = Math.floor(t / 60_000);
  const stats = useMemo(() => computeStats(app.lock, app.firstUseAt, minute * 60_000), [app, minute]);
  const noTarget = app.target.platform === 'ios'
    ? app.target.selection === null
    : app.target.mode === 'apps' && !app.target.allExcept && app.target.packages.length === 0;

  const statusText = !status.inLockPeriod
    ? '잠금 해제됨'
    : status.emergencyUntil
      ? `긴급 해제 중 · ${Math.ceil((status.emergencyUntil - t) / 60_000)}분 남음`
      : `잠금 중 · ${formatClock(status.periodEnd!, t)}까지`;

  const start = (minutes: number) => {
    setError(null);
    actions.startTimer(minutes);
  };
  const startCustom = () => {
    const total = (Number(days) || 0) * 1440 + (Number(hours) || 0) * 60 + (Number(mins) || 0);
    if (total < TIMER_MIN_MINUTES || total > TIMER_MAX_MINUTES) {
      setError('5분에서 7일 사이로 정해 주세요');
      return;
    }
    start(total);
  };

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card>
        <Text style={styles.title}>{statusText}</Text>
        {noTarget && <Text style={styles.error}>잠글 앱을 아직 고르지 않았어요</Text>}
        <Button
          label={`긴급 해제 (오늘 ${left}회 남음)`}
          tone="danger"
          disabled={!status.enforced || left === 0}
          onPress={() => {
            try { actions.useEmergency(); } catch { setError('지금은 긴급 해제를 쓸 수 없어요'); }
          }}
        />
      </Card>

      <Card>
        <Text style={styles.big}>타이머로 잠그기</Text>
        <View style={styles.row}>
          {PRESETS.map(p => <Button key={p.label} label={p.label} onPress={() => start(p.minutes)} />)}
        </View>
        <View style={styles.row}>
          <TextInput accessibilityLabel="일" style={styles.input} keyboardType="number-pad" value={days} onChangeText={setDays} />
          <Text>일</Text>
          <TextInput accessibilityLabel="시간" style={styles.input} keyboardType="number-pad" value={hours} onChangeText={setHours} />
          <Text>시간</Text>
          <TextInput accessibilityLabel="분" style={styles.input} keyboardType="number-pad" value={mins} onChangeText={setMins} />
          <Text>분</Text>
          <Button label="시작" onPress={startCustom} />
        </View>
        {error && <Text style={styles.error}>{error}</Text>}
      </Card>

      <Card>
        <Text style={styles.big}>잠금 시간</Text>
        <View style={styles.row}>
          <Stat label="오늘" value={formatDuration(stats.todayMs)} />
          <Stat label="이번 주" value={formatDuration(stats.weekMs)} />
          <Stat label="누적" value={formatDuration(stats.totalMs)} />
        </View>
      </Card>

      <Card>
        {status.inLockPeriod && <Text style={styles.label}>잠금 중에는 바꿀 수 없어요</Text>}
        <Button tone="plain" label="예약" onPress={() => router.push('/schedules')} />
        <Button tone="plain" label="잠글 앱" onPress={() => router.push('/targets')} />
      </Card>
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.big}>{value}</Text>
    </View>
  );
}
