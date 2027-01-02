# 贡献指南

感谢你愿意为“群星中学故事集”贡献故事或修订内容。

## 贡献渠道

本仓库接受三种贡献方式，处理标准一致，任选其一即可：

| 渠道 | 适合情形 | 说明 |
| --- | --- | --- |
| Pull Request（Codeberg） | 常规投稿与修订 | 迁移后的主仓库：<https://codeberg.org/MarchBeta2087/qunxing-stories>，见下文“新增故事”与“通过 Codeberg 贡献”。 |
| Pull Request（GitHub） | 熟悉 GitHub 的贡献者 | 并行入口：<https://github.com/MarchBeta2087/qunxing-stories>。CI 只在 GitHub 端运行，Codeberg 端投稿请本地先跑校验。 |
| 电子邮件补丁 | 不便使用托管平台时 | 见“通过邮箱贡献”，可直接发送 `git format-patch` 产物或修改后的文件。 |

本仓库已于 2027-01-02 通过 Codeberg 的仓库迁移功能导入 <https://codeberg.org/MarchBeta2087/qunxing-stories>，GitHub 端保留可用的并行入口。两端的 Issue 与 Pull Request 同等处理，同一个变更不必在两边各提一次。

## 开始之前

### 故事设定来源

本仓库收录以 [MarchBeta2087/qunxing-middle](https://github.com/MarchBeta2087/qunxing-middle) 的设定为背景创作的故事；该设定同时有 Codeberg 镜像 <https://codeberg.org/MarchBeta2087/qunxing-middle>，内容一致，任选一端阅读即可。开始创作前，请先阅读上游仓库的设定；故事与设定的对应关系由作者负责。若你为故事补充了设定或对设定作了不同处理，请在正文或附注中说明。

文末“设定来源”字段必须按“文末信息块”一节规定的形式书写，不要替换成其他地址或删除。本仓库只维护故事及其收录信息，不接收对设定正文的修改；相关建议请提交到上游仓库。

### 选择许可证

| 目录 | 元数据中的“许可协议” | 简要说明 |
| --- | --- | --- |
| `cc-by-4-0` | `CC BY 4.0` | 署名后即可复制、修改和再利用。 |
| `cc-by-sa-4-0` | `CC BY-SA 4.0` | 须署名，并以相同许可证分享改编作品。 |
| `cc0` | `CC0 1.0 Universal` | 在适用法律允许的范围内放弃版权及相关权利。 |

将故事放入某个许可目录并在文末填写对应许可证名称，即表示你确认自己有权按该许可证发布该故事。请只提交自己创作或已获得相应授权的内容。故事发布后，已发布版本继续按原许可证生效；如需更换许可证，请先与维护者沟通。各许可证的完整法律文本见对应目录中的 `LICENSE`。

贡献即同意上述许可安排：无论你通过 Pull Request 还是邮件提交，都意味着你确认自己有权按所放入目录的许可证发布该内容。

### 校验工具的许可证

`scripts/` 目录中的校验工具以 **AGPL-3.0-or-later** 发布，全文见 [scripts/LICENSE](scripts/LICENSE)，说明见 [scripts/README.md](scripts/README.md)。这一许可范围与故事互不干涉：

- 修改或新增校验脚本时，请保留文件顶部的 SPDX 文件头，并按 AGPL-3.0-or-later 贡献；
- 投稿故事不需要接受 AGPL：把故事放进许可目录只涉及该目录的许可证；
- 不要把 `scripts/` 中的代码、注释或文档大段复制进故事正文，否则被复制的部分仍受 AGPL-3.0-or-later 约束，可能与故事自身的 CC 许可证冲突；引用文件名或简述用法不受影响。

## 新增故事

1. Fork 本仓库并新建分支（不便使用平台时，见“通过邮箱贡献”）。
2. 确定许可证与作者署名。作者署名会成为 `{作者}` 目录名；同一署名使用同一目录。
3. 创建 `{许可协议}/{作者}/{故事标题}.md`。文件名（不含 `.md`）必须与故事一级标题完全一致，包括空格和大小写。
4. 复制 [故事模板](templates/story.md)，替换占位内容并删除模板顶部的注释。文末信息块须按“文末信息块”一节的格式填写。
5. 更新索引。在根目录 `README.md` 的“故事目录”表格中追加一行，例如：

   ```markdown
   | [CC BY-SA 4.0](cc-by-sa-4-0/README.md) | MarchBeta2087 | [《故事标题》](<cc-by-sa-4-0/MarchBeta2087/故事标题.md>) | 2026-12-31 |
   ```

   同时，在对应许可目录的 `README.md` 中追加一条列表项，例如：

   ```markdown
   - [《故事标题》](<MarchBeta2087/故事标题.md>) — MarchBeta2087，2026-12-31
   ```

   追加时保持与现有条目相同的字段顺序和标点。两处索引都必须更新，校验脚本会逐条核对。
6. 运行 `node scripts/check.mjs`，确认校验通过；建议再运行 `node scripts/self-test.mjs`，确认校验本身仍然有效。
7. 提交 Pull Request，并按模板填写变更说明和检查清单。

### 命名限制

为保证跨平台检出和 Markdown 链接可用，作者目录名与故事标题不得包含 `< > : " / \ | ? * [ ] # %`，也不得以空白开头或结尾，或以英文句点 `.` 结尾。可以使用中文全角标点。故事文件扩展名固定为小写 `.md`。

## 文末信息块

每篇故事以一个由 `---` 分隔出的信息块结尾。四个字段固定、按以下顺序排列，字段之间不要插入其他内容：

```markdown
---

- 作者：MarchBeta2087
- 许可协议：CC BY-SA 4.0
- 发布日期：2026-12-31
- 设定来源：[群星中学设定](https://github.com/MarchBeta2087/qunxing-middle)，[Codeberg 镜像](https://codeberg.org/MarchBeta2087/qunxing-middle)
```

- **作者**：必须与作者目录名一致。
- **许可协议**：必须是该目录对应的许可证名称，见“选择许可证”一节。
- **发布日期**：首次发布或定稿日期，格式为 `YYYY-MM-DD`，须为真实存在的日期。
- **设定来源**：固定为两个 Markdown 链接，用全角逗号“，”分隔：第一个指向上游设定仓库的 GitHub 地址 `https://github.com/MarchBeta2087/qunxing-middle`，第二个指向其 Codeberg 镜像 `https://codeberg.org/MarchBeta2087/qunxing-middle`，顺序不可颠倒。这样无论读者从哪一端进入本仓库，都能找到设定出处。

正文使用 UTF-8 编码、LF 换行，文件结尾保留一个换行，不要包含 BOM 或行尾空白。

## 内容要求

- 本仓库收录的是虚构故事。请勿提交真实姓名、联系方式、住址、身份证号等个人信息。
- 请勿提交未获授权的他人作品、长段引用或侵犯他人权利的内容。
- 请勿发布骚扰、歧视或违法内容。
- 修订他人故事时请保持改动克制，并在 Pull Request 或邮件说明中交代依据；不要擅自更改作者署名、许可证或设定来源。
- 涉及设定数据（班级人数、社团规模、日期换算等）的改动，请回到上游设定仓库的正文与表格复核，不要凭印象修改。

## 本地校验

仓库自带两个无第三方依赖的校验脚本，需要 Node.js 22 或更高版本：

```sh
node scripts/check.mjs
node scripts/self-test.mjs
```

`check.mjs` 会检查：

- 许可目录、作者目录与故事文件的层级和命名；
- 文件名与一级标题是否一致；
- 文末信息块是否完整，作者、许可证、日期和设定来源是否合法并相互对应；
- 根目录与许可目录的故事索引是否与故事文件同步；
- 每个许可目录是否包含 `README.md` 和对应的官方许可证全文，以及根目录是否明确列出设定来源；
- 贡献文档是否齐备：`CONTRIBUTING.md` 的邮箱与 Codeberg 入口、`USE_OF_AI.md` 及其在 README、`CONTRIBUTING.md`、PR 模板中的指向；
- 维护者 GPG 公钥文件是否存在，其实际指纹是否与文件名和 `CONTRIBUTING.md` 记录的指纹吻合；
- `scripts/` 的许可边界：`scripts/LICENSE` 是否仍是 AGPL-3.0-or-later 官方全文、每个脚本是否带 SPDX 文件头、README 与 `CONTRIBUTING.md` 是否说明了该许可范围。

`self-test.mjs` 会把仓库复制到系统临时目录，逐项植入上述问题并要求校验脚本全部捕获（反向测试），用来确认校验不会静默放行；它不会改动工作区的任何文件。

CI 会在推送到 `main` 以及 Pull Request 时运行这两个检查。请勿改动 `LICENSE` 与 `scripts/LICENSE` 中的官方许可证文本。若确需增加新的许可目录，请先与维护者讨论，并同步更新根目录说明、模板与校验脚本。

## 提交 Pull Request

请使用仓库的 Pull Request 模板，写明变更内容，并确认检查清单中的事项；如使用了 AI 辅助，请按 [USE_OF_AI.md](USE_OF_AI.md) 说明参与范围。维护者可能会要求补充依据或调整格式后再合并。

## 通过邮箱贡献

除了平台上的 Pull Request，你也可以用电子邮件提交修改：把补丁发到 [pixeltenth9@gmail.com](mailto:pixeltenth9@gmail.com)。

推荐用 `git format-patch` 生成补丁，连同一个简短说明一起发送：

```sh
git checkout -b fix/story-setting-numbers
# ...修改并提交...
git format-patch main --stdout > 2027-01-02-email.patch
```

维护者会用 `git am` 把它并入仓库，因此补丁的提交说明和作者信息会保留。不便使用 Git 时，直接附上修改后的文件，或写明“哪个文件、哪一节、原文改成了什么”也可以；请一并说明你选择的许可目录与作者署名，并确认上文“选择许可证”中的许可安排。

邮件里请尽量附上：改动涉及的目录与文件、修改依据（若与设定有关，请指出上游仓库中的对应位置）、以及是否运行过 `node scripts/check.mjs`。

这把是维护者的公钥，用途有两个：你可以用它加密发给维护者的补丁，涉及未发布稿件时不必走明文；维护者回信时用对应私钥签名，你可以按下面的指纹确认回信确实出自维护者本人。

- GPG 指纹：`6083E48526191A0AD8AD0F3C6BAFE14DB2693ABA`
- 公钥文件：[MarchBeta2087_0x6BAFE14DB2693ABA_public.asc](MarchBeta2087_0x6BAFE14DB2693ABA_public.asc)

公钥文件是原样发布的密钥数据，不属于故事内容，也不构成对本仓库任何部分的许可证变更。贡献者自己的密钥不必登记到仓库里，随邮件附上或在说明中写明指纹即可。

## 通过 Codeberg 贡献

本仓库在 Codeberg 上的地址是 <https://codeberg.org/MarchBeta2087/qunxing-stories>。流程与 GitHub 端相同：Fork、新建分支、改动、提交 Pull Request，并按模板填写变更说明与检查清单。故事内容、许可证和本指南对两个平台一并适用。

需要注意的是，Codeberg 端目前未启用 Actions，CI 只在 GitHub 端运行（见 `.github/workflows/check.yml`）。因此从 Codeberg（或邮件）提交时，请在本地先跑一遍：

```sh
node scripts/check.mjs
node scripts/self-test.mjs
```

Gitea/Codeberg 会沿用 `.github/PULL_REQUEST_TEMPLATE.md` 作为 PR 模板；若模板未被自动带入，手工复制一份即可。

## 关于 AI 辅助贡献

本仓库对是否使用 AI 辅助贡献的政策见 [USE_OF_AI.md](USE_OF_AI.md)。简而言之：允许用 AI 订正错误、检查一致性问题、补充内容、编写脚本，但不接受不经判断、直接从 AI 输出抄写大段内容投稿；AI 的参与也不替代作者对许可证的确认。
