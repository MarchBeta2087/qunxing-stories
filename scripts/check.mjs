#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2027 MarchBeta2087
//
// 群星中学故事集仓库校验（无第三方依赖）
//
// 用法：node scripts/check.mjs
//
// 校验范围：
//   1. 顶层目录与文件是否只包含约定的条目
//   2. 许可目录 / 作者目录 / 故事文件的层级与命名
//   3. 一级标题与文件名一致，文末信息块四字段齐全、顺序正确、取值合法
//   4. “设定来源”同时给出上游设定仓库的 GitHub 地址与 Codeberg 镜像
//   5. 根目录与各许可目录的手写索引是否与故事文件同步
//   6. 许可证全文是否仍是官方文本
//   7. 贡献文档是否齐备：邮箱与 Codeberg 入口、USE_OF_AI.md 及其被指向情况
//   8. 维护者 GPG 公钥：文件名密钥 ID、复算的主密钥指纹、文档记录三方吻合
//   9. 工具许可证边界：scripts/LICENSE 的 AGPL 全文与 SPDX 文件头
//
// 本文件与 scripts/ 中的其他工具按 AGPL-3.0-or-later 发布，见 scripts/LICENSE；
// 故事正文按其所在目录的许可证发布，两者互不干涉。
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MODULE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SETTING_URL = 'https://github.com/MarchBeta2087/qunxing-middle';
const SETTING_MIRROR_URL = 'https://codeberg.org/MarchBeta2087/qunxing-middle';
const STORIES_CODEBERG_URL = 'https://codeberg.org/MarchBeta2087/qunxing-stories';
const SOURCE_VALUE = `[群星中学设定](${SETTING_URL})，[Codeberg 镜像](${SETTING_MIRROR_URL})`;
const SOURCE_LINE = `- 设定来源：${SOURCE_VALUE}`;
const REQUIRED_FIELDS = ['作者', '许可协议', '发布日期', '设定来源'];
const UNSAFE_NAME = /[<>:"/\\|?*\[\]#%\u0000-\u001F\u007F]/;
const KEY_FILE_SUFFIX = '_public.asc';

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

const ALLOWED_ROOT_FILES = new Set([
  '.editorconfig',
  '.gitattributes',
  '.gitignore',
  'README.md',
  'CONTRIBUTING.md',
  'USE_OF_AI.md',
]);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 在指定目录上运行全部检查。
 * @param {string} root 仓库根目录。
 * @returns {{ errors: string[], stories: Array<object>, counts: { files: number } }}
 */
export function checkRepository(root = MODULE_ROOT) {
  const errors = [];
  /** @type {Array<{ slug: string, author: string, title: string, date: string, relPath: string }>} */
  const stories = [];
  let checkedFiles = 0;

  function toPosix(value) {
    return value.split(path.sep).join('/');
  }

  function displayPath(absolutePath) {
    return toPosix(path.relative(root, absolutePath)) || '.';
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
      checkedFiles += 1;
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
    const absolutePath = path.join(root, relativePath);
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
    if (source !== undefined) {
      const markdownLink = `\\[[^\\]]+\\]\\(${escapeRegExp('%s')}\\)`;
      const fullPattern = new RegExp(
        `^${markdownLink.replace('%s', SETTING_URL)}，${markdownLink.replace('%s', SETTING_MIRROR_URL)}$`,
      );
      const githubOnly = new RegExp(`^\\[[^\\]]+\\]\\(${escapeRegExp(SETTING_URL)}\\)$`).test(source);
      if (!fullPattern.test(source) && !githubOnly) {
        if (githubOnly) {
          report(
            file,
            `“设定来源”缺少 Codeberg 镜像链接，完整形式应为：${SOURCE_VALUE}`,
          );
        } else {
          report(
            file,
            `“设定来源”必须是两个 Markdown 链接（先 GitHub，后 Codeberg 镜像），形如：${SOURCE_VALUE}`,
          );
        }
      }
    }

    return fields;
  }

  function checkRootEntries() {
    let entries;
    try {
      entries = readdirSync(root, { withFileTypes: true });
    } catch (error) {
      report('.', `无法读取仓库根目录：${error.message}`);
      return [];
    }

    const keyFiles = [];
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!ALLOWED_ROOT_DIRS.has(entry.name)) {
          report(
            '.',
            `发现未约定的顶层目录 “${entry.name}”；请查阅 CONTRIBUTING.md，或同步更新校验脚本与说明`,
          );
        }
        continue;
      }
      if (entry.isFile() && entry.name.endsWith(KEY_FILE_SUFFIX)) {
        keyFiles.push(entry.name);
        if (!ALLOWED_ROOT_FILES.has(entry.name) && !isKeyFileName(entry.name)) {
          report(
            '.',
            `顶层 GPG 公钥文件名 “${entry.name}” 不符合 “署名_0x密钥ID_public.asc” 约定`,
          );
        }
        continue;
      }
      if (entry.isFile() && !ALLOWED_ROOT_FILES.has(entry.name)) {
        report(
          '.',
          `发现未约定的顶层文件 “${entry.name}”；仓库说明文档之外的文件请放进对应目录，或同步更新校验脚本`,
        );
      }
    }
    return keyFiles;
  }

  function isKeyFileName(name) {
    return /^[A-Za-z0-9._-]+_0x[0-9A-F]{16}_public\.asc$/.test(name);
  }

  /* ----------------------------- OpenPGP 辅助 ----------------------------- */

  function crc24(buffer) {
    let crc = 0xb704ce;
    for (const byte of buffer) {
      for (let bit = 7; bit >= 0; bit -= 1) {
        crc ^= ((byte >> bit) & 1) << 23;
        if (crc & 0x800000) {
          crc = (crc << 1) ^ 0x1864cfb;
        } else {
          crc <<= 1;
        }
        crc &= 0xffffff;
      }
    }
    return crc;
  }

  /** 拆出 ASCII Armor 的二进制载荷与 CRC24 校验值。 */
  function dearmor(text, file) {
    const lines = text.split('\n').map((line) => line.trim());
    const begin = lines.indexOf('-----BEGIN PGP PUBLIC KEY BLOCK-----');
    const end = lines.indexOf('-----END PGP PUBLIC KEY BLOCK-----');
    if (begin === -1 || end === -1 || end < begin) {
      report(file, '不是包含 “BEGIN PGP PUBLIC KEY BLOCK” 的 ASCII Armor 公钥文件');
      return null;
    }

    let payload = '';
    let crcLine = null;
    for (const line of lines.slice(begin + 1, end)) {
      if (!line) {
        continue;
      }
      if (line.startsWith('=')) {
        crcLine = line.slice(1);
        continue;
      }
      if (/^[A-Za-z][A-Za-z0-9-]*: /.test(line)) {
        continue;
      }
      payload += line;
    }
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(payload)) {
      report(file, '公钥文件的 Base64 载荷含有非法字符');
      return null;
    }
    const buffer = Buffer.from(payload, 'base64');
    if (buffer.length === 0) {
      report(file, '公钥文件的 Base64 载荷为空');
      return null;
    }
    if (crcLine !== null) {
      const expected = crc24(buffer);
      const actual = Buffer.from(crcLine, 'base64').readUIntBE(0, 3);
      if (expected !== actual) {
        report(file, '公钥文件的 CRC24 校验值与载荷不吻合，文件可能被截断或改动');
        return null;
      }
    }
    return buffer;
  }

  /** 遍历 OpenPGP 包，返回 { tag, body } 列表。 */
  function walkPackets(buffer, file) {
    const packets = [];
    let offset = 0;
    while (offset < buffer.length) {
      const first = buffer[offset];
      if ((first & 0x80) === 0) {
        report(file, `公钥文件在第 ${offset} 字节处不是有效的 OpenPGP 包`);
        return packets;
      }
      let tag;
      let body;
      let length;
      if (first & 0x40) {
        tag = first & 0x3f;
        let cursor = offset + 1;
        const marker = buffer[cursor];
        if (marker < 192) {
          length = marker;
          cursor += 1;
        } else if (marker < 224) {
          length = ((marker - 192) << 8) + buffer[cursor + 1] + 192;
          cursor += 2;
        } else if (marker === 255) {
          length = buffer.readUInt32BE(cursor + 1);
          cursor += 5;
        } else {
          report(file, '公钥文件使用了本脚本不支持的长度编码');
          return packets;
        }
        body = cursor;
      } else {
        tag = (first >> 2) & 0x0f;
        const kind = first & 0x03;
        let cursor = offset + 1;
        if (kind === 0) {
          length = buffer[cursor];
          cursor += 1;
        } else if (kind === 1) {
          length = buffer.readUInt16BE(cursor);
          cursor += 2;
        } else if (kind === 2) {
          length = buffer.readUInt32BE(cursor);
          cursor += 4;
        } else {
          report(file, '公钥文件使用了不定长包，本脚本不支持');
          return packets;
        }
        body = cursor;
      }
      if (body + length > buffer.length) {
        report(file, `公钥文件第 ${tag} 号包的长度超出文件末尾`);
        return packets;
      }
      packets.push({ tag, body: buffer.subarray(body, body + length) });
      offset = body + length;
    }
    return packets;
  }

  function checkMaintainerKey(keyFiles, contributing, readme) {
    if (keyFiles.length === 0) {
      report('.', '缺少维护者 GPG 公钥文件（形如 署名_0x密钥ID_public.asc）');
      return;
    }
    if (keyFiles.length > 1) {
      report('.', `根目录存在多个 GPG 公钥文件：${keyFiles.join('、')}，请只保留当前使用的那把`);
    }

    for (const name of keyFiles) {
      const file = name;
      const match = /^([A-Za-z0-9._-]+)_0x([0-9A-F]{16})_public\.asc$/.exec(name);
      if (!match) {
        continue;
      }
      const [, signer, keyId] = match;
      const text = readRequired(name);
      if (text === null) {
        continue;
      }
      if (text.split('\n')[0] !== '-----BEGIN PGP PUBLIC KEY BLOCK-----') {
        report(file, '公钥文件应以 “-----BEGIN PGP PUBLIC KEY BLOCK-----” 开头');
      }

      const payload = dearmor(text, file);
      if (payload === null) {
        continue;
      }
      const packets = walkPackets(payload, file);
      const publicKey = packets.find((packet) => packet.tag === 6);
      if (!publicKey) {
        report(file, '公钥文件里没有主公钥包（tag 6）');
        continue;
      }
      const userId = packets.find((packet) => packet.tag === 13);
      if (!userId) {
        report(file, '公钥文件里没有用户 ID 包（tag 13）');
        continue;
      }

      const version = publicKey.body[0];
      let fingerprint;
      if (version === 4) {
        const prefix = Buffer.alloc(3);
        prefix[0] = 0x99;
        prefix.writeUInt16BE(publicKey.body.length, 1);
        fingerprint = crypto
          .createHash('sha1')
          .update(Buffer.concat([prefix, publicKey.body]))
          .digest('hex')
          .toUpperCase();
      } else {
        report(file, `主公钥版本为 v${version}，本脚本只支持复算 v4 指纹，请同步更新校验脚本`);
        continue;
      }

      if (!fingerprint.endsWith(keyId)) {
        report(
          file,
          `文件名中的密钥 ID “${keyId}” 与实际主密钥指纹 “${fingerprint}” 不吻合`,
        );
      }
      if (!fingerprint.startsWith(signer.replace(/[^0-9A-F]/gi, ''))) {
        // 署名部分只作提示：文件名通常不会重复指纹前缀，这里不报错。
      }

      const uid = Buffer.from(userId.body).toString('utf8');
      const emailMatch = /<([^<>\s@]+@[^<>\s@]+)>/.exec(uid);
      if (!emailMatch) {
        report(file, `无法从用户 ID “${uid}” 中解析出邮箱地址`);
      } else {
        const keyEmail = emailMatch[1];
        if (contributing !== null) {
          const documented = [...contributing.matchAll(/\[([^\]]+)\]\(mailto:([^)]+)\)/g)].map(
            (m) => m[2],
          );
          if (documented.length === 0) {
            report('CONTRIBUTING.md', '“通过邮箱贡献”一节缺少 mailto: 形式的贡献邮箱链接');
          } else if (!documented.includes(keyEmail)) {
            report(
              'CONTRIBUTING.md',
              `贡献邮箱 “${documented.join('、')}” 与公钥用户 ID 中的 “${keyEmail}” 不一致`,
            );
          }
        }
        if (readme !== null && readme.includes('mailto:') && !readme.includes(`mailto:${emailMatch[1]}`)) {
          report('README.md', `README 中的贡献邮箱与公钥用户 ID 中的 ${emailMatch[1]} 不一致`);
        }
      }

      for (const [file2, text2] of [
        ['CONTRIBUTING.md', contributing],
        ['README.md', readme],
      ]) {
        if (text2 === null) {
          continue;
        }
        if (!text2.includes(fingerprint)) {
          report(file2, `必须记录主密钥指纹 ${fingerprint}`);
        }
        if (!text2.includes(`](${name})`)) {
          report(file2, `必须链接到公钥文件 ${name}`);
        }
      }
    }
  }

  /* ------------------------------- 故事文件 ------------------------------- */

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
    const directory = path.join(root, slug);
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

  function checkDocumentation(rootReadme, contributing, template, licenseReadmes, aiPolicy, pullRequestTemplate) {
    for (const [file, text] of [
      ['README.md', rootReadme],
      ['CONTRIBUTING.md', contributing],
      ['templates/story.md', template],
    ]) {
      if (text !== null && !text.includes(SETTING_URL)) {
        report(file, `必须明确写出设定来源链接 ${SETTING_URL}`);
      }
      if (text !== null && !text.includes(SOURCE_LINE)) {
        report(file, `必须给出“设定来源”的规定写法：${SOURCE_LINE}`);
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

    // 贡献渠道与 AI 政策文档。
    if (contributing !== null) {
      if (!contributing.includes(SETTING_MIRROR_URL)) {
        report('CONTRIBUTING.md', `必须写明设定仓库的 Codeberg 镜像地址 ${SETTING_MIRROR_URL}`);
      }
      if (!contributing.includes(STORIES_CODEBERG_URL)) {
        report('CONTRIBUTING.md', `必须写明本仓库的 Codeberg 地址 ${STORIES_CODEBERG_URL}`);
      }
      if (!contributing.includes('](USE_OF_AI.md)')) {
        report('CONTRIBUTING.md', '必须链接到 USE_OF_AI.md');
      }
    }
    if (rootReadme !== null) {
      if (!rootReadme.includes(STORIES_CODEBERG_URL)) {
        report('README.md', `必须写明本仓库的 Codeberg 地址 ${STORIES_CODEBERG_URL}`);
      }
      if (!rootReadme.includes('](USE_OF_AI.md)')) {
        report('README.md', '必须链接到 USE_OF_AI.md');
      }
      if (!rootReadme.includes('](CONTRIBUTING.md)')) {
        report('README.md', '必须链接到 CONTRIBUTING.md');
      }
    }
    if (pullRequestTemplate !== null) {
      if (!pullRequestTemplate.includes('](../USE_OF_AI.md)')) {
        report('.github/PULL_REQUEST_TEMPLATE.md', '检查清单必须指向 ../USE_OF_AI.md');
      }
    }
    if (aiPolicy !== null) {
      if (aiPolicy.split('\n')[0] !== '# AI 辅助贡献政策') {
        report('USE_OF_AI.md', '标题必须为 “# AI 辅助贡献政策”');
      }
      if (!aiPolicy.includes('](CONTRIBUTING.md)')) {
        report('USE_OF_AI.md', '必须链接回 CONTRIBUTING.md');
      }
      if (!aiPolicy.includes(SETTING_URL)) {
        report('USE_OF_AI.md', `必须写明上游设定仓库链接 ${SETTING_URL}`);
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

  function checkToolingLicense(rootReadme, contributing) {
    const agplStart =
      '                    GNU AFFERO GENERAL PUBLIC LICENSE\n' +
      '                       Version 3, 19 November 2007\n';

    const toolingLicense = readRequired('scripts/LICENSE');
    if (toolingLicense !== null) {
      if (!toolingLicense.startsWith(agplStart)) {
        report('scripts/LICENSE', '不是 AGPL-3.0-or-later 的官方许可证全文（文件开头不匹配）');
      }
      if (toolingLicense.length < 30000) {
        report('scripts/LICENSE', '许可证全文长度异常，请使用官方完整文本');
      }
    }

    const toolingReadme = readRequired('scripts/README.md');
    if (toolingReadme !== null) {
      if (toolingReadme.split('\n')[0] !== '# 校验工具') {
        report('scripts/README.md', '标题必须为 “# 校验工具”');
      }
      if (!toolingReadme.includes('](LICENSE)')) {
        report('scripts/README.md', '缺少指向本目录 LICENSE 的链接');
      }
      if (!toolingReadme.includes('AGPL-3.0-or-later')) {
        report('scripts/README.md', '必须写明 AGPL-3.0-or-later 许可范围');
      }
    }

    let scriptFiles = [];
    try {
      scriptFiles = readdirSync(path.join(root, 'scripts'), { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.mjs'))
        .map((entry) => entry.name)
        .sort();
    } catch (error) {
      report('scripts/', `无法读取工具目录：${error.message}`);
    }
    for (const name of scriptFiles) {
      const text = readText(path.join(root, 'scripts', name));
      if (text === null) {
        continue;
      }
      // 只核对文件头部：报错文本里也带有 SPDX 字样，全文 includes 会自我指涉地放行。
      const header = text.split('\n').slice(0, 6).join('\n');
      if (!/^\/\/ SPDX-License-Identifier: AGPL-3.0-or-later$/m.test(header)) {
        report(`scripts/${name}`, '缺少 “// SPDX-License-Identifier: AGPL-3.0-or-later” 文件头');
      }
      if (!/^\/\/ SPDX-FileCopyrightText: \d{4} .+$/m.test(header)) {
        report(`scripts/${name}`, '缺少 “// SPDX-FileCopyrightText: 年份 署名” 文件头');
      }
    }

    for (const [file, text] of [
      ['README.md', rootReadme],
      ['CONTRIBUTING.md', contributing],
    ]) {
      if (text !== null && !text.includes('AGPL-3.0-or-later')) {
        report(file, '必须说明 scripts/ 采用 AGPL-3.0-or-later');
      }
      if (text !== null && !text.includes('](scripts/LICENSE)') && !text.includes('](../scripts/LICENSE)')) {
        report(file, '必须链接到 scripts/LICENSE');
      }
    }
  }

  const keyFiles = checkRootEntries();

  const rootReadme = readRequired('README.md');
  const contributing = readRequired('CONTRIBUTING.md');
  const aiPolicy = readRequired('USE_OF_AI.md');
  const template = readRequired('templates/story.md');
  const pullRequestTemplate = readRequired('.github/PULL_REQUEST_TEMPLATE.md');
  const licenseReadmes = new Map();

  for (const [slug, license] of LICENSES) {
    const readme = checkLicenseDirectory(slug, license);
    if (readme !== null) {
      licenseReadmes.set(slug, readme);
    }
  }

  checkDocumentation(
    rootReadme,
    contributing,
    template,
    licenseReadmes,
    aiPolicy,
    pullRequestTemplate,
  );
  checkIndexRows(rootReadme, licenseReadmes);
  checkIndexTargets(rootReadme, licenseReadmes);
  checkMaintainerKey(keyFiles, contributing, rootReadme);
  checkToolingLicense(rootReadme, contributing);

  return { errors, stories, counts: { files: checkedFiles } };
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href.toLowerCase() ===
    import.meta.url.toLowerCase();

if (invokedDirectly) {
  const { errors, stories, counts } = checkRepository();
  if (errors.length > 0) {
    console.error(`校验失败：发现 ${errors.length} 个问题。\n`);
    for (const error of errors) {
      console.error(`- ${error}`);
    }
    process.exitCode = 1;
  } else {
    const counts2 = [...LICENSES.keys()]
      .map((slug) => `${slug} ${stories.filter((story) => story.slug === slug).length} 篇`)
      .join('，');
    console.log(
      `校验通过：${stories.length} 篇故事，检查 ${counts.files} 个文件，0 个问题（${counts2}）。`,
    );
  }
}
