// 桌面端基准运行器：与测试相同，使用 Electron（ELECTRON_RUN_AS_NODE）以匹配 better-sqlite3 的 ABI。
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const require = createRequire(new URL('../apps/desktop/package.json', import.meta.url));
const electron = require('electron');
const result = spawnSync(electron, ['--require', 'ts-node/register', 'bench/library.bench.ts'], {
  cwd: fileURLToPath(new URL('../apps/desktop', import.meta.url)),
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', TS_NODE_PROJECT: 'tsconfig.test.json' }, stdio: 'inherit',
});
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
