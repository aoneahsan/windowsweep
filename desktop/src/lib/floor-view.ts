/**
 * What the lowest accepted version puts on screen (update flow layer 3). Native Update's client
 * counts the starts and decides; this only turns its answer into a notice, a block or nothing.
 */

import type { UpdateFloorStatus } from 'native-update/update-floor';

export type FloorView =
  | { kind: 'none' }
  /** `startsLeft` is null while the version is only observed: then no limit is named. */
  | { kind: 'notice'; installed: string; required: string; startsLeft: number | null }
  | { kind: 'block'; installed: string; required: string };

export type FloorSeen = Pick<
  UpdateFloorStatus,
  'verdict' | 'mode' | 'minVersion' | 'installedVersion' | 'startsLeft' | 'noticeDismissed'
>;

export function floorView(status: FloorSeen | null): FloorView {
  if (!status?.minVersion || !status.installedVersion) return { kind: 'none' };
  const versions = { installed: status.installedVersion, required: status.minVersion };
  if (status.verdict === 'block') return { kind: 'block', ...versions };
  if (status.verdict !== 'notice' || status.noticeDismissed) return { kind: 'none' };
  // The start that uses up the count is the one that blocks, so one fewer is left to use.
  const startsLeft =
    status.mode === 'block' && status.startsLeft !== null
      ? Math.max(0, status.startsLeft - 1)
      : null;
  return { kind: 'notice', ...versions, startsLeft };
}
