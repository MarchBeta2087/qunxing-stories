#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2027 MarchBeta2087
//
// 反向自测：确认 check.mjs 确实能发现问题，而不是静默通过。
//
// 用法：node scripts/self-test.mjs
//
// 做法：把仓库复制到系统临时目录（跳过 .git/、.local/、node_modules/），
// 先断言副本基线 0 错误，再按下面的 CASES 逐项植入一类错误、重新校验，
// 要求指定的问题一定被报告出来。全程不改动工作区的任何文件。

import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { checkRepository } from './check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORY = 'cc-by-sa-4-0/MarchBeta2087/Haskell 社与瑞典语社的周六战争.md';
const KEY_FILE = 'MarchBeta2087_0x6BAFE14DB2693ABA_public.asc';
const FINGERPRINT = '6083E48526191A0AD8AD0F3C6BAFE14DB2693ABA';
const SOURCE_LINE =
  '- 设定来源：[群星中学设定](https://github.com/MarchBeta2087/qunxing-middle)，' +
  '[Codeberg 镜像](https://codeberg.org/MarchBeta2087/qunxing-middle)';
const GITHUB_ONLY =
  '- 设定来源：[群星中学设定](https://github.com/MarchBeta2087/qunxing-middle)';
const MIRROR_URL = 'https://codeberg.org/MarchBeta2087/qunxing-middle';

function copyRepo(target) {
  mkdirSync(target, { recursive: true });
  cpSync(ROOT, target, {
    recursive: true,
    filter: (source) => {
      const relative = path.relative(ROOT, source).split(path.sep).join('/');
      if (!relative) {
        return true;
      }
      const top = relative.split('/')[0];
      return top !== '.git' && top !== '.local' && top !== 'node_modules';
    },
  });
}

