#!/usr/bin/env node
/**
 * 校验故事目录、文末信息块与手写索引是否一致。
 * 仅使用 Node.js 内置模块，无第三方依赖。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETTING_URL = 'https://github.com/MarchBeta2087/qunxing-middle';
const REQUIRED_FIELDS = ['作者', '许可协议', '发布日期', '设定来源'];
const UNSAFE_NAME = /[<>:"/\\|?*\[\]#%\u0000-\u001F\u007F]/;

const LICENSES = new Map([
  [
    'cc-by-4-0',
    {
      name: 'CC BY 4.0',
      licenseStart: 'Creative Commons Attribution 4.0 International\n',
    },
  ],
  [
    'cc-by-sa-4-0',
    {
      name: 'CC BY-SA 4.0',
      licenseStart: 'Creative Commons Attribution-ShareAlike 4.0 International\n',
    },
  ],
  [
    'cc0',
    {
      name: 'CC0 1.0 Universal',
      licenseStart: 'Creative Commons Legal Code\n\nCC0 1.0 Universal\n',
    },
  ],
]);

const ALLOWED_ROOT_DIRS = new Set([
  '.git',
  '.github',
  '.local',
  'node_modules',
  'scripts',
  'templates',
  ...LICENSES.keys(),
]);

const errors = [];
/** @type {Array<{ slug: string, author: string, title: string, date: string, relPath: string }>} */
const stories = [];

function toPosix(value) {
  return value.split(path.sep).join('/');
}

function displayPath(absolutePath) {
  return toPosix(path.relative(ROOT, absolutePath)) || '.';
}

function report(file, message) {
  errors.push(`${file}：${message}`);
}

function hasLine(text, line) {
  return text.split('\n').includes(line);
}

function readText(absolutePath) {
  let buffer;
  try {
    buffer = readFileSync(absolutePath);
  } catch (error) {
    report(displayPath(absolutePath), `无法读取：${error.message}`);
    return null;
  }

  let text = buffer.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) {
    report(displayPath(absolutePath), '文件不能以 UTF-8 BOM 开头');
    text = text.slice(1);
  }
  if (text.includes('\uFFFD')) {
    report(displayPath(absolutePath), '文件不是有效的 UTF-8 文本');
  }
  if (text.includes('\r')) {
    report(displayPath(absolutePath), '请使用 LF 换行，不要使用 CR 或 CRLF');
  }
  return text;
}

