import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export const colors = { bg: '#F6F7F9', card: '#FFFFFF', text: '#111827', sub: '#6B7280', accent: '#2563EB', danger: '#DC2626', line: '#E5E7EB' };

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Button({ label, onPress, disabled, tone = 'accent' }: {
  label: string; onPress: () => void; disabled?: boolean; tone?: 'accent' | 'danger' | 'plain';
}) {
  const bg = tone === 'plain' ? colors.line : tone === 'danger' ? colors.danger : colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { backgroundColor: bg, opacity: disabled ? 0.4 : 1 }]}
    >
      <Text style={[styles.buttonText, tone === 'plain' && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flexGrow: 1, backgroundColor: colors.bg, padding: 16, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, gap: 10 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  label: { fontSize: 14, color: colors.sub },
  big: { fontSize: 18, fontWeight: '600', color: colors.text },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  button: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, minWidth: 56, textAlign: 'center' },
  error: { color: colors.danger, fontSize: 13 },
});
