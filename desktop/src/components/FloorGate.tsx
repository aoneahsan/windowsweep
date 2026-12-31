/** The lowest accepted version on screen: a notice while there is time, then the full window. */

import { useEffect, useRef, useState } from 'react';
import type { FloorView } from 'native-update-client/tauri';
import { useTranslation } from 'react-i18next';

import { dismissFloorNotice, updateFromFloor, watchUpdateFloor } from '../lib/update-floor';
import { useNotices } from '../state/notices';
import { useStore } from '../state/store';
import { InstallFallback, InstallProgress, useInertApp, useInstall } from './release-install';

/** The release gate speaks first, and a cleanup under way is never covered by the block. */
export function FloorGate() {
  const { t } = useTranslation();
  const [view, setView] = useState<FloorView>({ kind: 'none' });
  const release = useNotices((s) => s.release);
  const running = useStore((s) => s.phase === 'running');
  const required = view.kind === 'none' ? '' : view.minimum;
  const install = useInstall(required);
  const updateRef = useRef<HTMLButtonElement>(null);

  useEffect(() => watchUpdateFloor(setView), []);

  const blocked = view.kind === 'block' && !release && !running;
  const shown = blocked || (view.kind === 'notice' && !release);
  useInertApp(blocked);
  useEffect(() => {
    if (blocked && !install.busy) updateRef.current?.focus();
  }, [blocked, install.busy]);
  useEffect(() => {
    useNotices.getState().setFloor(shown);
    return () => {
      useNotices.getState().setFloor(false);
    };
  }, [shown]);

  if (!shown) return null;

  const { installed } = view;
  const onUpdate = () =>
    updateFromFloor(async () =>
      (await install.start()) === 'installing'
        ? { result: 'applied' }
        : { result: 'failed', code: 'UPDATE_NOT_INSTALLED' }
    );
  const noticeText = () => {
    if (view.kind !== 'notice' || view.opensLeft === null) {
      return t('floor.notice.whenYouCan', { installed, required });
    }
    return view.opensLeft === 0
      ? t('floor.notice.last', { installed, required })
      : t('floor.notice.starts', { installed, required, starts: view.opensLeft });
  };

  return (
    <section
      className={blocked ? 'ws-release-block' : 'ws-release-notice'}
      data-ws-floor=""
      role={blocked ? 'alertdialog' : 'status'}
      aria-modal={blocked ? true : undefined}
      aria-labelledby={blocked ? 'ws-floor-title' : undefined}
    >
      <div className="panel pad ws-release-box">
        <p className="caps ink-3">{t('release.eyebrow')}</p>
        <h2 className="t-lg wide" id="ws-floor-title">
          {blocked ? t('floor.block.title', { required }) : t('floor.notice.title')}
        </h2>
        <p className="t-sm">{blocked ? t('release.block.now') : noticeText()}</p>
        {blocked ? (
          <>
            <p className="mono t-sm ink-3">
              {t('release.versions', { running: installed, required })}
            </p>
            <p className="t-sm ink-3">{t('release.settingsUntouched')}</p>
          </>
        ) : null}
        <InstallProgress install={install} version={required} />
        <div className="ws-release-actions">
          <button
            ref={updateRef}
            className="btn btn-primary"
            type="button"
            disabled={install.busy}
            onClick={() => void onUpdate()}
          >
            {t(install.retry ? 'release.retry' : blocked ? 'release.update' : 'release.updateNow')}
          </button>
          {!blocked ? (
            <button className="btn" type="button" onClick={dismissFloorNotice}>
              {t('release.later')}
            </button>
          ) : null}
        </div>
        <InstallFallback install={install} />
      </div>
    </section>
  );
}