function readRequired(relativePath) {
  const absolutePath = path.join(ROOT, relativePath);
  if (!existsSync(absolutePath)) {
    report(relativePath, '缺少必需文件');
    return null;
  }
  return readText(absolutePath);
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1000 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

function validateNamePart(kind, value, file) {
  if (!value) {
    report(file, `${kind}不能为空`);
    return;
  }
  if (value !== value.trim()) {
    report(file, `${kind} “${value}” 不能以空白开头或结尾`);
  }
  if (value.startsWith('.')) {
    report(file, `${kind} “${value}” 不能以英文句点开头`);
  }
  if (value.endsWith('.')) {
    report(file, `${kind} “${value}” 不能以英文句点结尾`);
  }
  if (UNSAFE_NAME.test(value)) {
    report(
      file,
      `${kind} “${value}” 含有不允许的字符（< > : " / \\ | ? * [ ] # % 或控制字符）`,
    );
  }
}

function parseMetadata(text, file, expected) {
  let normalized = text.replace(/\r\n?/g, '\n');

  if (!normalized.endsWith('\n')) {
    report(file, '文件必须以换行结尾');
  } else {
    normalized = normalized.slice(0, -1);
    if (normalized.endsWith('\n')) {
      report(file, '文件结尾只保留一个换行');
      normalized = normalized.replace(/\n+$/, '');
    }
  }

  const separator = '\n---\n\n';
  const separatorIndex = normalized.lastIndexOf(separator);
  if (separatorIndex === -1) {
    report(file, '故事末尾缺少信息块：应先有一个独立的 --- 行，空一行后再写元数据');
    return new Map();
  }

  const metadataText = normalized.slice(separatorIndex + separator.length);
  const metadataLines = metadataText.split('\n');
  const fields = new Map();
  const fieldOrder = [];

  for (const line of metadataLines) {
    const match = /^- ([^：\n]+)：(.+)$/.exec(line);
    if (!match) {
      report(file, `信息块中的行不符合“- 字段：值”格式：${JSON.stringify(line)}`);
      continue;
    }
    const key = match[1].trim();
    const value = match[2].trim();
    if (fields.has(key)) {
      report(file, `信息块中重复出现字段“${key}”`);
      continue;
    }
    fields.set(key, value);
    fieldOrder.push(key);
  }

  for (const field of REQUIRED_FIELDS) {
    if (!fields.has(field)) {
      report(file, `信息块缺少字段“${field}”`);
    }
  }
  for (const field of fields.keys()) {
    if (!REQUIRED_FIELDS.includes(field)) {
      report(file, `信息块含有未知字段“${field}”`);
    }
  }

  const allRequiredPresent = REQUIRED_FIELDS.every((field) => fields.has(field));
  if (
    allRequiredPresent &&
    fields.size === REQUIRED_FIELDS.length &&
    fieldOrder.join('\u0000') !== REQUIRED_FIELDS.join('\u0000')
  ) {
    report(file, `信息块字段顺序必须为：${REQUIRED_FIELDS.join('、')}`);
  }

  if (fields.has('作者') && fields.get('作者') !== expected.author) {
    report(
      file,
      `“作者”字段 “${fields.get('作者')}” 与作者目录名 “${expected.author}” 不一致`,
    );
  }
  if (fields.has('许可协议') && fields.get('许可协议') !== expected.license.name) {
    report(
      file,
      `“许可协议”字段 “${fields.get('许可协议')}” 与所在目录要求的 “${expected.license.name}” 不一致`,
    );
  }
  if (fields.has('发布日期') && !isValidDate(fields.get('发布日期'))) {
    report(file, `“发布日期” “${fields.get('发布日期')}” 不是有效的 YYYY-MM-DD 日期`);
  }

  const source = fields.get('设定来源');
  const sourceLinkPattern = new RegExp(
    `^\\[[^\\]]+\\]\\(${SETTING_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)$`,
  );
  if (source !== undefined && !sourceLinkPattern.test(source)) {
    report(file, `“设定来源”必须是指向 ${SETTING_URL} 的 Markdown 链接`);
  }

  return fields;
}

function checkRootDirectories() {
  let entries;
  try {
    entries = readdirSync(ROOT, { withFileTypes: true });
  } catch (error) {
    report('.', `无法读取仓库根目录：${error.message}`);
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory() && !ALLOWED_ROOT_DIRS.has(entry.name)) {
      report(
        '.',
        `发现未约定的顶层目录 “${entry.name}”；请查阅 CONTRIBUTING.md，或同步更新校验脚本与说明`,
      );
    }
  }
}

function validateStory(absolutePath, relativePath, rawText, context) {
  const { slug, author, title, license } = context;
  const file = displayPath(absolutePath);
  const text = rawText.replace(/\r\n?/g, '\n');

  const trailingWhitespaceLine = text
    .split('\n')
    .findIndex((line) => /[ \t]+$/.test(line));
  if (trailingWhitespaceLine !== -1) {
    report(file, `第 ${trailingWhitespaceLine + 1} 行末尾有多余的空白字符`);
  }

  const firstNewline = text.indexOf('\n');
  const firstLine = firstNewline === -1 ? text : text.slice(0, firstNewline);
  if (!firstLine.startsWith('# ')) {
    report(file, '第一行必须是一级标题“# 故事标题”');
  } else if (firstLine !== `# ${title}`) {
    report(
      file,
      `一级标题 “${firstLine.slice(2)}” 必须与文件名去掉 .md 后完全一致（“${title}”）`,
    );
  }

  const fields = parseMetadata(text, file, { author, license });
  stories.push({
    slug,
    author,
    title,
    date: fields.get('发布日期') ?? '',
    relPath: relativePath,
  });
}

