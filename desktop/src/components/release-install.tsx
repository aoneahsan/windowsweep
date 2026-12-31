/**
 * Installing a required version: the one Update press, its progress and its fallbacks, shared by the
 * release gate (`ReleaseGate.tsx`) and the lowest accepted version (`FloorGate.tsx`).
 */

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { REPO_URL } from '../lib/config';
import { openExternal } from '../lib/links';
import { errorText, logger } from '../lib/logger';
import { compareSemver } from '../lib/release-state';
import { checkForUpdate, LATER_CHECK_TIMEOUT_MS, restartApp } from '../lib/updater';

const RELEASE_URL = `${REPO_URL}/releases`;
const SUPPORT_URL = `${REPO_URL}/issues`;

export type InstallStatus =
  'idle' | 'checking' | 'downloading' | 'installing' | 'offline' | 'failed';

export interface Install {
  status: InstallStatus;
  progress: number | null;
  busy: boolean;
  /** The last press did not install it, so the button offers another try. */
  retry: boolean;
  start: () => Promise<InstallStatus>;
}

/** One press: check, download, install, restart. An update older than `version` is refused. */
export function useInstall(version: string, initial: InstallStatus = 'idle'): Install {
  const [status, setStatus] = useState<InstallStatus>(initial);
  const [progress, setProgress] = useState<number | null>(null);

  const start = async (): Promise<InstallStatus> => {
    const end = (next: InstallStatus): InstallStatus => {
      setStatus(next);
      return next;
    };
    setStatus('checking');
    setProgress(null);
    try {
      // A press is asked for and watched, so it waits as long as a background check (ISSUE-006).
      const outcome = await checkForUpdate(LATER_CHECK_TIMEOUT_MS);
      if (outcome.kind !== 'available') {
        return end(outcome.kind === 'skipped' && !navigator.onLine ? 'offline' : 'failed');
      }
      const updaterOrder = compareSemver(outcome.handle.version, version);
      if (updaterOrder === null || updaterOrder < 0) return end('failed');
      setStatus('downloading');
      await outcome.handle.downloadAndInstall((percent) => setProgress(percent));
      setStatus('installing');
      await restartApp();
      return 'installing';
    } catch (error) {
      logger.warn('release update failed', { error: errorText(error) });
      return end(navigator.onLine ? 'failed' : 'offline');
    }
  };

  return {
    status,
    progress,
    busy: status === 'checking' || status === 'downloading' || status === 'installing',
    retry: status === 'failed' || status === 'offline',
    start,
  };
}

/** What the press is doing, announced as it changes. */
export function InstallProgress({ install, version }: { install: Install; version: string }) {
  const { t } = useTranslation();
  const { status, progress } = install;
  return (
    <p className="t-sm" role="status">
      {status === 'checking' ? t('release.checking') : null}
      {status === 'downloading'
        ? progress === null
          ? t('release.downloadingUnknown', { version })
          : t('release.downloading', { version, percent: Math.round(progress) })
        : null}
      {status === 'installing' ? t('release.installing') : null}
      {status === 'offline' ? t('release.offline') : null}
      {status === 'failed' ? t('release.failed') : null}
    </p>
  );
}

/** The way out when the updater failed: the installer, then a person. */
export function InstallFallback({ install }: { install: Install }) {
  const { t } = useTranslation();
  if (install.status !== 'failed') return null;
  const external = (href: string): void => {
    void openExternal(href).catch((error: unknown) => {
      logger.warn('release fallback link failed', { error: errorText(error) });
    });
  };
  return (
    <div className="ws-release-fallback t-sm ink-3">
      <p>{t('release.fallback')}</p>
      <button className="lnk" type="button" onClick={() => external(RELEASE_URL)}>
        {t('release.releasePage')}
      </button>
      <p>{t('release.supportHint')}</p>
      <button className="lnk" type="button" onClick={() => external(SUPPORT_URL)}>
        {t('release.support')}
      </button>
    </div>
  );
}

/** While a full-window block is up, nothing behind it can be reached. */
export function useInertApp(blocked: boolean): void {
  useEffect(() => {
    if (!blocked) return;
    const appRoot = document.getElementById('root');
    const setInert = (inert: boolean) => {
      appRoot?.querySelectorAll<HTMLElement>('.app').forEach((app) => {
        app.inert = inert;
      });
    };
    const makeInert = () => setInert(true);
    makeInert();
    const observer = new MutationObserver(makeInert);
    if (appRoot) observer.observe(appRoot, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      setInert(false);
    };
  }, [blocked]);
}
