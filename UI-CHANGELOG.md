# UI 修改记录（lazdddd 分支）

> 分支：`lazdddd/wip-2026-10-17`（基于 `main` 3372e44a）  
> 目的：修复 2026-10-17 前端审阅中发现的 UI / UX 问题。每一项修改独立成一个 commit，方便逐项审阅、挑选或回退。  
> 约定：**不直接改动 `main`**，全部通过 Pull Request 提交，由 Naissy 决定是否合并。
> 说明：仓库根目录在 `.gitignore` 中采用白名单，本文件需在 `.gitignore` 加一行 `!/UI-CHANGELOG.md` 才能入库；若不希望根目录多一个文件，可在合并时移走或删除。

本文件给 Naissy 及其 AI 助手阅读，说明每处改动「改了哪里、为什么改、怎么验证」。编号与 commit 一一对应。

---

## 修改记录

（按提交顺序追加）

---

## 审阅后认为"不是问题"的项（无需改动）

- **`data-album` 与歌曲 slug 不一致**（`coeng-zi` → `faa-cin-syu`，`gaa-ming` → `duk-gaa-cyun`）：核实后属刻意设计。`data-album` 是「专辑配色」的键而非歌曲 id，同一专辑的歌共用 `site-glass.css` 里的一组 `--album-light-*` 变量，而且 `coeng-zi` / `gaa-ming` 本身没有独立的配色规则。保持原样。
- **微软版语音缺 33 首**：`song/learning-page-parity.test.cjs` 会逐首检查 `tts-samples/edge/<song.id || slug>/lines/*.mp3` 是否存在且全部通过，缺失的只是目录名与 slug 不同，并非缺音频。保持原样。

## 未改动但建议讨论的项

（待补充）
