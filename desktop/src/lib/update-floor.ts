/**
 * Update flow layer 3: the lowest version still accepted, held on Native Update. The package reads it
 * after the first paint of a start and when the window comes back, never on a timer. It catches a copy
 * that the updater and the release record both failed to move.
 *
 * 🔴 The client loads by a dynamic import, so a build without the key never pulls it in.
 */

import type { AppFloor, FloorStepOutcome, FloorView } from 'native-update-client/tauri';

import { buildVersion, nativeUpdateKey, whiteLabelKey } from './config';
import { errorText, logger } from './logger';
import { readStored, writeStored } from './storage';
import { checkForUpdate, LATER_CHECK_TIMEOUT_MS } from './updater';

const SERVER_URL = 'https://nativeupdatebe.aoneahsan.com/api';
const STORE_KEY = 'windowsweep:update-floor';

interface Source {
  key: string;
  version: string;
}

let opened: Promise<AppFloor | null> | null = null;
/** The press on Update, given by the screen that shows its progress. */
let install: (() => Promise<FloorStepOutcome>) | null = null;

/** A shipped window reads for itself. A browser reads only in development, as the version it claims. */
async function source(): Promise<Source | null> {
  // A client's branded build is not ours to hold to a version.
  if (whiteLabelKey) return null;
  if ('__TAURI_INTERNALS__' in window) {
    return nativeUpdateKey ? { key: nativeUpdateKey, version: buildVersion } : null;
  }
  if (!import.meta.env.DEV) return null;
  return (await import('./dev-floor')).devFloorSource();
}

/** Layer 1 again, now: a found update downloads behind the window and installs when it closes. */
async function stageUpdate(): Promise<FloorStepOutcome> {
  const outcome = await checkForUpdate(LATER_CHECK_TIMEOUT_MS);
  if (outcome.kind === 'available') return { result: 'staged' };
  return outcome.kind === 'none'
    ? { result: 'none', code: 'UPDATE_NOT_AVAILABLE' }
    : { result: 'failed', code: 'UPDATE_CHECK_SKIPPED' };
}

async function open(): Promise<AppFloor | null> {
  const from = await source();
  if (!from) return null;
  const { createTauriFloor } = await import('native-update-client/tauri');
  return createTauriFloor({
    serverUrl: SERVER_URL,
    apiKey: from.key,
    version: from.version,
    storageKey: STORE_KEY,
    storage: {
      get: (name) => Promise.resolve(readStored<string | null>(name, null)),
      set: (name, value) => {
        writeStored(name, value);
        return Promise.resolve();
      },
    },
    selfUpdate: stageUpdate,
    updateNow: () => install?.() ?? Promise.resolve({ result: 'unsupported' }),
    logger: { warn: (message) => logger.warn(`update floor: ${message}`) },
  });
}

/** Hand each answer to the screen. Returns the function that stops it. */
export function watchUpdateFloor(onView: (view: FloorView) => void): () => void {
  let active = true;
  let stop: (() => void) | undefined;
  opened ??= open();
  opened
    .then((floor) => {
      if (active) stop = floor?.watch(onView);
    })
    .catch((error: unknown) => {
      opened = null;
      logger.warn('update floor did not load', { error: errorText(error) });
    });
  return () => {
    active = false;
    stop?.();
  };
}

/** Hide the notice until the next start. */
export function dismissFloorNotice(): void {
  void opened?.then((floor) => floor?.dismissNotice());
}

/** Update, from the notice or the block: `run` installs, and the result is kept for the report. */
export async function updateFromFloor(run: () => Promise<FloorStepOutcome>): Promise<void> {
  install = run;
  try {
    await (await opened)?.updateNow();
  } catch (error) {
    logger.warn('update from the floor failed', { error: errorText(error) });
  }
}
