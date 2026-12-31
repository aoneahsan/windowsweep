/**
 * DEVELOPMENT ONLY, reached through the dynamic import in `update-floor.ts`: a browser acts as an
 * installed copy, so the notice and the block can be seen without one.
 *
 *   ?floor_key=nu_app_…      the device key of a TEST app on Native Update, never windowsweep's own
 *   ?floor_installed=1.1.0   the version to act as
 */
export function devFloorSource(): { key: string; version: string } | null {
  const params = new URLSearchParams(window.location.search);
  const key = params.get('floor_key');
  const version = params.get('floor_installed');
  return key?.startsWith('nu_app_') && version ? { key, version } : null;
}
