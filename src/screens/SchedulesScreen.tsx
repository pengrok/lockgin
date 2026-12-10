import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useStore, type StoreApi } from 'zustand';
import { canEditLockSettings } from '../domain/lock';
import { visibleSchedules } from '../domain/schedule';
import { dateKey } from '../domain/time';
import type { Minutes, Schedule } from '../domain/types';
import type { LockStoreState } from '../state/store';
import { Button, Card, colors, styles } from './ui';
import { guarded, useClock } from './useClock';

type Props = { store: StoreApi<LockStoreState>; now?: () => number };

const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];

export function toHHMM(m: Minutes): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** "HH:MM" → 분. 형식이 틀리면 null */
export function parseTimeInput(s: string): Minutes | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (min > 59 || h > 24 || (h === 24 && min > 0)) return null;
  return h * 60 + min;
}

function describe(s: Schedule, today: string): string {
  const days = [...s.days].sort().map(d => DAY_NAMES[d]).join('·');
  const base = `${days} ${toHHMM(s.start)}~${toHHMM(s.end)}`;
  if (s.activeFrom > today) return `${base} · 내일부터 적용`;
  if (s.activeUntil !== undefined) return `${base} · 내일부터 없어짐`;
  return base;
}

export function SchedulesScreen({ store, now = Date.now }: Props) {
  const app = useStore(store, s => s.app);
  const actions = store.getState();
  const [days, setDays] = useState<number[]>([]);
  const [start, setStart] = useState('21:00');
  const [end, setEnd] = useState('23:00');
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const t = useClock(now);
  const run = guarded(setError);
  const today = dateKey(t);
  const editable = canEditLockSettings(app.lock, t);
  const list = visibleSchedules(app.lock.schedules, t);

  const toggleDay = (d: number) => setDays(ds => (ds.includes(d) ? ds.filter(x => x !== d) : [...ds, d].sort()));

  const submit = () => {
    const s = parseTimeInput(start);
    const e = parseTimeInput(end);
    if (s === null || e === null) return setError('시각은 00:00~24:00 형식으로 적어 주세요');
    if (days.length === 0) return setError('요일을 하나 이상 골라 주세요');
    if (s === e) return setError('시작과 끝이 같을 수 없어요');
    setError(null);
    const rule = { days, start: s, end: e };
    void run(() => {
      if (editing) {
        actions.editSchedule(editing, rule);
        setNotice('변경은 내일부터 적용돼요');
        setEditing(null);
      } else {
        actions.addSchedule(rule);
        setNotice(null);
      }
      setDays([]);
    });
  };

  const startEdit = (s: Schedule) => {
    setEditing(s.id);
    setDays([...s.days]);
    setStart(toHHMM(s.start));
    setEnd(toHHMM(s.end));
  };

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      {!editable && <Text style={styles.error}>잠금 중에는 바꿀 수 없어요</Text>}
      {notice && <Text style={styles.label}>{notice}</Text>}

      <Card>
        <Text style={styles.big}>예약 목록</Text>
        {list.length === 0 && <Text style={styles.label}>아직 예약이 없어요</Text>}
        {list.map(s => (
          <View key={s.id} style={[styles.row, { justifyContent: 'space-between' }]}>
            <Text style={{ flexShrink: 1 }}>{describe(s, today)}</Text>
            {s.activeUntil === undefined && (
              <View style={styles.row}>
                <Button tone="plain" label="수정" disabled={!editable} onPress={() => startEdit(s)} />
                <Button
                  tone="danger"
                  label="삭제"
                  disabled={!editable}
                  onPress={() => void run(() => {
                    actions.deleteSchedule(s.id);
                    setNotice(s.activeFrom > today ? null : '변경은 내일부터 적용돼요');
                  })}
                />
              </View>
            )}
          </View>
        ))}
      </Card>

      <Card>
        <Text style={styles.big}>{editing ? '예약 수정' : '새 예약'}</Text>
        <View style={styles.row}>
          {DAY_NAMES.map((name, d) => {
            const on = days.includes(d);
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={name}
                accessibilityState={{ selected: on, disabled: !editable }}
                disabled={!editable}
                onPress={() => toggleDay(d)}
                style={{ padding: 10, borderRadius: 8, backgroundColor: on ? colors.accent : colors.line }}
              >
                <Text style={{ color: on ? '#fff' : colors.text }}>{name}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.row}>
          <TextInput accessibilityLabel="시작 시각" style={styles.input} value={start} onChangeText={setStart} editable={editable} />
          <Text>~</Text>
          <TextInput accessibilityLabel="끝 시각" style={styles.input} value={end} onChangeText={setEnd} editable={editable} />
        </View>
        <Text style={styles.label}>끝 시각이 시작보다 이르면 다음 날까지 이어져요. 수정과 삭제는 내일부터 적용돼요.</Text>
        {error && <Text style={styles.error}>{error}</Text>}
        <Button label={editing ? '수정 저장' : '예약 추가'} disabled={!editable} onPress={submit} />
      </Card>
    </ScrollView>
  );
}
