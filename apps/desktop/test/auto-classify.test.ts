import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORY_ROLE_PRESETS, type CategoryNode } from '@zhicang/shared/types';
import {
  BUILTIN_RULES,
  classify,
  type CategoryRef,
  type ClassifyInput,
  type ClassifyRule,
} from '../src/main/auto-classify';

const categories: CategoryRef[] = [];
let nextId = 1;
function flatten(nodes: CategoryNode[], parentId: number | null = null): void {
  for (const node of nodes) {
    const id = nextId++;
    categories.push({ id, name: node.name, parentId });
    if (node.children) flatten(node.children, id);
  }
}
flatten(CATEGORY_ROLE_PRESETS.find((preset) => preset.id === 'developer')!.tree);

const fixture: ClassifyInput[] = [
  { url: 'https://github.com/facebook/react', title: 'React repository', description: 'Open source JavaScript library' },
  { url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript', title: 'JavaScript guide', description: 'Web APIs and language documentation' },
  { url: 'https://react.dev/learn', title: 'React Learn', description: 'Build user interfaces with React' },
  { url: 'https://tailwindcss.com/docs/installation', title: 'Tailwind CSS docs', description: 'Utility-first CSS framework' },
  { url: 'https://ant.design/components/button', title: 'Ant Design Button', description: 'React component library' },
  { url: 'https://kubernetes.io/docs/home/', title: 'Kubernetes documentation', description: 'Container orchestration' },
  { url: 'https://www.docker.com/products/docker-desktop/', title: 'Docker Desktop', description: 'Containers for developers' },
  { url: 'https://www.postgresql.org/docs/current/', title: 'PostgreSQL documentation', description: 'Relational database system' },
  { url: 'https://www.rust-lang.org/learn', title: 'Rust language', description: 'A language empowering everyone' },
  { url: 'https://www.python.org/doc/', title: 'Python documentation', description: 'Python programming language' },
  { url: 'https://go.dev/doc/', title: 'Go documentation', description: 'Build simple, secure software' },
  { url: 'https://huggingface.co/models', title: 'Hugging Face models', description: 'Machine learning models and datasets' },
  { url: 'https://arxiv.org/abs/2401.00001', title: 'Research paper', description: 'A new machine learning approach' },
  { url: 'https://stackoverflow.com/questions/1', title: 'How do I use TypeScript?', description: 'Programming question and answer' },
  { url: 'https://code.visualstudio.com/docs', title: 'Visual Studio Code docs', description: 'Code editor documentation' },
  { url: 'https://juejin.cn/post/123', title: '开发者技术文章', description: '前端工程实践与教程' },
];

test('典型技术站点：至少 12 项归类且全部带有至少一个标签', () => {
  const results = fixture.map((input) => classify(input, categories, BUILTIN_RULES));
  assert.ok(results.filter((result) => result.categoryId != null).length >= 12);
  assert.ok(results.every((result) => result.tags.length >= 1));
});

test('用户域名规则优先于内置规则，标签仍合并匹配规则', () => {
  const databaseId = categories.find((category) => category.name === '数据库')!.id;
  const userRule: ClassifyRule = {
    domains: ['github.com'],
    categories: ['数据库'],
    tags: ['用户规则'],
  };
  const result = classify(fixture[0], categories, [userRule, ...BUILTIN_RULES]);
  assert.equal(result.categoryId, databaseId);
  assert.ok(result.tags.includes('用户规则'));
  assert.ok(result.tags.includes('Git'));
});

test('域名规则支持子域名，拉丁关键词按单词匹配，CJK 关键词按子串匹配', () => {
  const categoryId = categories.find((category) => category.name === '数据库')!.id;
  const rules: ClassifyRule[] = [
    { domains: ['example.com'], categories: ['数据库'], tags: ['domain'] },
    { keywords: ['react'], categories: ['框架·库'], tags: ['keyword'] },
    { keywords: ['数据库'], tags: ['中文'] },
  ];
  const subdomain = classify(
    { url: 'https://docs.example.com/guide', title: 'reference', description: '' },
    categories,
    rules,
  );
  assert.equal(subdomain.categoryId, categoryId);
  const latinWholeWord = classify(
    { url: 'https://example.net/guide', title: 'reaction testing', description: '' },
    categories,
    rules,
  );
  assert.ok(!latinWholeWord.tags.includes('keyword'));
  const cjkSubstring = classify(
    { url: 'https://example.net/guide', title: 'PostgreSQL数据库入门', description: '' },
    categories,
    rules,
  );
  assert.ok(cjkSubstring.tags.includes('中文'));
});

test('关键词覆盖 URL 路径但不检查正文摘录，域名不匹配相似后缀', () => {
  const rules: ClassifyRule[] = [
    { domains: ['example.com'], tags: ['domain'] },
    { keywords: ['docker'], tags: ['path'] },
    { keywords: ['kubernetes'], tags: ['excerpt'] },
  ];
  const pathMatch = classify(
    {
      url: 'https://neutral.example/tutorial/docker',
      title: 'Reference',
      description: '',
      contentExcerpt: `${'x'.repeat(2000)} Kubernetes`,
    },
    categories,
    rules,
  );
  assert.deepEqual(pathMatch.tags, ['path']);
  const similarSuffix = classify(
    { url: 'https://notexample.com/reference', title: 'Reference', description: '' },
    categories,
    rules,
  );
  assert.ok(!similarSuffix.tags.includes('domain'));
});

test('go.dev 正文摘录中的通用技术词不会添加噪声标签', () => {
  const result = classify(
    {
      url: 'https://go.dev/doc/',
      title: 'The Go Programming Language',
      description: 'Documentation for Go',
      contentExcerpt: 'CSS database Docker',
    },
    categories,
    BUILTIN_RULES,
  );

  assert.ok(result.tags.includes('Go'));
  assert.ok(result.tags.includes('编程语言'));
  assert.ok(!result.tags.some((tag) => ['CSS', '数据库', '样式', 'Docker', '容器', '运维'].includes(tag)));
});

test('Docker 与 Kubernetes 域名使用各自标签', () => {
  const docker = classify(
    { url: 'https://docker.com', title: '', description: '' },
    categories,
    BUILTIN_RULES,
  );
  const kubernetes = classify(
    { url: 'https://kubernetes.io', title: '', description: '' },
    categories,
    BUILTIN_RULES,
  );

  assert.deepEqual(docker.tags, ['Docker', '容器']);
  assert.deepEqual(kubernetes.tags, ['Kubernetes', '容器']);
});

test('无规则命中时使用阈值以上的相似分类投票', () => {
  const categoryId = categories.find((category) => category.name === '数据库')!.id;
  const input = { url: 'https://neutral.example/reference', title: 'Generic API overview', description: 'A random technical page' };
  const result = classify(input, categories, [], [{ categoryId, score: 0.2 }]);
  assert.equal(result.categoryId, categoryId);
  assert.equal(result.reason, 'similar');
  const belowThreshold = classify(input, categories, [], [{ categoryId, score: 0.199 }]);
  assert.equal(belowThreshold.categoryId, null);
});

test('同名候选分类按最低 ID 确定性选择', () => {
  const result = classify(
    { url: 'https://example.test', title: 'example', description: '' },
    [{ id: 9, name: 'Shared', parentId: null }, { id: 2, name: 'shared', parentId: null }],
    [{ domains: ['example.test'], categories: ['SHARED'], tags: [] }],
  );
  assert.equal(result.categoryId, 2);
});

test('无规则和相似票时按叶分类名称回退', () => {
  const categoryId = categories.find((category) => category.name === '数据库')!.id;
  const result = classify(
    { url: 'https://neutral.example/reference', title: 'PostgreSQL 数据库索引', description: '' },
    categories,
    [],
  );
  assert.equal(result.categoryId, categoryId);
  assert.equal(result.reason, 'name');
  assert.deepEqual(result.tags, ['数据库']);

  const framework = categories.find((category) => category.name === '框架·库')!;
  const frameworkResult = classify(
    { url: 'https://neutral.example/reference', title: 'React 框架组件', description: '' },
    categories,
    [],
  );
  assert.equal(frameworkResult.categoryId, framework.id);
  assert.deepEqual(frameworkResult.tags, ['框架·库']);
});

test('没有可用分类时仍仅返回规则标签', () => {
  const result = classify(
    fixture[0],
    [],
    [{ domains: ['github.com'], categories: ['开源项目'], tags: ['代码', 'GitHub'] }],
  );
  assert.equal(result.categoryId, null);
  assert.equal(result.reason, null);
  assert.deepEqual(result.tags, ['代码', 'GitHub']);
});
