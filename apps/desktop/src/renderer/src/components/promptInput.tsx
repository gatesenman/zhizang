import React, { useEffect, useRef } from 'react';
import { App as AntApp, Input } from 'antd';
import type { InputRef } from 'antd';

type ModalApi = ReturnType<typeof AntApp.useApp>['modal'];

interface PromptInputOptions {
  title: React.ReactNode;
  icon?: React.ReactNode;
  defaultValue?: string;
  placeholder?: string;
  okText: string;
  cancelText: string;
  onSubmit: (value: string) => Promise<void>;
}

function PromptInputField({
  defaultValue,
  placeholder,
  onChange,
  canSubmit,
  onSubmit,
}: {
  defaultValue?: string;
  placeholder?: string;
  onChange: (value: string) => void;
  canSubmit: () => boolean;
  onSubmit: () => Promise<void>;
}): React.ReactElement {
  const inputRef = useRef<InputRef>(null);

  useEffect(() => {
    const focus = (): void => {
      inputRef.current?.focus();
      if (defaultValue !== undefined) inputRef.current?.select();
    };
    const immediate = setTimeout(focus, 0);
    const afterAnimation = setTimeout(focus, 150);
    return () => {
      clearTimeout(immediate);
      clearTimeout(afterAnimation);
    };
  }, [defaultValue]);

  return (
    <Input
      ref={inputRef}
      defaultValue={defaultValue}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      onPressEnter={() => {
        if (!canSubmit()) return;
        void onSubmit().catch(() => undefined);
      }}
    />
  );
}

export function promptInput(modal: ModalApi, opts: PromptInputOptions): void {
  let value = opts.defaultValue ?? '';
  let instance: ReturnType<ModalApi['confirm']> | null = null;
  const submit = async (): Promise<void> => {
    const trimmed = value.trim();
    if (!trimmed) throw new Error('Input cannot be empty');
    await opts.onSubmit(trimmed);
    instance?.destroy();
  };

  instance = modal.confirm({
    title: opts.title,
    icon: opts.icon,
    content: (
      <PromptInputField
        defaultValue={opts.defaultValue}
        placeholder={opts.placeholder}
        onChange={(next) => { value = next; }}
        canSubmit={() => Boolean(value.trim())}
        onSubmit={submit}
      />
    ),
    autoFocusButton: null,
    okText: opts.okText,
    cancelText: opts.cancelText,
    onOk: submit,
  });
}
