# PhysRefine

[English](README.md)

PhysRefine 是一个面向理论物理论文的 LaTeX 审阅与修订工具，提供广义相对论、宇宙学和 AdS/CFT 预设。它帮助作者检查假设是否交代清楚、公式与论证是否衔接、结论的适用范围是否明确。作者可以逐条查看修改建议，再决定哪些改动并入原稿。

## 论文审阅流程

1. **导入稿件。** 可粘贴 LaTeX 源码、打开 `.tex` 文件，或导入 Overleaf 等平台导出的多文件 `.zip`。应用会展开支持的 `\input` 和 `\include` 引用，并索引 `.bib` 条目。
2. **审阅并生成修改建议。** 可先提取全文上下文，再用 Referee 审阅选定章节或全文，检查论证跳步、记号不一致和表述不清。Rewriter 根据写作规则和所选期刊预设（如 PRD、JHEP 或 CQG），生成逐段修改建议。
3. **核对并导出。** 查看 LaTeX 差异以及公式、标签和宏的保留情况。合并接受的修改，再导出干净的 `.tex` 或 `latexdiff` 风格的红线稿。

应用还提供 LaTeX 与参考文献检查、INSPIRE-HEP 文献检索和 BibTeX 导出，以及逐条起草审稿回复的工作区。投稿前请核查模型建议、物理推导和 LaTeX 源码。

## 本机启动

需要 Node.js 22.12 或更高版本及 npm。安装命令通过 npm 调用 Bun，按 `bun.lock` 安装锁定的依赖。

```bash
git clone https://github.com/YizhouLouisLu/PhysRefine.git
cd PhysRefine
npm exec --yes --package=bun -- bun install --frozen-lockfile
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。可通过 `PORT` 环境变量调整端口。服务默认监听所有网络接口，请在可信网络中运行，避免将端口暴露到公网。

## 配置模型后端

在左侧「模型 API / 本地订阅」选择后端。应用初始选择 Gemini API。

| 后端 | 配置方式 |
| --- | --- |
| Codex CLI、Claude Code 或 Antigravity / Gemini CLI | 安装并登录相应 CLI，确保终端能通过 `PATH` 找到命令。也可以在 `.env` 中用 `CODEX_CLI_BIN`、`CLAUDE_CLI_BIN` 或 `ANTIGRAVITY_CLI_BIN` 指定可执行文件路径。 |
| Gemini API | 在 `.env` 中设置 `GEMINI_API_KEY`。 |
| DeepSeek API | 设置 `DEEPSEEK_API_KEY`，也可设置 `DEEPSEEK_BASE_URL` 和 `DEEPSEEK_MODEL`。 |
| OpenAI 兼容 API | 根据服务商设置 `OPENAI_COMPATIBLE_API_KEY`、`OPENAI_COMPATIBLE_BASE_URL` 和 `OPENAI_COMPATIBLE_MODEL`。 |

在仓库根目录创建 `.env`，填入所选后端需要的变量。变量名可参考 [`.env.example`](.env.example)。修改 `.env` 后重启应用。使用 CLI 后端时，可以先沿用 CLI 的默认模型。

工作区保存在当前浏览器的本地存储中。使用 AI 功能时，相关稿件文本或审稿意见会发送给所选推理后端。本机安装的 CLI 也可能调用在线模型。
