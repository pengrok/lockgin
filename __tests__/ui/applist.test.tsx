import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppList, type AppSelection } from '../../src/ui/AppList';

const apps = ['a', 'b', 'c', 'd', 'e'].map(x => ({ packageName: `com.${x}`, label: x.toUpperCase() }));

async function setup(initial: AppSelection, disabled = false) {
  let value = initial;
  const onChange = (v: AppSelection) => { value = v; };
  const r = await render(<AppList apps={apps} value={value} onChange={onChange} disabled={disabled} />);
  return { get: () => value, rerender: () => r.rerender(<AppList apps={apps} value={value} onChange={onChange} disabled={disabled} />) };
}

test('select all means lock everything, including apps installed later', async () => {
  const s = await setup({ allExcept: false, packages: [] });
  await fireEvent.press(screen.getByRole('checkbox', { name: '전체 선택' }));
  expect(s.get()).toEqual({ allExcept: true, packages: [] });
});

test('after select all, unchecking one app adds it as an exception', async () => {
  const s = await setup({ allExcept: true, packages: [] });
  await fireEvent.press(screen.getByRole('checkbox', { name: 'C' }));
  expect(s.get()).toEqual({ allExcept: true, packages: ['com.c'] });
  await s.rerender();
  expect(screen.getByRole('checkbox', { name: 'C' })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'A' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: '전체 선택' })).not.toBeChecked();
});

test('select all toggles off when everything is checked', async () => {
  const s = await setup({ allExcept: true, packages: [] });
  expect(screen.getByRole('checkbox', { name: '전체 선택' })).toBeChecked();
  await fireEvent.press(screen.getByRole('checkbox', { name: '전체 선택' }));
  expect(s.get()).toEqual({ allExcept: false, packages: [] });
});

test('without select all, checking an app adds it to the lock list', async () => {
  const s = await setup({ allExcept: false, packages: [] });
  await fireEvent.press(screen.getByRole('checkbox', { name: 'A' }));
  expect(s.get()).toEqual({ allExcept: false, packages: ['com.a'] });
});

test('disabled list ignores presses', async () => {
  const s = await setup({ allExcept: false, packages: [] }, true);
  await fireEvent.press(screen.getByRole('checkbox', { name: '전체 선택' }));
  expect(s.get()).toEqual({ allExcept: false, packages: [] });
});
