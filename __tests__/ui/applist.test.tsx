import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppList } from '../../src/ui/AppList';

const apps = ['a', 'b', 'c', 'd', 'e'].map(x => ({ packageName: `com.${x}`, label: x.toUpperCase() }));

test('select all checks every app, then unchecking one leaves the rest', async () => {
  let selected: string[] = [];
  const onChange = (s: string[]) => { selected = s; };
  const { rerender } = await render(<AppList apps={apps} selected={selected} onChange={onChange} disabled={false} />);
  await fireEvent.press(screen.getByRole('checkbox', { name: '전체 선택' }));
  expect(selected).toHaveLength(5);
  await rerender(<AppList apps={apps} selected={selected} onChange={onChange} disabled={false} />);
  await fireEvent.press(screen.getByRole('checkbox', { name: 'C' }));
  expect(selected).toEqual(['com.a', 'com.b', 'com.d', 'com.e']);
});

test('select all toggles off when all selected', async () => {
  let selected = apps.map(a => a.packageName);
  await render(<AppList apps={apps} selected={selected} onChange={s => { selected = s; }} disabled={false} />);
  expect(screen.getByRole('checkbox', { name: '전체 선택' })).toBeChecked();
  await fireEvent.press(screen.getByRole('checkbox', { name: '전체 선택' }));
  expect(selected).toEqual([]);
});

test('disabled list ignores presses', async () => {
  let selected: string[] = [];
  await render(<AppList apps={apps} selected={selected} onChange={s => { selected = s; }} disabled />);
  await fireEvent.press(screen.getByRole('checkbox', { name: '전체 선택' }));
  expect(selected).toEqual([]);
});
