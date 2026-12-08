export interface ClassifyRule {
  domains?: string[];
  keywords?: string[];
  categories?: string[];
  tags?: string[];
}

export interface ClassifyInput {
  url: string;
  title: string;
  description: string;
  contentExcerpt?: string | null;
}

export interface CategoryRef {
  id: number;
  name: string;
  parentId: number | null;
}

export interface ClassifyResult {
  categoryId: number | null;
  tags: string[];
  reason: 'rule' | 'keyword' | 'similar' | 'name' | null;
}

const rule = (
  domains: string[],
  categories: string[],
  tags: string[],
): ClassifyRule => ({ domains, categories, tags });

const keywordRule = (
  keywords: string[],
  categories: string[],
  tags: string[],
): ClassifyRule => ({ keywords, categories, tags });

export const BUILTIN_RULES: ClassifyRule[] = [
  rule(['github.com', 'gitlab.com'], ['开源项目', '工具·资源'], ['Git', '开源项目']),
  rule(['stackoverflow.com'], ['教程·文档', '技术博客'], ['问答', '开发']),
  rule(['developer.mozilla.org'], ['教程·文档', '框架·库'], ['MDN', '前端']),
  rule(['react.dev', 'reactjs.org'], ['框架·库', '语言·框架'], ['React', '前端']),
  rule(['vuejs.org'], ['框架·库', '语言·框架'], ['Vue', '前端']),
  rule(['angular.dev'], ['框架·库', '语言·框架'], ['Angular', '前端']),
  rule(['svelte.dev'], ['框架·库', '语言·框架'], ['Svelte', '前端']),
  rule(['nextjs.org'], ['框架·库', '语言·框架'], ['Next.js', '前端']),
  rule(['vitejs.dev', 'vite.dev', 'webpack.js.org'], ['工具·资源', '框架·库'], ['构建工具', '前端']),
  rule(['tailwindcss.com'], ['CSS·样式', '框架·库'], ['Tailwind CSS', 'CSS']),
  rule(['getbootstrap.com'], ['CSS·样式', '框架·库'], ['Bootstrap', 'CSS']),
  rule(['ant.design'], ['框架·库', 'CSS·样式'], ['Ant Design', '前端']),
  rule(['typescriptlang.org'], ['语言·框架', '教程·文档'], ['TypeScript', '编程语言']),
  rule(['nodejs.org', 'deno.com'], ['语言·框架', '框架·库'], ['JavaScript', '运行时']),
  rule(['python.org'], ['语言·框架', '教程·文档'], ['Python', '编程语言']),
  rule(['rust-lang.org'], ['语言·框架', '教程·文档'], ['Rust', '编程语言']),
  rule(['go.dev'], ['语言·框架', '教程·文档'], ['Go', '编程语言']),
  rule(['java.com', 'oracle.com'], ['语言·框架', '教程·文档'], ['Java', '编程语言']),
  rule(['kotlinlang.org'], ['语言·框架', '教程·文档'], ['Kotlin', '编程语言']),
  rule(['docker.com'], ['容器·K8s', '工具·资源'], ['Docker', '容器']),
  rule(['kubernetes.io'], ['容器·K8s', '工具·资源'], ['Kubernetes', '容器']),
  rule(['postgresql.org', 'mysql.com', 'mongodb.com', 'redis.io', 'sqlite.org'], ['数据库', '工具·资源'], ['数据库']),
  rule(['kafka.apache.org'], ['工具·资源', '数据库'], ['Kafka', '消息队列']),
  rule(['nginx.org'], ['工具·资源', '容器·K8s'], ['Nginx', '运维']),
  rule(['aws.amazon.com'], ['云服务', '工具·资源'], ['AWS', '云服务']),
  rule(['cloud.google.com'], ['云服务', '工具·资源'], ['Google Cloud', '云服务']),
  rule(['azure.microsoft.com'], ['云服务', '工具·资源'], ['Azure', '云服务']),
  rule(['vercel.com', 'netlify.com'], ['云服务', '工具·资源'], ['部署', '云服务']),
  rule(['openai.com', 'anthropic.com', 'huggingface.co'], ['大模型·LLM', '工具·资源'], ['大模型', 'AI']),
  rule(['pytorch.org', 'tensorflow.org'], ['大模型·LLM', '工具·资源'], ['机器学习', 'AI']),
  rule(['kaggle.com'], ['大模型·LLM', '工具·资源'], ['数据集', '机器学习']),
  rule(['arxiv.org', 'paperswithcode.com'], ['论文', '大模型·LLM'], ['论文', '研究']),
  rule(['code.visualstudio.com', 'jetbrains.com'], ['编辑器·IDE', '工具·资源'], ['IDE', '开发工具']),
  rule(['figma.com', 'dribbble.com', 'behance.net'], ['工具·资源', 'CSS·样式'], ['设计', '灵感']),
  rule(['notion.so'], ['工具·资源', '教程·文档'], ['Notion', '效率']),
  rule(['juejin.cn'], ['技术博客', '教程·文档'], ['掘金', '技术博客']),
  rule(['segmentfault.com'], ['技术博客', '教程·文档'], ['SegmentFault', '问答']),
  rule(['cnblogs.com'], ['技术博客', '教程·文档'], ['博客', '开发']),
  rule(['csdn.net'], ['技术博客', '教程·文档'], ['CSDN', '技术博客']),
  rule(['zhihu.com'], ['技术博客', '教程·文档'], ['知乎', '技术文章']),
  rule(['v2ex.com'], ['技术博客', '教程·文档'], ['V2EX', '社区']),
  rule(['medium.com', 'dev.to'], ['技术博客', '教程·文档'], ['技术博客', '开发']),
  rule(['leetcode.com', 'leetcode.cn'], ['教程·文档', '语言·框架'], ['LeetCode', '面试']),
  rule(['npmjs.com'], ['开源项目', '工具·资源'], ['npm', 'JavaScript']),
  rule(['pypi.org'], ['开源项目', '工具·资源'], ['PyPI', 'Python']),
  rule(['readthedocs.io', 'wikipedia.org'], ['教程·文档', '技术博客'], ['文档', '学习']),
  keywordRule(['react', 'vue', 'angular', 'svelte', 'next.js', 'frontend'], ['框架·库', '语言·框架'], ['前端', '框架']),
  keywordRule(['css', 'tailwind', 'sass'], ['CSS·样式', '框架·库'], ['CSS', '样式']),
  keywordRule(['javascript', 'typescript', 'node.js'], ['语言·框架', '框架·库'], ['JavaScript', '编程语言']),
  keywordRule(['docker', 'kubernetes', 'k8s', 'container'], ['容器·K8s', '工具·资源'], ['容器', '运维']),
  keywordRule(['postgres', 'postgresql', 'mysql', 'mongodb', 'redis', 'sqlite', 'database'], ['数据库', '工具·资源'], ['数据库']),
  keywordRule(['llm', 'gpt', '大模型', '生成式 ai'], ['大模型·LLM', '工具·资源'], ['大模型', 'AI']),
  keywordRule(['machine learning', '机器学习', 'pytorch', 'tensorflow'], ['大模型·LLM', '工具·资源'], ['机器学习', 'AI']),
  keywordRule(['tutorial', '教程', 'documentation', 'docs'], ['教程·文档', '技术博客'], ['教程', '文档']),
  keywordRule(['interview', '面试', 'leetcode'], ['教程·文档', '语言·框架'], ['面试', '算法']),
];

