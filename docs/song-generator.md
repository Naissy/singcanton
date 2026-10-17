# 歌曲页生成器

基线：`9df990a3dcf0f831f136a994f2461678ca2c7d66`。迁移数据在 `data/songs/*.json`，歌曲页模板在 `tools/templates/`，歌曲库合集在 `data/collections.json`。原工作区的未提交文件保存在独立备份中，生成器不读取或写入原工作区的 `web/songs/songs.json` 草稿。

## 命令

```bash
node tools/build.mjs --check
node tools/build.mjs --out /tmp/singcanton-preview
node tools/build.mjs --only song-slug
node --test tools/extract.test.cjs tools/build.test.cjs
```

`--check` 只读，比对当前全部歌曲页和歌曲库，任何差异返回非零状态。`--out` 将生成结果写到指定目录。默认写入 `web/`。`--only` 只生成指定歌曲页，但始终重建歌曲库；`--data DIR` 可读取另一目录的歌曲 JSON，供隔离的新歌验收使用。

## 新歌

新歌按 `tools/song.schema.json` 建立一份 JSON。`song` 存歌词、逐字粤拼和可选时间戳；`dictionary` 存字词卡；`library` 存歌曲库卡片；`audio` 存音频状态和路径；`sources` 存来源。新歌的 `render.variant` 设为 `standard`，并提供 `libraryIndex`、`staticLinkHtml`、`cssVersion`、`albumUrl`、`coverAlt` 和 `noticeHtml`，可选 `tagHtml`、`introHtml`。封面资源放在 `web/songs/covers/<slug>.webp`。在数据目录添加 JSON 后用 `--out` 生成并人工检查页面，再用默认构建写入网站文件。

旧页的 `render.shell` 与少数 `*JsonRaw` 是迁移过渡字段，保留了原 HTML 和原 JSON 序列化，使 119 个现有输出逐字节一致。《喜欢你》使用同一份 JSON 格式和同一生成命令，不再被生成流程跳过。后续统一模板、CSS、文案需要单独迁移和审核；本轮未改 UI 或文案。

## 验收范围

自动测试覆盖全部页面提取、逐字节比对、`--check` 只读，以及使用临时 JSON 生成新歌曲页与歌曲库。与 A 任务用吳雨霏《告白》完成了真实数据联调：119 首歌曲、120 个生成输出；31 行歌词、374 个逐字单元和 31 个时间戳；按播放器路径核对的 260 个独立微软音频及 187 个本地粤拼音节均存在且非空。Chrome 的本地 `file://` URL 策略阻止了浏览器交互验收，不能据此宣称视觉和点击行为已通过。
