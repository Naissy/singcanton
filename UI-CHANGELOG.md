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


### 2. 歌曲库：加深强调色，达到 WCAG AA 对比度
**commit**：`Library: raise contrast of accent text to WCAG AA`  
**文件**：`web/songs/index.html`（`<head>` 内嵌样式，4 处颜色值）

**改了什么**
- `#078f7c` → `#086a5d`：hero 的 eyebrow「粤唱粤识 · SINGCANTON」和标题里的强调句「更地道的粤语。」
- `#079a84` → `#086a5d`：三张示范卡的序号「01 / 读准」等
- `#738c7b` → `#53695a`：页尾「鸣谢」标题旁的英文小标

**为什么改**：axe 无障碍扫描对歌曲库报了 5 个 serious 级别的 color-contrast 问题，全部来自这几种颜色。在页面底色 `#f6f3ea` 上，原色对比度为 3.2 ~ 3.6，WCAG AA 要求正文 4.5。新色保持同一色相，对比度分别为 5.9（绿）和 5.4（灰绿）。歌曲页没有此问题，未动。

**验证**：浏览器中读取计算样式确认 4 处均已生效；对比度按 WCAG 公式计算。

**回退**：只是 4 个色值，可单独 revert。若品牌色另有规范，换成任何在 `#f6f3ea` 上对比度 ≥ 4.5 的绿色即可。

### 3. 歌曲库：手机上标题不再把「粤语」拆成两行
**commit**：`Library: keep the hero headline from breaking inside a word on phones`  
**文件**：`web/songs/index.html`（内嵌样式，`.library-intro h1 em` 加 `white-space:nowrap`）

**改了什么**：标题「用音乐，遇见更地道的粤语。」中 `<em>` 包着的「更地道的粤语。」设为不可换行。

**为什么改**：390px 宽的手机上原来断成「用音乐，遇见更地道的粤 / 语。」。加上 nowrap 后，放不下时整句强调语一起换到第二行，变成「用音乐，遇见 / 更地道的粤语。」，在语义处断句。桌面端一行放得下，不受影响。曾试过 `text-wrap:balance`，结果断成「遇 / 见」，更差，已弃用。

**验证**：在 360 / 375 / 390 / 414 / 1280 五个宽度下检查，`<em>` 始终只占一行，没有在词中断开。

**回退**：一条 CSS 声明，可单独移除。

### 4. 歌曲页（桌面）：左侧专辑栏不再滑进顶栏底下
**commit**：`Song page: keep the sticky album column clear of the sticky header`  
**文件**：`web/song/learning-refined.css`（`@media (min-width:901px)` 内 `.learning-page .hero` 的 `top`）

**改了什么**：`position:sticky; top:22px` → `top:88px`，并加注释说明 88 的来历（顶栏 `.nav` 高 70px + 1px 底边 + 17px 留白）。

**为什么改**：顶栏 `.top` 在桌面端是 `position:sticky; top:0`（`site-glass.css` 第 104 行，只在 ≤660px 才改回 static），高 71px。专辑栏同样 sticky 但 `top:22px`，向下滚动时封面上方约 49px 会滑到顶栏底下被遮住。

**验证**：1280×800 滚动 700px 后，专辑栏 top = 88px，顶栏 bottom = 71px，互不重叠。

**回退**：一个数值。若日后顶栏高度变化需同步调整；更稳妥的做法是把顶栏高度抽成 CSS 变量，这里用 `calc(var(--top-height) + 17px)`，本次没有引入新变量以保持改动最小。

### 5. 歌曲页（手机）：歌词每行从 3～4 个字增加到 7 个字
**commit**：`Song page: give lyric rows the full width on phones`  
**文件**：`web/song/learning-refined.css`（`@media (max-width:900px)` 内，替换原来 `.full-actions` / `.daily-button` 两行，新增 6 行）

**改了什么**
- `.full-row` 在手机上改为两列 grid：左列固定 44px，右列占剩余宽度。
- 左列上下叠放两个按钮：▶（整句播放）在上，🗣（日常用语）在下；右列是歌词格子，跨两行。
- 「日常用语」按钮在手机上改为 44×44 的纯图标按钮（`font-size:0` 隐藏文字，`::before` 的 🗣 放大到 18px）。文字仍在 DOM 中，读屏软件照常读出「日常用语」，`aria-expanded` / `aria-controls` 行为不变。
- `.full-item` 左右内边距 7px → 2px，多挤出一个格子的宽度。
- 桌面端（>900px）布局完全不受影响。

**为什么改**：原来手机上一行歌词是 flex：▶ 按钮 + 歌词 + 「日常用语」按钮三者并排，375px 宽的屏幕留给歌词的只有约 190px，每行只放得下 3～4 个字，一句 14 字的歌词要折成 4～5 行，几乎占满一屏（见审阅截图）。歌词是这个页面的主体，应该拿到最大宽度。

**验证**
- 375px 下《海闊天空》前 6 句：每行 7 个字（改前 3～4 个），`.full-row` 计算样式为 grid，两个按钮均为 44×44。
- 360 / 414px 同样检查，无横向溢出。
- 旧版结构的《喜欢你》（`hei-fun-nei`，自带内嵌 CSS）同样生效，因为它也引用 `learning-refined.css`，且本规则的优先级高于其内嵌规则。
- 5 个 Node 测试全部通过。

**取舍（请 Naissy 决定）**：手机上「日常用语」按钮失去文字标签，只剩 🗣 图标。若觉得不够直观，删掉 `.daily-button` 规则里的 `font-size:0` 和 `::before` 那一行即可恢复文字，但左列会变宽、每行字数减少。另一个备选是在首次访问提示语里加一句「🗣 看日常说法」。

**回退**：整个 commit 可独立 revert。

---

## 审阅后认为"不是问题"的项（无需改动）

- **`data-album` 与歌曲 slug 不一致**（`coeng-zi` → `faa-cin-syu`，`gaa-ming` → `duk-gaa-cyun`）：核实后属刻意设计。`data-album` 是「专辑配色」的键而非歌曲 id，同一专辑的歌共用 `site-glass.css` 里的一组 `--album-light-*` 变量，而且 `coeng-zi` / `gaa-ming` 本身没有独立的配色规则。保持原样。
- **微软版语音缺 33 首**：`song/learning-page-parity.test.cjs` 会逐首检查 `tts-samples/edge/<song.id || slug>/lines/*.mp3` 是否存在且全部通过，缺失的只是目录名与 slug 不同，并非缺音频。保持原样。

## 未改动但建议讨论的项

（待补充）
