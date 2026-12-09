import { extractUrl } from '@zhicang/shared';

export { extractUrl };

export const DEFAULT_QUICK_CAPTURE = 'CommandOrControl+Alt+S';

export type QuickCaptureStatus = {
  ok: boolean;
  accelerator: string;
  error?: 'conflict' | 'invalid';
};

export interface ShortcutRegistry {
  register(accelerator: string, callback: () => void): boolean;
  unregister(accelerator: string): void;
}

interface RegisteredShortcut {
  accelerator: string;
  handler: () => void;
  registry: ShortcutRegistry;
}

let shortcutRegistry: ShortcutRegistry | null = null;
let registeredShortcut: RegisteredShortcut | null = null;
let status: QuickCaptureStatus = { ok: true, accelerator: '' };

export function configureQuickCapture(registry: ShortcutRegistry): void {
  shortcutRegistry = registry;
}

export function registerQuickCapture(
  accelerator: string,
  handler: () => void,
  registry: ShortcutRegistry | null = shortcutRegistry,
): QuickCaptureStatus {
  const previous = registeredShortcut;
  const currentRegistry = registry ?? previous?.registry ?? null;
  if (!currentRegistry) {
    status = { ok: false, accelerator, error: 'invalid' };
    return { ...status };
  }

  if (previous) {
    try {
      previous.registry.unregister(previous.accelerator);
      registeredShortcut = null;
    } catch {
      status = { ok: false, accelerator, error: 'invalid' };
      return { ...status };
    }
  }

  if (accelerator === '') {
    status = { ok: true, accelerator: '' };
    return { ...status };
  }

  let error: QuickCaptureStatus['error'];
  try {
    if (currentRegistry.register(accelerator, handler)) {
      registeredShortcut = { accelerator, handler, registry: currentRegistry };
      status = { ok: true, accelerator };
      return { ...status };
    }
    error = 'conflict';
  } catch {
    error = 'invalid';
  }

  if (previous) {
    try {
      if (previous.registry.register(previous.accelerator, previous.handler)) {
        registeredShortcut = previous;
      }
    } catch {
      registeredShortcut = null;
    }
  }
  status = { ok: false, accelerator, error };
  return { ...status };
}

export function getQuickCaptureStatus(): QuickCaptureStatus {
  return { ...status };
}