function makeRepo(dir) {
  const abs = (relative) => path.join(dir, ...relative.split('/'));
  return {
    abs,
    read(relative) {
      return readFileSync(abs(relative), 'utf8');
    },
    write(relative, text) {
      writeFileSync(abs(relative), text, 'utf8');
    },
    replace(relative, from, to) {
      const text = this.read(relative);
      if (!text.includes(from)) {
        throw new Error(`植入失败：${relative} 中找不到 ${JSON.stringify(from)}`);
      }
      this.write(relative, text.replace(from, to));
    },
    replaceAll(relative, from, to) {
      const text = this.read(relative);
      if (!text.includes(from)) {
        throw new Error(`植入失败：${relative} 中找不到 ${JSON.stringify(from)}`);
      }
      this.write(relative, text.split(from).join(to));
    },
    dropLine(relative, needle) {
      const lines = this.read(relative).split('\n');
      const index = lines.findIndex((line) => line.includes(needle));
      if (index === -1) {
        throw new Error(`植入失败：${relative} 中没有含 ${JSON.stringify(needle)} 的行`);
      }
      lines.splice(index, 1);
      this.write(relative, lines.join('\n'));
    },
    remove(relative) {
      if (!existsFile(relative)) {
        throw new Error(`植入失败：${relative} 不存在`);
      }
      unlinkSync(abs(relative));
    },
    create(relative, text = '') {
      if (existsFile(relative)) {
        throw new Error(`植入失败：${relative} 已存在`);
      }
      mkdirSync(path.dirname(abs(relative)), { recursive: true });
      writeFileSync(abs(relative), text, 'utf8');
    },
    rename(from, to) {
      const text = this.read(from);
      this.remove(from);
      this.write(to, text);
    },
  };

  function existsFile(relative) {
    try {
      readFileSync(abs(relative));
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * 每一例都会重新复制一份仓库副本。
 * `expect` 是校验输出中必须出现的片段；`name` 只用于打印。
 */
const CASES = [
  {
    name: '一级标题与文件名不一致',
    expect: '必须与文件名去掉 .md 后完全一致',
    run: (repo) => repo.replace(STORY, '# Haskell 社与瑞典语社的周六战争\n', '# Haskell 社与瑞典语社的周六战争（续）\n'),
  },
  {
    name: '文末信息块分隔符被改写',
    expect: '故事末尾缺少信息块',
    run: (repo) => {
      const breakChar = String.fromCharCode(10);
      const before = breakChar + '---' + breakChar + breakChar + '- 作者：';
      const after = breakChar + '===' + breakChar + breakChar + '- 作者：';
      const text = repo.read(STORY);
      if (!text.includes(before)) {
        throw new Error('植入失败：找不到信息块分隔符');
      }
      repo.write(STORY, text.split(before).join(after));
    },
  },
  {
    name: '信息块出现未知字段',
    expect: '信息块含有未知字段',
    run: (repo) => repo.replace(STORY, SOURCE_LINE, `${SOURCE_LINE}\n- 备注：多出来的字段`),
  },
  {
    name: '信息块字段顺序颠倒',
    expect: '信息块字段顺序必须为',
    run: (repo) =>
      repo.replace(
        STORY,
        '- 作者：MarchBeta2087\n- 许可协议：CC BY-SA 4.0\n',
        '- 许可协议：CC BY-SA 4.0\n- 作者：MarchBeta2087\n',
      ),
  },
  {
    name: '作者字段与作者目录不符',
    expect: '与作者目录名',
    run: (repo) => repo.replace(STORY, '- 作者：MarchBeta2087', '- 作者：别人'),
  },
  {
    name: '许可协议字段与所在目录不符',
    expect: '与所在目录要求的',
    run: (repo) => repo.replace(STORY, '- 许可协议：CC BY-SA 4.0', '- 许可协议：CC BY 4.0'),
  },
  {
    name: '发布日期不是真实日期',
    expect: '不是有效的 YYYY-MM-DD 日期',
    run: (repo) => repo.replace(STORY, '- 发布日期：2027-01-02', '- 发布日期：2027-13-40'),
  },
  {
    name: '设定来源缺少 Codeberg 镜像链接',
    expect: '缺少 Codeberg 镜像链接',
    run: (repo) => repo.replace(STORY, SOURCE_LINE, GITHUB_ONLY),
  },
  {
    name: '设定来源换成别的地址',
    expect: '必须是两个 Markdown 链接',
    run: (repo) =>
      repo.replace(STORY, SOURCE_LINE, '- 设定来源：[群星中学设定](https://example.com/qunxing)'),
  },
  {
    name: '正文行尾有多余空白',
    expect: '行末尾有多余的空白字符',
    run: (repo) => repo.replace(STORY, '我叫林默，', '我叫林默，   \n'),
  },
  {
    name: '故事文件使用 CRLF 换行',
    expect: '请使用 LF 换行',
    run: (repo) => {
      const text = repo.read(STORY);
      repo.write(STORY, text.split(String.fromCharCode(10)).join(String.fromCharCode(13, 10)));
    },
  },
  {
    name: '故事文件缺少结尾换行',
    expect: '文件必须以换行结尾',
    run: (repo) => repo.write(STORY, repo.read(STORY).replace(/\n$/, '')),
  },
  {
    name: '根目录故事索引缺少条目',
    expect: '“故事目录”缺少或未按规范填写此条',
    run: (repo) => repo.dropLine('README.md', '| [CC BY-SA 4.0](cc-by-sa-4-0/README.md) | MarchBeta2087 |'),
  },
  {
    name: '许可目录故事索引缺少条目',
    expect: '故事列表缺少或未按规范填写此条',
    run: (repo) => repo.dropLine('cc-by-sa-4-0/README.md', '- [《Haskell 社与瑞典语社的周六战争》'),
  },
  {
    name: '根目录索引链接到不存在的故事',
    expect: '链接了不存在的故事文件',
    run: (repo) => repo.replace('README.md', '周六战争.md>)', '查无此篇.md>)'),
  },
  {
    name: '根目录索引日期与文末不一致',
    expect: '“故事目录”缺少或未按规范填写此条',
    run: (repo) => repo.replace('README.md', '周六战争.md>) | 2027-01-02 |', '周六战争.md>) | 2026-12-31 |'),
  },
  {
    name: '作者目录里放了非故事文件',
    expect: '作者目录下只允许 .md 故事文件',
    run: (repo) => repo.create('cc-by-sa-4-0/MarchBeta2087/草稿.txt', '随手记'),
  },
  {
    name: '许可目录里直接放了文件',
    expect: '许可目录下只能包含 README.md、LICENSE 和作者目录',
    run: (repo) => repo.create('cc0/说明.md', '# 说明'),
  },
  {
    name: '根目录出现未约定的文件',
    expect: '发现未约定的顶层文件',
    run: (repo) => repo.create('2027-01-02-email.patch', 'From: ...\n'),
  },
  {
    name: '根目录出现未约定的目录',
    expect: '发现未约定的顶层目录',
    run: (repo) => repo.create('docs/说明.md', '# 说明'),
  },
  {
    name: '许可证全文被改动',
    expect: '不是 CC BY-SA 4.0 的官方许可证全文',
    run: (repo) => repo.write('cc-by-sa-4-0/LICENSE', `改写过的许可证\n${repo.read('cc-by-sa-4-0/LICENSE')}`),
  },
  {
    name: '缺少许可证全文',
    expect: '缺少必需文件',
    run: (repo) => repo.remove('cc0/LICENSE'),
  },
  {
    name: '许可目录 README 标题不规范',
    expect: '标题必须为',
    run: (repo) => repo.replace('cc0/README.md', '# CC0 1.0 Universal 故事列表', '# CC0 故事列表'),
  },
  {
    name: 'README 未链接 AI 辅助贡献政策',
    expect: '必须链接到 USE_OF_AI.md',
    run: (repo) => repo.replace('README.md', '[AI 辅助贡献政策](USE_OF_AI.md)', 'AI 辅助贡献政策'),
  },
  {
    name: 'CONTRIBUTING 未链接 AI 辅助贡献政策',
    expect: '必须链接到 USE_OF_AI.md',
    run: (repo) => repo.replaceAll('CONTRIBUTING.md', '[USE_OF_AI.md](USE_OF_AI.md)', '`USE_OF_AI.md`'),
  },
  {
    name: 'PR 模板缺少 AI 辅助检查项',
    expect: '检查清单必须指向 ../USE_OF_AI.md',
    run: (repo) => repo.replace('.github/PULL_REQUEST_TEMPLATE.md', '[USE_OF_AI.md](../USE_OF_AI.md)', 'USE_OF_AI.md'),
  },
  {
    name: '贡献邮箱不是 mailto: 链接',
    expect: '缺少 mailto: 形式的贡献邮箱链接',
    run: (repo) => repo.replace('CONTRIBUTING.md', '[pixeltenth9@gmail.com](mailto:pixeltenth9@gmail.com)', '[pixeltenth9@gmail.com](pixeltenth9@gmail.com)'),
  },
  {
    name: '贡献邮箱与公钥用户 ID 不一致',
    expect: '与公钥用户 ID 中的',
    run: (repo) => repo.replace('CONTRIBUTING.md', 'mailto:pixeltenth9@gmail.com', 'mailto:someone.else@gmail.com'),
  },
  {
    name: 'CONTRIBUTING 未写明 Codeberg 镜像',
    expect: '必须写明设定仓库的 Codeberg 镜像地址',
    run: (repo) => repo.replaceAll('CONTRIBUTING.md', MIRROR_URL, 'https://example.invalid/mirror'),
  },
  {
    name: 'README 未写明本仓库的 Codeberg 地址',
    expect: '必须写明本仓库的 Codeberg 地址',
    run: (repo) =>
      repo.replaceAll('README.md', 'https://codeberg.org/MarchBeta2087/qunxing-stories', 'https://example.invalid/stories'),
  },
  {
    name: '文档未记录主密钥指纹',
    expect: `必须记录主密钥指纹 ${FINGERPRINT}`,
    run: (repo) => repo.replace('CONTRIBUTING.md', FINGERPRINT, 'F'.repeat(FINGERPRINT.length)),
  },
  {
    name: '公钥文件名与密钥指纹不吻合',
    expect: '与实际主密钥指纹',
    run: (repo) => repo.rename(KEY_FILE, 'MarchBeta2087_0x0000000000000000_public.asc'),
  },
  {
    name: '公钥文件被截断（CRC 不吻合）',
    expect: 'CRC24 校验值与载荷不吻合',
    run: (repo) => {
      const lines = repo.read(KEY_FILE).split('\n');
      const index = lines.findIndex((line) => line.startsWith('='));
      if (index === -1) {
        throw new Error('植入失败：公钥文件里没有 CRC 行');
      }
      lines[index] = lines[index] === '=AAAA' ? '=AAB' + 'B' : '=AAAA';
      repo.write(KEY_FILE, lines.join('\n'));
    },
  },
  {
    name: 'AGPL 全文被改动',
    expect: '不是 AGPL-3.0-or-later 的官方许可证全文',
    run: (repo) => repo.write('scripts/LICENSE', `前言注释\n${repo.read('scripts/LICENSE')}`),
  },
  {
    name: '脚本缺少 SPDX 许可证文件头',
    expect: '缺少 “// SPDX-License-Identifier: AGPL-3.0-or-later” 文件头',
    run: (repo) => repo.replace('scripts/check.mjs', '// SPDX-License-Identifier: AGPL-3.0-or-later\n', ''),
  },
  {
    name: 'README 未说明工具的 AGPL 范围',
    expect: '必须说明 scripts/ 采用 AGPL-3.0-or-later',
    run: (repo) => repo.replace('README.md', '[AGPL-3.0-or-later](scripts/LICENSE)', '另一份许可证'),
  },
  {
    name: '故事模板缺少规定的设定来源写法',
    expect: '必须给出“设定来源”的规定写法',
    run: (repo) => repo.replace('templates/story.md', SOURCE_LINE, GITHUB_ONLY),
  },
];

function main() {
  const temporary = mkdtempSync(path.join(os.tmpdir(), 'qunxing-stories-selftest-'));
  const dir = path.join(temporary, 'repo');
  let failures = 0;

  try {
    copyRepo(dir);
    const baseline = checkRepository(dir);
    if (baseline.errors.length !== 0) {
      console.error(`基线不干净：临时副本本应 0 错误，实际 ${baseline.errors.length} 个：`);
      for (const error of baseline.errors) {
        console.error(`- ${error}`);
      }
      return 1;
    }
    console.log(`基线：临时副本 ${baseline.stories.length} 篇故事，0 个错误。`);

    for (const [index, testCase] of CASES.entries()) {
      rmSync(dir, { recursive: true, force: true });
      copyRepo(dir);
      const repo = makeRepo(dir);

      let outcome;
      try {
        testCase.run(repo);
        const { errors } = checkRepository(dir);
        if (!errors.some((error) => error.includes(testCase.expect))) {
          outcome = `未捕获：期望出现 ${JSON.stringify(testCase.expect)}，实际 ${errors.length} 个错误${
            errors.length === 0 ? '' : `（首条：${errors[0]}）`
          }`;
        }
      } catch (error) {
        outcome = `植入失败：${error.message}`;
      }

      if (outcome) {
        failures += 1;
        console.log(`✗ ${index + 1}/${CASES.length} ${testCase.name}\n    ${outcome}`);
      } else {
        console.log(`✓ ${index + 1}/${CASES.length} ${testCase.name}`);
      }
    }

    rmSync(dir, { recursive: true, force: true });
    copyRepo(dir);
    const restored = checkRepository(dir);
    if (restored.errors.length !== 0) {
      failures += 1;
      console.log(`✗ 复原后复查：应 0 错误，实际 ${restored.errors.length} 个`);
      for (const error of restored.errors.slice(0, 5)) {
        console.log(`    - ${error}`);
      }
    } else {
      console.log(`✓ 复原后复查：0 错误。`);
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }

  if (failures > 0) {
    console.error(`\n反向自测失败：${failures} / ${CASES.length} 个用例未被捕获。`);
    return 1;
  }
  console.log(`\n反向自测通过：${CASES.length} 个植入用例全部被校验捕获。`);
  return 0;
}

process.exitCode = main();
