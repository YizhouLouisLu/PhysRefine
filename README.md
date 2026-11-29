# PhysRefine

[简体中文](README.zh-CN.md)

PhysRefine is a LaTeX workbench for reviewing and revising theoretical physics manuscripts, with presets for general relativity, cosmology, and AdS/CFT. It helps authors examine whether the prose makes the assumptions, equations, and conclusions clear, then review proposed edits before merging them into the manuscript.

## Manuscript workflow

1. **Import a manuscript.** Paste LaTeX, open a `.tex` file, or import a multi-file `.zip` archive such as an Overleaf export. PhysRefine expands supported `\input` and `\include` references and indexes `.bib` entries.
2. **Review and revise.** Optionally extract whole-paper context, then run the Referee on a section or the full manuscript. The Referee flags logical gaps, notation inconsistencies, and unclear prose. The Rewriter proposes paragraph-level changes using your style rules and the selected journal preset, such as PRD, JHEP, or CQG.
3. **Inspect and export.** Review the LaTeX diff and preservation checks for equations, labels, and macros. Merge the edits you accept, then export a clean `.tex` file or a `latexdiff`-style redline.

The workbench also includes LaTeX and bibliography checks, BibTeX lookup through INSPIRE-HEP, and a workspace for drafting point-by-point responses to referees. Review model suggestions and check the resulting physics and LaTeX before using them in a submission.

## Run locally

Use Node.js 22.12 or later and npm. The installation command uses Bun through npm to install the versions pinned in `bun.lock`.

```bash
git clone https://github.com/YizhouLouisLu/PhysRefine.git
cd PhysRefine
npm exec --yes --package=bun -- bun install --frozen-lockfile
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The `PORT` environment variable changes the port. The server listens on all interfaces by default. Run it on a trusted network and keep the port off the public internet.

## Configure an inference backend

Choose a backend in **Inference Backend** in the sidebar. The app opens with the Gemini API selected.

| Backend | Setup |
| --- | --- |
| Codex CLI, Claude Code, or Antigravity / Gemini CLI | Install and sign in to the CLI, then make it available on `PATH`. If needed, set its executable path in `.env` with `CODEX_CLI_BIN`, `CLAUDE_CLI_BIN`, or `ANTIGRAVITY_CLI_BIN`. |
| Gemini API | Set `GEMINI_API_KEY` in `.env`. |
| DeepSeek API | Set `DEEPSEEK_API_KEY`. You can also set `DEEPSEEK_BASE_URL` and `DEEPSEEK_MODEL`. |
| OpenAI-compatible API | Set `OPENAI_COMPATIBLE_API_KEY`, `OPENAI_COMPATIBLE_BASE_URL`, and `OPENAI_COMPATIBLE_MODEL` for your endpoint. |

Create `.env` in the repository root and add the variables for your backend. See [`.env.example`](.env.example) for the variable names. Restart the server after changing `.env`. For a CLI backend, start with its default model.

The browser saves workspaces in local storage. Running an AI feature sends the relevant manuscript text or referee comments to the selected inference backend. A locally installed CLI can still use an online model.
