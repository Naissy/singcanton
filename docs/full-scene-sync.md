# 完整场景同步与占位图记录

日期：2026-11-12。状态：完整导入、分类卡片及新版界面已完成本地验证；用户已授权独立发布分支提交和网站部署。内容仍以待人工校对状态展示。本批的 Vercel Preview 与生产部署结果以实际发布记录为准，不应将此前旧版本的验收结果视为本批通过。

## 数据来源与许可

- 来源：[cantonese-learner-v2 conversations.json](https://github.com/lyhjeremy/cantonese-learner-v2/blob/9d0dcbc071236ee79a7ccab736c3067b3c72c2c0/frontend/data/conversations.json)。
- 固定仓库版本：`9d0dcbc071236ee79a7ccab736c3067b3c72c2c0`。
- 审计时该数据文件的最后修改提交：`b05d087deff97dd0c49a14d857160b624544e19c`。
- Git blob SHA-1：`8cb6d92593e6f73757265ebaadfb116befaf432c`；原始文件 924825 字节。
- 原始文件 SHA-256：`c62e71c0c6f3e895d590c07521028cbbc25af9eee914e090dcf34efc4ac4b529`。
- [固定版本许可证](https://github.com/lyhjeremy/cantonese-learner-v2/blob/9d0dcbc071236ee79a7ccab736c3067b3c72c2c0/LICENSE)：MIT，Copyright (c) 2026 Jeremy Lee。再分发保留版权声明与完整许可；本地副本位于 `web/learn/licenses/cantonese-learner-v2.txt`。
- 本次仅导入对话文本和标注，不下载、复制或分发上游音频。

## 完成内容与修改原因

1. `scripts/learning/fixtures/conversations.json`、`import-manifest.json`、`build.mjs`：将原有十场景选择扩为完整快照，并锁定来源、文件散列与预期数量，避免静默漏导。
2. `scripts/learning/import-conversations.mjs`、`web/learn/data/content.json`、`sources.json`：导入 8 个分类、96 个场景、982 句；保留上游文本、顺序、角色、原始标注和逐条来源。
3. `web/learn/core.mjs`、`types.d.ts`、`scripts/learning/review-queue.mjs`：显式记录需人工确认的读音，校验标记与原始字符、位置、读音一致，纳入人工审校队列。草稿展示不等于审校通过。
4. `web/learn/app.mjs`、`presentation.mjs`、`learning.css`、`chat.css`：入口页使用八类总览卡片直接筛选场景，移除顶部总数、目录工具栏和入口页校对提示；左侧场景栏保留分类和简繁搜索。场景配图和头像使用占位符，原图资产仅在本地保留，不纳入本次发布。粤拼与释义默认显示，全场景收藏、短语收藏、完整聊天与可选跟读保持；对话详情与来源页保留审校信息。
5. `tests/learning.test.mjs`：验证完整数量、上游原文、散列、检索、人工审校约束、兼容存储、录音与文本比较。
6. `scripts/learning/redesign-preview-test.py`：更新为完整 96 场景、982 句、占位图、分类检索、读音提示的浏览器验收脚本；继续强制匹配的 SingCanton Preview 来源，阻止生产域与外部跳转。
7. `web/site-header.js`：在最新生产版本的共享导航中追加粤语课堂入口，保留歌曲搜索、歌手档案和歌曲页返回行为。

分类为饮饮食食、出行交通、购物、社交聊天、上班日常、金融投资、家居生活、健康天气，各 12 个场景。既有场景和台词 ID 不变，无需迁移收藏与继续学习位置。原有 102 句的文字、释义、角色、顺序与逐字读音完全保留；155 个词汇、64 个粤拼音节和音频资产记录保持不变。

## 人工校对事项

13 处上游入声尾搭配第二声的标注需要人工判断是否属于变调、语境读音或误标。本轮保留原文，不自动替换。页面加星号与待确认提示；严格发布检查仍拒绝未经审校的内容。需要检查：

| 台词 ID | 字 | 上游读音 |
| --- | --- | --- |
| mid-autumn-visit-10 | 月 | jyut2 |
| wedding-banquet-invite-5 | 帖 | tip2 |
| portfolio-review-8 | 率 | leot2 |
| due-diligence-visit-5 | 額 | ngaak2 |
| earnings-call-debrief-2 | 率 | leot2 |
| mortgage-enquiry-5 | 率 | leot2 |
| mortgage-enquiry-6 | 率 | leot2 |
| auditor-meeting-5 | 率 | leot2 |
| currency-remittance-2 | 率 | leot2 |
| currency-remittance-3 | 率 | leot2 |
| currency-remittance-4 | 率 | leot2 |
| currency-remittance-9 | 額 | ngaak2 |
| pest-control-1 | 甴 | zaat2 |

所有导入内容仍为待人工审校状态；上述清单只是自动发现的特殊项，不代表其他多音字或语义已经确认。

## 验证结果与未验证部分

- `node --test tests/learning.test.mjs`：34/34 通过。
- `node scripts/learning/build.mjs --check`：96 lessons / 982 lines / 155 words / 64 syllables，草稿有效。
- `node --check web/learn/app.mjs`：通过。
- 浏览器脚本 Python 语法检查：通过。
- 与导入前快照逐项比较：原有 102 句、词汇、粤拼音节和音频记录均通过兼容检查。
- 浏览器脚本尚未在本批对应的已核实 Preview 运行；375/768/1440 宽度、真实设备麦克风、浏览器 ASR 和设备粤语语音仍需该版本验收。单元测试使用模拟环境，不能替代这些实机检查。

## 插画方向样稿

本轮用户选择的茶餐厅参考原图与两张配套生成图保存在 `output/hong-kong-clear-blocks-v1/`。包含 PNG、WebP、完整提示词与来源、画风规范和 ZIP。使用统一五官画法、简洁色块及少量纸感纹理；不同场景各有主色。样稿尚未接入网站，96 个场景继续使用占位图。
