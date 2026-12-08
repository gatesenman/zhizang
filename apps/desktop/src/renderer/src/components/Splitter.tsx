import React, { useRef } from 'react';
import { clampPane, type PaneSpec } from '../layout';

interface Props {
  spec: PaneSpec;
  value: number;
  label: string;
  onChange: (value: number) => void;
  onCommit: (value: number) => void;
}

const KEY_STEP = 16;

/** 两栏之间的拖拽分隔条：拖动、方向键调整，双击恢复默认宽度。 */
export default function Splitter({ spec, value, label, onChange, onCommit }: Props): React.ReactElement {
  const drag = useRef<{ startX: number; startValue: number; last: number } | null>(null);

  const end = (el: HTMLElement, pointerId: number): void => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
    document.body.classList.remove('zc-resizing');
    onCommit(d.last);
  };

  return (
    <div
      className="zc-splitter"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={spec.min}
      aria-valuemax={spec.max}
      aria-valuenow={value}
      tabIndex={0}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startX: e.clientX, startValue: value, last: value };
        // 拖动期间屏蔽内嵌网页，否则指针进入 webview 后事件会丢失。
        document.body.classList.add('zc-resizing');
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.last = clampPane(spec, d.startValue + e.clientX - d.startX);
        onChange(d.last);
      }}
      onPointerUp={(e) => end(e.currentTarget, e.pointerId)}
      onPointerCancel={(e) => end(e.currentTarget, e.pointerId)}
      onDoubleClick={() => { onChange(spec.fallback); onCommit(spec.fallback); }}
      onKeyDown={(e) => {
        const delta = e.key === 'ArrowLeft' ? -KEY_STEP : e.key === 'ArrowRight' ? KEY_STEP : 0;
        if (!delta) return;
        e.preventDefault();
        const next = clampPane(spec, value + delta);
        onChange(next);
        onCommit(next);
      }}
    />
  );
}
