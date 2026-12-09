import { _electron as electron, expect, test as base, type ElectronApplication, type Page } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

type LocalSite = { origin: string };
type TestFixtures = {
  appPage: Page;
  electronApp: ElectronApplication;
  userDataDir: string;
};
type WorkerFixtures = {
  localSite: LocalSite;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  localSite: [async ({ playwright: _playwright }, use) => {
    let origin = '';
    const pages: Record<string, string> = {
      '/add-bookmark': 'E2E Add Bookmark',
    };
    const server = createServer((request, response) => {
      const path = new URL(request.url ?? '/', origin || 'http://127.0.0.1').pathname;
      if (path === '/cover.png') {
        response.writeHead(200, { 'content-type': 'image/png' });
        response.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/UioAAAAASUVORK5CYII=', 'base64'));
        return;
      }
      const title = pages[path] ?? `E2E ${path.slice(1).replace(/-/g, ' ')}`;
      response.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      });
      setTimeout(() => {
        response.end(`<!doctype html><html><head><title>${title}</title><meta property="og:title" content="${title}"><meta property="og:image" content="${origin}/cover.png"></head><body><h1>${title}</h1></body></html>`);
      }, 1_000);
    });
    await new Promise<void>((resolveListen, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        server.off('error', reject);
        resolveListen();
      });
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Local fixture server did not bind a TCP port');
    origin = `http://127.0.0.1:${address.port}`;
    try {
      await use({ origin });
    } finally {
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    }
  }, { scope: 'worker' }],

  userDataDir: async ({ playwright: _playwright }, use) => {
    const path = await mkdtemp(join(tmpdir(), 'zhicang-playwright-'));
    try {
      await use(path);
    } finally {
      await rm(path, { recursive: true, force: true });
    }
  },

  electronApp: async ({ userDataDir }, use, testInfo) => {
    const mainPath = resolve(__dirname, '..', 'out', 'main', 'index.js');
    const app = await electron.launch({
      args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), mainPath],
      env: {
        ...process.env,
        ZHICANG_USER_DATA_DIR: userDataDir,
        ELECTRON_DISABLE_SANDBOX: '1',
      },
    });
    const context = app.context();
    await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
    try {
      await app.firstWindow();
      await use(app);
    } finally {
      if (testInfo.status !== testInfo.expectedStatus) {
        await context.tracing.stop({ path: testInfo.outputPath('trace.zip') });
      } else {
        await context.tracing.stop();
      }
      await app.close();
    }
  },

  appPage: async ({ electronApp }, use, testInfo) => {
    const page = await electronApp.firstWindow();
    try {
      await use(page);
    } finally {
      if (testInfo.status !== testInfo.expectedStatus && !page.isClosed()) {
        const path = testInfo.outputPath('failure.png');
        await page.screenshot({ path, fullPage: true });
        await testInfo.attach('failure-screenshot', { path, contentType: 'image/png' });
      }
    }
  },
});

export { expect };
