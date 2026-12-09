import { expect, test } from './fixtures';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

test.describe.configure({ mode: 'serial' });

test('first-run and core library workflows', async ({ appPage, electronApp, localSite, userDataDir }) => {
  await test.step('enter local mode and finish the first-run wizard', async () => {
    const trialButton = appPage.getByRole('button', { name: '先试用（受限模式）' });
    await expect(trialButton).toBeVisible();
    await trialButton.click();

    const onboarding = appPage.getByRole('dialog', { name: '首次运行 · 设置你的智藏' });
    await expect(onboarding).toBeVisible();
    await onboarding.getByRole('button', { name: '暂不选择，下一步' }).click();
    await onboarding.getByRole('button', { name: '下一步' }).click();
    await onboarding.getByRole('checkbox').uncheck();
    await onboarding.getByRole('button', { name: '完成并开始使用' }).click();
    await expect(appPage.locator('.zc-shell')).toBeVisible();
  });

  await test.step('add a local bookmark and wait for fetched metadata', async () => {
    await appPage.locator('.zc-header').getByRole('button', { name: '新增收藏' }).click();
    await appPage.getByRole('textbox', { name: '网页链接' }).fill(`${localSite.origin}/add-bookmark`);
    await appPage.locator('.ant-modal-footer .ant-btn-primary').click();

    const bookmark = appPage.getByRole('button', { name: 'E2E Add Bookmark' });
    await expect.poll(() => bookmark.count(), { timeout: 20_000 }).toBe(1);
  });

  await test.step('search and restore the bookmark list', async () => {
    const search = appPage.getByRole('textbox', { name: '搜索收藏' });
    await search.fill('query with no result');
    await expect(appPage.locator('.zc-card')).toHaveCount(0);
    await search.fill('E2E Add Bookmark');
    await expect(appPage.locator('.zc-card')).toHaveCount(1);
    await search.fill('');
    await expect(appPage.locator('.zc-card')).toHaveCount(1);
  });

  await test.step('create a category and move the bookmark by HTML5 drag', async () => {
    await appPage.locator('.zc-nav-title')
      .filter({ hasText: '分类目录' })
      .locator('.zc-nav-add')
      .click();
    const categoryDialog = appPage.getByRole('dialog');
    await categoryDialog.getByRole('textbox').fill('E2E 分类');
    await categoryDialog.locator('.ant-modal-footer .ant-btn-primary').click();

    const category = appPage.locator('.zc-nav-item[data-category-id]').filter({ hasText: 'E2E 分类' });
    const bookmark = appPage.getByRole('button', { name: 'E2E Add Bookmark' });
    await expect(category).toBeVisible();
    await bookmark.dragTo(category);
    await expect.poll(() => category.innerText()).toContain('1');
    await category.click();
    await expect(bookmark).toBeVisible();
  });

  await test.step('open and close the preview pane', async () => {
    const bookmark = appPage.getByRole('button', { name: 'E2E Add Bookmark' });
    await bookmark.click();
    const preview = appPage.getByRole('complementary', { name: '收藏详情' });
    await expect(preview).toBeVisible();
    await expect(preview).toContainText('E2E Add Bookmark');
    await expect(preview).toContainText(`${localSite.origin}/add-bookmark`);
    await preview.getByRole('button', { name: '关闭详情' }).click();
    await expect(preview).toBeHidden();
  });

  await test.step('import HTML bookmarks and export the complete library as JSON', async () => {
    const countBefore = await appPage.evaluate(async () => (await window.api.bookmarks.query({ limit: 1 })).total);
    const htmlPath = join(userDataDir, 'bookmarks.html');
    const exportPath = join(userDataDir, 'bookmarks.json');
    await writeFile(htmlPath, `<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><p>
      <DT><A HREF="${localSite.origin}/import-one">Imported One</A>
      <DT><A HREF="${localSite.origin}/import-two">Imported Two</A>
      <DT><A HREF="${localSite.origin}/import-three">Imported Three</A>
    </DL><p>`, 'utf8');

    await electronApp.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] });
    }, htmlPath);
    await appPage.getByRole('button', { name: '导入导出' }).click();
    await appPage.getByRole('menuitem', { name: '导入 Chrome/Edge/Firefox 书签 (HTML)' }).click();
    await expect.poll(
      async () => (await appPage.evaluate(async () => window.api.bookmarks.query({ limit: 1 }))).total,
      { timeout: 15_000 },
    ).toBe(countBefore + 3);

    await electronApp.evaluate(({ dialog }, path) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: path });
    }, exportPath);
    await appPage.getByRole('button', { name: '导入导出' }).click();
    await appPage.getByRole('menuitem', { name: '导出 JSON' }).click();
    await expect.poll(() => readFile(exportPath, 'utf8').then(() => true).catch(() => false)).toBe(true);
    const exported = JSON.parse(await readFile(exportPath, 'utf8')) as { bookmarks: unknown[] };
    expect(exported.bookmarks.length).toBeGreaterThanOrEqual(4);
  });

  await test.step('switch to dark theme and back to light', async () => {
    await appPage.getByRole('button', { name: '设置', exact: true }).click();
    await appPage.getByText('深色', { exact: true }).click();
    await expect(appPage.locator('.zc-shell')).toHaveClass(/zc-dark/);
    await appPage.getByText('浅色', { exact: true }).click();
    await expect(appPage.locator('.zc-shell')).not.toHaveClass(/zc-dark/);
  });
});
