# 群星中学故事集

本仓库是架空世界“群星中学”的故事集，收录以 [MarchBeta2087/qunxing-middle](https://github.com/MarchBeta2087/qunxing-middle) 的设定为背景创作的故事。

故事所采用的设定来自该仓库；设定正文及其授权说明以该仓库为准。本仓库仅收录故事，不维护设定原文。

## 故事目录

| 许可协议 | 作者 | 故事 | 发布日期 |
| --- | --- | --- | --- |
| [CC BY-SA 4.0](cc-by-sa-4-0/README.md) | MarchBeta2087 | [《Haskell 社与瑞典语社的周六战争》](<cc-by-sa-4-0/MarchBeta2087/Haskell 社与瑞典语社的周六战争.md>) | 2026-12-31 |

完整列表见各许可目录中的 `README.md`。

## 目录规范

每篇故事按以下路径存放：

`{许可协议}/{作者}/{故事标题}.md`

- `{许可协议}`：只能使用 `cc-by-4-0`（CC BY 4.0）、`cc-by-sa-4-0`（CC BY-SA 4.0）或 `cc0`（CC0 1.0 Universal）。
- `{作者}`：作者署名，须与故事末尾的“作者”字段一致。
- `{故事标题}`：须与故事的一级标题一致。

每篇故事末尾须按以下顺序保留信息块：

```markdown
---

- 作者：{作者署名}
- 许可协议：{许可证名称}
- 发布日期：{YYYY-MM-DD}
- 设定来源：[群星中学设定](https://github.com/MarchBeta2087/qunxing-middle)
```

其中“许可协议”须与故事所在目录对应，“发布日期”使用 `YYYY-MM-DD` 格式。新增故事时请同步更新本页的“故事目录”和对应许可目录的 `README.md`。

## 许可协议

本仓库不统一采用单一许可证。每篇故事适用其所在目录的许可证，完整法律文本以该目录的 `LICENSE` 为准：

| 目录 | 许可证 | 故事列表 | 许可证全文 |
| --- | --- | --- | --- |
| `cc-by-4-0` | CC BY 4.0 | [故事列表](cc-by-4-0/README.md) | [LICENSE](cc-by-4-0/LICENSE) |
| `cc-by-sa-4-0` | CC BY-SA 4.0 | [故事列表](cc-by-sa-4-0/README.md) | [LICENSE](cc-by-sa-4-0/LICENSE) |
| `cc0` | CC0 1.0 Universal | [故事列表](cc0/README.md) | [LICENSE](cc0/LICENSE) |

各故事的版权与使用条件由作者在文末声明的许可证确定；使用、转载或改编故事时，请遵守相应许可证。故事的许可证不改变上游设定仓库的授权安排，上游设定的授权以其仓库说明为准。

仓库说明、模板与校验脚本仅用于维护仓库，不属于故事内容。

## 参与贡献

欢迎新增故事或修正现有内容。请先阅读 [贡献指南](CONTRIBUTING.md)，并复制 [故事模板](templates/story.md)。提交前运行：

```sh
node scripts/check.mjs
```

该脚本无第三方依赖，需要 Node.js 22 或更高版本；CI 也会在推送和 Pull Request 时运行同一检查。
