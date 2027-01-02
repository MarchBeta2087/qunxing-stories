# 校验工具

本目录下的脚本是维护本仓库用的工具，不是故事内容，也不属于任何一篇故事的许可证范围。

## 许可证

本目录中的代码、注释与文档（`check.mjs`、`self-test.mjs`、`README.md` 以及本目录的 `LICENSE`）以 **GNU Affero 通用公共许可证第三版或后续版本（AGPL-3.0-or-later）** 发布，全文见 [LICENSE](LICENSE)。每个脚本文件顶部带有 SPDX 文件头，声明许可证标识与版权归属。

需要说明的是：

- AGPL-3.0-or-later 只覆盖本目录中的工具，不改变任何一篇故事按其所在目录适用的许可证（CC BY 4.0、CC BY-SA 4.0 或 CC0 1.0 Universal）；
- 反过来，把故事放进本仓库的作者也不会因为仓库里带着这些脚本而受到 AGPL 的额外约束；
- 为避免许可证边界混淆，请不要把本目录中的代码、注释或文档大段复制进故事正文；引用文件名、简述用法不受影响。

## 用法

两个脚本都只依赖 Node.js 内置模块，需要 Node.js 22 或更高版本，可在仓库根目录或本目录下运行：

```sh
node scripts/check.mjs      # 校验目录结构、文末信息块、故事索引与贡献文档
node scripts/self-test.mjs  # 反向自测：向临时副本植入问题，确认校验确实会报错
```

`check.mjs` 检查什么、以及为什么需要反向自测，见根目录的 [CONTRIBUTING.md](../CONTRIBUTING.md)。
