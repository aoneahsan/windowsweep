/**
 * Update flow layer 3: the lowest version still accepted, read from Native Update after the first
 * paint of a start and when the window comes back. Never on a timer. It catches a copy that the
 * updater and the release record both failed to move.
 *
 * 🔴 The client loads by a dynamic import, so a build without the key never pulls it in.
 */

import type { FloorStepOutcome, UpdateFloorController } from 'native-update/update-floor';

import { buildVersion, nativeUpdateKey, whiteLabelKey } from './config';
import { floorView, type FloorView } from './floor-view';
import { errorText, logger } from './logger';
import { readStored, writeStored } from './storage';
import { checkForUpdate, LATER_CHECK_TIMEOUT_MS } from './updater';

const SERVER_URL = 'https://nativeupdatebe.aoneahsan.com/api';
const STORE_KEY = 'windowsweep:update-floor';

type Trigger = 'cold-start' | 'resume';
interface Source {
  key: string;
  version: string;
}

let controller: Promise<UpdateFloorController> | null = null;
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

async function create({ key, version }: Source): Promise<UpdateFloorController> {
  const { createUpdateFloor } = await import('native-update/update-floor');
  return createUpdateFloor({
    serverUrl: SERVER_URL,
    apiKey: key,
    platform: 'desktop',
    storageKey: STORE_KEY,
    storage: {
      get: (name) => Promise.resolve(readStored<string | null>(name, null)),
      set: (name, value) => {
        writeStored(name, value);
        return Promise.resolve();
      },
    },
    getInstalled: () => ({ versionName: version }),
    layer1: [{ step: 'desktop-update', run: stageUpdate }],
    updateNow: () => install?.() ?? Promise.resolve({ result: 'unsupported' }),
    logger: { warn: (message) => logger.warn(`update floor: ${message}`) },
  });
}

/** Read now and on every return, and hand each answer to the screen. */
export function watchUpdateFloor(onView: (view: FloorView) => void): () => void {
  let active = true;
  let off: (() => void) | null = null;
  const read = async (trigger: Trigger): Promise<void> => {
    try {
      if (!controller) {
        const from = await source();
        if (!from) return;
        controller ??= create(from);
      }
      const floor = await controller;
      if (!active) return;
      off ??= floor.subscribe((status) => onView(floorView(status)));
      onView(floorView(await floor.check(trigger)));
    } catch (error) {
      logger.warn('update floor check failed', { error: errorText(error) });
    }
  };
  let first = 0;
  const frame = window.requestAnimationFrame(() => {
    first = window.setTimeout(() => void read('cold-start'), 0);
  });
  // The client itself reads at most once a minute.
  const onReturn = () => {
    if (document.visibilityState === 'visible') void read('resume');
  };
  document.addEventListener('visibilitychange', onReturn);
  window.addEventListener('focus', onReturn);
  return () => {
    active = false;
    off?.();
    window.cancelAnimationFrame(frame);
    window.clearTimeout(first);
    document.removeEventListener('visibilitychange', onReturn);
    window.removeEventListener('focus', onReturn);
  };
}

/** Hide the notice until the next start. */
export function dismissFloorNotice(): void {
  void controller?.then((floor) => floor.dismissNotice());
}

/** Update, from the notice or the block: `run` installs, and the result is kept for the report. */
export async function updateFromFloor(run: () => Promise<FloorStepOutcome>): Promise<void> {
  install = run;
  try {
    await (await controller)?.updateNow();
  } catch (error) {
    logger.warn('update from the floor failed', { error: errorText(error) });
  }
}
