# UI 修改记录（lazdddd 分支）

> 分支：`lazdddd/wip-2026-10-17`（基于 `main` 3372e44a）  
> 目的：修复 2026-10-17 前端审阅中发现的 UI / UX 问题。每一项修改独立成一个 commit，方便逐项审阅、挑选或回退。  
> 约定：**不直接改动 `main`**，全部通过 Pull Request 提交，由 Naissy 决定是否合并。
> 说明：仓库根目录在 `.gitignore` 中采用白名单，本文件需在 `.gitignore` 加一行 `!/UI-CHANGELOG.md` 才能入库；若不希望根目录多一个文件，可在合并时移走或删除。

本文件给 Naissy 及其 AI 助手阅读，说明每处改动「改了哪里、为什么改、怎么验证」。编号与 commit 一一对应。

---

## 修改记录

### 1. 歌曲库：统一歌手名写法、加入搜索别名、筛选计数同步
**commit**：`Library: unify artist names, add search aliases, keep count in sync`  
**文件**：`web/songs/index.html`（歌曲卡片的 data 属性、可见歌手名、页尾的筛选脚本）

**改了什么**
- `data-artist` 统一为繁体写法：`陈奕迅`→`陳奕迅`（10 张卡）、`陈慧娴`→`陳慧嫻`（2 张）、`邓紫棋`→`鄧紫棋`（1 张）。卡片上可见的歌手名同步改（3 处）。歌名、封面 alt、歌曲页内容一概未动。
- 109 张卡片新增 `data-alias="…"`，内容是歌手的简体写法和常用英文艺名（例如 `陈奕迅 Eason Chan`、`容祖儿 Joey Yung`）。没有简体差异也没有英文名的歌手（Beyond、Twins、Kiri T、Dear Jane、C AllStar 等 9 张）不加。
- 搜索脚本把 `data-alias` 一并纳入匹配文本。
- 筛选后更新计数：无筛选时仍显示「118 首可进入学习」，有筛选时显示「显示 N / 118 首」。

**为什么改**
- 原来歌名同时写了简繁两版，歌手名却只写一版，导致搜「陈奕迅」10 首、「陳奕迅」4 首、「eason」0 首，三个入口三个结果。
- 「歌手」下拉里因此出现「陈奕迅」「陳奕迅」两个选项，「陈慧娴」同理。
- 「118 首可进入学习」在筛选后从不变化，用户不知道筛出了多少首。

**验证**：本地启动静态站点后，在浏览器执行搜索，「陈奕迅 / 陳奕迅 / eason」均为 14 首，「joey yung」16 首，「g.e.m」1 首；歌手下拉 41 项、无重复；无结果时计数显示「显示 0 / 118 首」。

**回退**：整个 commit 可独立 revert；别名表集中在 `data-alias` 属性里，日后若有生成脚本，建议把别名表搬进歌曲数据源。


---

## 审阅后认为"不是问题"的项（无需改动）

- **`data-album` 与歌曲 slug 不一致**（`coeng-zi` → `faa-cin-syu`，`gaa-ming` → `duk-gaa-cyun`）：核实后属刻意设计。`data-album` 是「专辑配色」的键而非歌曲 id，同一专辑的歌共用 `site-glass.css` 里的一组 `--album-light-*` 变量，而且 `coeng-zi` / `gaa-ming` 本身没有独立的配色规则。保持原样。
- **微软版语音缺 33 首**：`song/learning-page-parity.test.cjs` 会逐首检查 `tts-samples/edge/<song.id || slug>/lines/*.mp3` 是否存在且全部通过，缺失的只是目录名与 slug 不同，并非缺音频。保持原样。

## 未改动但建议讨论的项

（待补充）