function checkLicenseDirectory(slug, license) {
  const directory = path.join(ROOT, slug);
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    report(`${slug}/`, `无法读取许可目录：${error.message}`);
    return null;
  }
  entries.sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));

  let readme = null;
  let hasLicense = false;
  let hasReadme = false;

  for (const entry of entries) {
    if (entry.name === 'README.md') {
      hasReadme = entry.isFile();
      continue;
    }
    if (entry.name === 'LICENSE') {
      hasLicense = entry.isFile();
      continue;
    }
    if (!entry.isDirectory()) {
      report(`${slug}/`, `许可目录下只能包含 README.md、LICENSE 和作者目录，发现“${entry.name}”`);
      continue;
    }

    const author = entry.name;
    const authorDisplay = `${slug}/${author}/`;
    validateNamePart('作者目录名', author, authorDisplay);
    const authorDirectory = path.join(directory, author);
    let children;
    try {
      children = readdirSync(authorDirectory, { withFileTypes: true });
    } catch (error) {
      report(authorDisplay, `无法读取作者目录：${error.message}`);
      continue;
    }
    children.sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));

    if (children.length === 0) {
      report(authorDisplay, '作者目录为空');
    }

    for (const child of children) {
      const childDisplay = `${authorDisplay}${child.name}`;
      if (!child.isFile()) {
        report(childDisplay, '作者目录下只能直接存放故事 Markdown 文件，不能有子目录或其他条目');
        continue;
      }
      if (!child.name.endsWith('.md')) {
        report(childDisplay, '作者目录下只允许 .md 故事文件');
        continue;
      }
      const title = child.name.slice(0, -3);
      if (title === 'README' || title === 'LICENSE') {
        report(childDisplay, '故事文件名不能使用保留名称 README.md 或 LICENSE.md');
        continue;
      }
      validateNamePart('故事标题', title, childDisplay);
      const absolutePath = path.join(authorDirectory, child.name);
      const rawText = readText(absolutePath);
      if (rawText !== null) {
        validateStory(absolutePath, childDisplay, rawText, { slug, author, title, license });
      }
    }
  }

  if (!hasReadme) {
    report(`${slug}/README.md`, '缺少必需文件');
  } else {
    readme = readText(path.join(directory, 'README.md'));
  }

  if (!hasLicense) {
    report(`${slug}/LICENSE`, '缺少必需文件');
  } else {
    const licenseText = readText(path.join(directory, 'LICENSE'));
    if (licenseText !== null) {
      if (!licenseText.startsWith(license.licenseStart)) {
        report(`${slug}/LICENSE`, `不是 ${license.name} 的官方许可证全文（文件开头不匹配）`);
      }
      if (licenseText.length < 5000) {
        report(`${slug}/LICENSE`, '许可证全文长度异常，请使用官方完整文本');
      }
    }
  }

  return readme;
}

