/** Peel an Electron IPC wrapper so the UI can show the underlying message. */
export function stripIpcErrorPrefix(raw: string): string {
  const ipc = raw.match(/^Error invoking remote method '[^']+':\s*(.*)$/s);
  if (ipc) return stripIpcErrorPrefix(ipc[1]);
  const idx = raw.lastIndexOf('Error:');
  if (idx >= 0) return raw.slice(idx + 'Error:'.length).trim();
  return raw.trim();
}
