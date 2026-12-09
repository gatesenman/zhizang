import React, { useEffect, useState } from 'react';

interface Props { lang: 'zh' | 'en' }

/** Windows / Linux 的自绘窗口按钮；macOS 用系统红绿灯，不渲染。 */
export default function WindowControls({ lang }: Props): React.ReactElement | null {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    void window.api.win.isMaximized().then(setMaximized);
    return window.api.on('window:maximized', setMaximized);
  }, []);
  if (window.api.platform === 'darwin') return null;
  const zh = lang === 'zh';
  return (
    <div className="zc-wincontrols">
      <button type="button" aria-label={zh ? '最小化' : 'Minimize'} title={zh ? '最小化' : 'Minimize'} onClick={() => void window.api.win.minimize()}>
        <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 5h8" /></svg>
      </button>
      <button type="button" aria-label={maximized ? (zh ? '还原' : 'Restore') : (zh ? '最大化' : 'Maximize')} title={maximized ? (zh ? '还原' : 'Restore') : (zh ? '最大化' : 'Maximize')} onClick={() => void window.api.win.toggleMaximize().then(setMaximized)}>
        {maximized
          ? <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 3h6v6H1zM3 3V1h6v6H7" /></svg>
          : <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 1h8v8H1z" /></svg>}
      </button>
      <button type="button" className="is-close" aria-label={zh ? '关闭' : 'Close'} title={zh ? '关闭' : 'Close'} onClick={() => void window.api.win.close()}>
        <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 1l8 8M9 1l-8 8" /></svg>
      </button>
    </div>
  );
}