function extractLinkTargets(markdown) {
  const targets = [];
  const pattern = /\]\(\s*(?:<([^>\n]+)>|([^\s)]+))(?:\s+["'][^"']*["'])?\s*\)/g;
  for (const match of markdown.matchAll(pattern)) {
    const rawTarget = match[1] ?? match[2];
    let target = rawTarget;
    try {
      target = decodeURIComponent(rawTarget);
    } catch {
      // 保留原始内容，让它作为未匹配目标由后续检查报告。
    }
    targets.push(target.replace(/^\.\//, ''));
  }
  return targets;
}

function checkIndexTargets(rootReadme, licenseReadmes) {
  if (rootReadme !== null) {
    const storyPaths = new Set(stories.map((story) => story.relPath));
    const rootStoryTargets = new Set(
      extractLinkTargets(rootReadme).filter((target) => {
        const parts = target.split('/');
        return parts.length === 3 && LICENSES.has(parts[0]) && parts[2].endsWith('.md');
      }),
    );
    for (const target of rootStoryTargets) {
      if (!storyPaths.has(target)) {
        report('README.md', `“故事目录”链接了不存在的故事文件：${target}`);
      }
    }
  }

  for (const slug of LICENSES.keys()) {
    const licenseReadme = licenseReadmes.get(slug) ?? null;
    if (licenseReadme === null) {
      continue;
    }
    const expected = new Set(
      stories
        .filter((story) => story.slug === slug)
        .map((story) => `${story.author}/${story.title}.md`),
    );
    const actual = new Set(
      extractLinkTargets(licenseReadme).filter(
        (target) => /^[^/]+\/[^/]+\.md$/.test(target) && !target.startsWith('../'),
      ),
    );
    for (const target of actual) {
      if (!expected.has(target)) {
        report(`${slug}/README.md`, `故事列表链接了本目录中不存在的故事文件：${target}`);
      }
    }
  }
}

function checkDocumentation(rootReadme, contributing, template, licenseReadmes) {
  for (const [file, text] of [
    ['README.md', rootReadme],
    ['CONTRIBUTING.md', contributing],
    ['templates/story.md', template],
  ]) {
    if (text !== null && !text.includes(SETTING_URL)) {
      report(file, `必须明确写出设定来源链接 ${SETTING_URL}`);
    }
  }

  if (rootReadme !== null) {
    for (const [slug, license] of LICENSES) {
      const row = `| \`${slug}\` | ${license.name} | [故事列表](${slug}/README.md) | [LICENSE](${slug}/LICENSE) |`;
      if (!hasLine(rootReadme, row)) {
        report('README.md', `“许可协议”表格缺少或未按规范填写此条：${row}`);
      }
    }
  }

  for (const [slug, license] of LICENSES) {
    const licenseReadme = licenseReadmes.get(slug) ?? null;
    if (licenseReadme === null) {
      continue;
    }
    if (licenseReadme.split('\n')[0] !== `# ${license.name} 故事列表`) {
      report(`${slug}/README.md`, `标题必须为 “# ${license.name} 故事列表”`);
    }
    if (!licenseReadme.includes('](LICENSE)')) {
      report(`${slug}/README.md`, '缺少指向本目录 LICENSE 的链接');
    }
    if (!licenseReadme.includes('](../CONTRIBUTING.md)')) {
      report(`${slug}/README.md`, '缺少指向 ../CONTRIBUTING.md 的链接');
    }
  }
}

function checkIndexRows(rootReadme, licenseReadmes) {
  for (const story of stories) {
    const { slug, author, title, date, relPath } = story;
    const license = LICENSES.get(slug);

    if (rootReadme !== null) {
      const expectedRow = `| [${license.name}](${slug}/README.md) | ${author} | [《${title}》](<${relPath}>) | ${date} |`;
      if (!hasLine(rootReadme, expectedRow)) {
        report('README.md', `“故事目录”缺少或未按规范填写此条：${expectedRow}`);
      }
    }

    const licenseReadme = licenseReadmes.get(slug) ?? null;
    if (licenseReadme !== null) {
      const expectedItem = `- [《${title}》](<${author}/${title}.md>) — ${author}，${date}`;
      if (!hasLine(licenseReadme, expectedItem)) {
        report(`${slug}/README.md`, `故事列表缺少或未按规范填写此条：${expectedItem}`);
      }
    }
  }
}

checkRootDirectories();

const rootReadme = readRequired('README.md');
const contributing = readRequired('CONTRIBUTING.md');
const template = readRequired('templates/story.md');
const licenseReadmes = new Map();

for (const [slug, license] of LICENSES) {
  const readme = checkLicenseDirectory(slug, license);
  if (readme !== null) {
    licenseReadmes.set(slug, readme);
  }
}

checkDocumentation(rootReadme, contributing, template, licenseReadmes);
checkIndexRows(rootReadme, licenseReadmes);
checkIndexTargets(rootReadme, licenseReadmes);

if (errors.length > 0) {
  console.error(`校验失败：发现 ${errors.length} 个问题。\n`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  const counts = [...LICENSES.keys()]
    .map((slug) => `${slug} ${stories.filter((story) => story.slug === slug).length} 篇`)
    .join('，');
  console.log(`校验通过：${stories.length} 篇故事，0 个问题（${counts}）。`);
}
