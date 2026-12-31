import { expect, it } from 'vitest';

import dummy from '../../design/windowsweep-click-dummy/app.js?raw';
import words from '../i18n/locales/en/shell.json';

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
