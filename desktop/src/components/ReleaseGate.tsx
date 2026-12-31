/** The approved shared release notice and full-window gate. */

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { buildVersion } from '../lib/config';
import { watchReleaseRecord } from '../lib/release-feed';
import {
  decideRelease,
  parseStoredNotice,
  type ReleaseDecision,
  type ReleaseRecord,
  type StoredReleaseNotice,
} from '../lib/release-state';
import { readStored, removeStored, writeStored } from '../lib/storage';
import { useNotices } from '../state/notices';
import {
  InstallFallback,
  InstallProgress,
  useInertApp,
  useInstall,
  type InstallStatus,
} from './release-install';

const NOTICE_KEY = 'windowsweep:release-notice';
const RUN_ID = crypto.randomUUID();
function savedNotice(): StoredReleaseNotice | null {
  return parseStoredNotice(readStored<unknown>(NOTICE_KEY, null));
}

/** The dummy's URL states are available only in a development build for parity. */
function previewDecision(): ReleaseDecision | null {
  if (!import.meta.env.DEV) return null;
  const query = new URLSearchParams(window.location.search);
  const mode = query.get('release');
  if (
    mode !== 'notice' &&
    mode !== 'urgent' &&
    mode !== 'next' &&
    mode !== 'failed' &&
    mode !== 'offline'
  ) {
    return null;
  }
  const release: ReleaseRecord = {
    version: '1.4.1',
    severity: mode === 'urgent' ? 'urgent' : 'normal',
    reason: query.get('reason') || 'This release fixes an update issue.',
    minNativeVersion: null,
  };
  return mode === 'notice'
    ? { kind: 'notice', release, dismissed: false }
    : { kind: 'block', release, fromEarlierStart: mode === 'next' };
}

const PREVIEW = previewDecision();

function initialDecision(): ReleaseDecision {
  return (
    PREVIEW ??
    decideRelease({ running: buildVersion, record: null, stored: savedNotice(), runId: RUN_ID })
  );
}

/** The dummy's offline and failed states, in a development build only. */
function previewStatus(): InstallStatus {
  if (!import.meta.env.DEV) return 'idle';
  const mode = new URLSearchParams(window.location.search).get('release');
  return mode === 'offline' || mode === 'failed' ? mode : 'idle';
}

/** A normal release is announced now; its saved notice blocks at the next launch. */
export function ReleaseGate() {
  const { t } = useTranslation();
  const [decision, setDecision] = useState<ReleaseDecision>(initialDecision);
  const install = useInstall(
    decision.kind === 'none' ? buildVersion : decision.release.version,
    previewStatus()
  );
  const updateRef = useRef<HTMLButtonElement>(null);
  const storedRef = useRef<StoredReleaseNotice | null>(savedNotice());

  useEffect(() => {
    if (PREVIEW) return;
    return watchReleaseRecord((record: ReleaseRecord | null) => {
      const next = decideRelease({
        running: buildVersion,
        record,
        stored: storedRef.current,
        runId: RUN_ID,
      });
      if (next.kind === 'notice') {
        if (
          storedRef.current?.version !== next.release.version ||
          storedRef.current.runId !== RUN_ID
        ) {
          const saved: StoredReleaseNotice = {
            version: next.release.version,
            reason: next.release.reason,
            runId: RUN_ID,
            storedAt: new Date().toISOString(),
            dismissed: false,
          };
          storedRef.current = saved;
          writeStored(NOTICE_KEY, saved);
        }
      } else if (next.kind === 'none' && storedRef.current) {
        storedRef.current = null;
        removeStored(NOTICE_KEY);
      }
      setDecision(next);
    });
  }, []);

  const blocked = decision.kind === 'block';
  useInertApp(blocked);
  useEffect(() => {
    if (blocked && !install.busy) updateRef.current?.focus();
  }, [blocked, install.busy]);

  /* The legal bar gives way to either surface, so the gate says when one is up (`state/notices.ts`). */
  const shown = decision.kind === 'block' || (decision.kind === 'notice' && !decision.dismissed);
  useEffect(() => {
    useNotices.getState().setRelease(shown);
    return () => {
      useNotices.getState().setRelease(false);
    };
  }, [shown]);

  if (!shown) return null;

  const release = decision.release;
  const onLater = (): void => {
    if (decision.kind !== 'notice') return;
    const stored = storedRef.current;
    if (!stored) return;
    const dismissed = { ...stored, dismissed: true };
    storedRef.current = dismissed;
    writeStored(NOTICE_KEY, dismissed);
    setDecision({ ...decision, dismissed: true });
  };

  const titleKey = blocked ? 'release.block.title' : 'release.notice.title';
  return (
    <section
      className={blocked ? 'ws-release-block' : 'ws-release-notice'}
      data-ws-release=""
      role={blocked ? 'alertdialog' : 'status'}
      aria-modal={blocked ? true : undefined}
      aria-labelledby={blocked ? 'ws-release-title' : undefined}
    >
      <div className="panel pad ws-release-box">
        <p className="caps ink-3">{t('release.eyebrow')}</p>
        <h2 className="t-lg wide" id="ws-release-title">
          {t(titleKey, { version: release.version })}
        </h2>
        <p className="t-sm">
          {t(
            blocked
              ? decision.fromEarlierStart
                ? 'release.block.nextStart'
                : 'release.block.now'
              : 'release.notice.body'
          )}
        </p>
        {blocked ? (
          <>
            <p className="ws-release-reason">{release.reason}</p>
            <p className="mono t-sm ink-3">
              {t('release.versions', { running: buildVersion, required: release.version })}
            </p>
            <p className="t-sm ink-3">{t('release.settingsUntouched')}</p>
          </>
        ) : null}
        <InstallProgress install={install} version={release.version} />
        <div className="ws-release-actions">
          <button
            ref={updateRef}
            className="btn btn-primary"
            type="button"
            disabled={install.busy}
            onClick={() => void install.start()}
          >
            {t(install.retry ? 'release.retry' : blocked ? 'release.update' : 'release.updateNow')}
          </button>
          {!blocked ? (
            <button className="btn" type="button" onClick={onLater}>
              {t('release.later')}
            </button>
          ) : null}
        </div>
        <InstallFallback install={install} />
      </div>
    </section>
  );
}