function normalizedName(value: string): string {
  return value.toLocaleLowerCase().replace(/[\s·/]+/g, '');
}

function normalizedDomain(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/^www\./, '').replace(/\.$/, '');
}

function hostname(url: string): string {
  try {
    return normalizedDomain(new URL(url).hostname);
  } catch {
    return '';
  }
}

function domainMatches(host: string, domain: string): boolean {
  const candidate = normalizedDomain(domain);
  return !!candidate && (host === candidate || host.endsWith(`.${candidate}`));
}

function inputText(input: ClassifyInput): string {
  let path = '';
  try {
    const url = new URL(input.url);
    path = `${url.pathname}${url.search}`;
  } catch {
    path = '';
  }
  return [input.title, input.description, path]
    .filter(Boolean)
    .join('\n')
    .toLocaleLowerCase();
}

function keywordMatches(text: string, keyword: string): boolean {
  const term = keyword.trim().toLocaleLowerCase();
  if (!term) return false;
  if (/[\u3400-\u9fff]/u.test(term)) return text.includes(term);
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i').test(text);
}

function matchingDomains(rule: ClassifyRule, host: string): boolean {
  return !!rule.domains?.some((domain) => domainMatches(host, domain));
}

function matchingKeywords(rule: ClassifyRule, text: string): boolean {
  return !!rule.keywords?.some((keyword) => keywordMatches(text, keyword));
}

