import { describe, expect, it } from 'vitest';

import dummy from '../../design/windowsweep-click-dummy/app.js?raw';
import words from '../i18n/locales/en/shell.json';
import { floorView, type FloorSeen } from './floor-view';

const below: FloorSeen = {
  verdict: 'notice',
  mode: 'block',
  minVersion: '1.6.0',
  installedVersion: '1.5.0',
  startsLeft: 3,
  noticeDismissed: false,
};
const versions = { installed: '1.5.0', required: '1.6.0' };

describe('the lowest accepted version on screen', () => {
  it('names the starts still left before the block, one fewer than the count', () => {
    expect(floorView(below)).toEqual({ kind: 'notice', ...versions, startsLeft: 2 });
    expect(floorView({ ...below, startsLeft: 1 })).toMatchObject({ startsLeft: 0 });
  });

  it('names no limit while the version is only observed', () => {
    expect(floorView({ ...below, mode: 'observe' })).toMatchObject({ startsLeft: null });
  });

  it('blocks only on a block verdict, dismissed notice or not', () => {
    expect(floorView({ ...below, verdict: 'block', noticeDismissed: true })).toEqual({
      kind: 'block',
      ...versions,
    });
  });

  it('shows nothing when allowed, waiting, dismissed, unread or without a version', () => {
    for (const quiet of [
      null,
      { ...below, verdict: 'allow' as const },
      { ...below, verdict: 'wait' as const },
      { ...below, noticeDismissed: true },
      { ...below, verdict: 'block' as const, minVersion: null },
    ]) {
      expect(floorView(quiet)).toEqual({ kind: 'none' });
    }
  });
});

it('uses the words the click dummy shows', () => {
  const values: Record<string, string> = { installed: '1.5.0', required: '1.6.0', starts: '2' };
  const floorWords = Object.entries(words).filter(([key]) => key.startsWith('floor.'));
  expect(floorWords).toHaveLength(5);
  for (const [, text] of floorWords) {
    expect(dummy).toContain(
      text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => values[name] ?? '')
    );
  }
});