function resolveCategory(names: string[] | undefined, categories: CategoryRef[]): number | null {
  for (const name of names ?? []) {
    const candidate = normalizedName(name);
    if (!candidate) continue;
    const match = [...categories]
      .filter((category) => normalizedName(category.name) === candidate)
      .sort((a, b) => a.id - b.id)[0];
    if (match) return match.id;
  }
  return null;
}

function categoryNameMatch(text: string, categories: CategoryRef[]): CategoryRef | undefined {
  const parentIds = new Set(categories.map((category) => category.parentId).filter((id): id is number => id != null));
  const ordered = [...categories].filter((category) => !parentIds.has(category.id)).sort((a, b) => a.id - b.id);
  return ordered.find((category) => {
    const parts = category.name.split('·').map((part) => part.trim()).filter((part) => [...part].length >= 2);
    return [category.name, ...parts].some((part) => keywordMatches(text, part));
  });
}

export function classify(
  input: ClassifyInput,
  categories: CategoryRef[],
  rules: ClassifyRule[],
  votes: { categoryId: number; score: number }[] = [],
): ClassifyResult {
  const text = inputText(input);
  const host = hostname(input.url);
  const domainRules = rules.filter((item) => matchingDomains(item, host));
  const keywordRules = rules.filter((item) => matchingKeywords(item, text));
  const matchingRules = [...domainRules, ...keywordRules];
  const tags: string[] = [];
  const seenTags = new Set<string>();
  for (const item of matchingRules) {
    for (const rawTag of item.tags ?? []) {
      const tag = rawTag.trim();
      const key = tag.toLocaleLowerCase();
      if (!tag || seenTags.has(key)) continue;
      seenTags.add(key);
      tags.push(tag);
      if (tags.length === 5) break;
    }
    if (tags.length === 5) break;
  }

  let categoryId: number | null = null;
  let reason: ClassifyResult['reason'] = null;
  for (const item of domainRules) {
    categoryId = resolveCategory(item.categories, categories);
    if (categoryId != null) {
      reason = 'rule';
      break;
    }
  }
  if (categoryId == null) {
    for (const item of keywordRules) {
      categoryId = resolveCategory(item.categories, categories);
      if (categoryId != null) {
        reason = 'keyword';
        break;
      }
    }
  }
  if (categoryId == null) {
    const vote = [...votes]
      .filter((item) => item.score >= 0.2 && categories.some((category) => category.id === item.categoryId))
      .sort((a, b) => b.score - a.score || a.categoryId - b.categoryId)[0];
    if (vote) {
      categoryId = vote.categoryId;
      reason = 'similar';
    }
  }
  if (categoryId == null) {
    const match = categoryNameMatch(text, categories);
    if (match) {
      categoryId = match.id;
      reason = 'name';
    }
  }
  if (tags.length === 0 && categoryId != null) {
    const category = categories.find((item) => item.id === categoryId);
    if (category) tags.push(category.name);
  }
  return { categoryId, tags, reason };
}
