# Brand, SEO and site navigation

## Title rules

- 首页及歌曲库：`粤唱粤识 SingCanton`。
- 歌曲：`粤唱粤识 SingCanton · 歌名 - 歌手`，保留每页的内容差异。
- 其他公开栏目：`粤唱粤识 SingCanton · 栏目名`。
- 页面 `<title>`、Open Graph、Twitter 分享标题及 `application-name` 使用相同规则。
- 首页和歌曲库添加 `WebSite` JSON-LD，首选名称为 `粤唱粤识 SingCanton`，别名为 `粤唱粤识` 与 `SingCanton`。
- 摘要不写死歌曲数量。歌曲缺少可用音频时，不承诺音频播放。

## Implementation

`web/seo-meta.mjs` 提供共享规则。`web/seo-build.mjs` 只处理正式页面的 head 元信息，保留正文、歌词数据和播放逻辑。已有隐式 head 的完整歌曲目录会补全 head/body 标签。

`web/vercel.json` 增加 `buildCommand: node seo-build.mjs` 和 `outputDirectory: .`，部署根目录仍是 `web/`。该步骤遍历部署中实际存在的歌曲页，生成 `sitemap.xml` 和 `robots.txt`。无须依赖手工更新歌曲列表或固定数量，也不会使用截断的 GitHub 文件清单生成站点地图。

网站维护分支的 `tools/build.mjs` 在输出 HTML 前使用同一规则，覆盖标准模板及旧版 shell。模板中的基础标题同时改为新品牌。生成器修改保存在针对最新正式分支的候选补丁中；当前工作区不包含该维护分支的完整生成器，不能把不同分支的源码混合后直接发布。

保留现有根页面跳转、`/songs/` 首页 canonical 及歌曲 `/song/<slug>/index.html` 地址。不会迁移 URL 或影响已有歌曲链接。个人单词卡、账户页标记为 `noindex,follow`，不加入公开站点地图；现有 robots 规则保留。

## About, contact and navigation

新增 `/about/` 和 `/contact/`，采用“从喜欢的歌开始，慢慢听懂粤语”的文案。联系邮箱由用户确认：`hyperborea711@gmail.com`。GitHub 入口沿用 `https://github.com/Naissy` 个人主页；项目仓库仍为私有，因此不宣称已开源或提供源码下载。

共享页头加入关于、联系我和带文字说明的 GitHub 图标，保留原搜索输入节点与事件、歌曲返回链接和正式版主题切换。手机分行显示导航、搜索和字体控件。完整歌曲目录同时接入共享页头，生成器输出保持同步。

已用临时 DOM 环境执行最新正式分支候选页头：10 类页面均正确挂载，搜索原节点及事件保留、主题切换与存储正常、重复加载无重复页头，联系邮箱正确。这不替代 Preview 中的视觉验收。

当前本地旧分支的 `script-switcher.js` 额外接入共享页头，`account/bootstrap.js` 兼容新的导航容器并保留学习入口；正式分支已有页头加载器且没有此账户原型，因此不把这些旧分支适配带入正式补丁。

## Checks

```bash
node --test tests/seo.test.mjs
node web/seo-build.mjs
node web/seo-build.mjs --check
```

本次检查：

- 6 项 SEO 测试通过，涵盖唯一标题、网站名称 JSON-LD、字符转义、canonical、去重和新歌曲自动纳入站点地图。
- 本地 321 个页面完成处理，第二次运行无差异。原有 319 页正文保持一致；新增关于与联系页面。
- 最新正式分支的代表页面完成同样检查；生成器用标准页、旧 shell、歌曲库及完整目录的最小数据验证了构建、`--check` 和 `--only`。
- 未下载并重建正式库全部 5,000 首歌曲；部署构建会对完整源文件执行同一处理。
- Vercel 团队连接已恢复，完整部署源码的 5,010 个页面完成 SEO 处理。首次 Preview 因默认输出目录为 public 而停止；已明确配置当前目录为输出位置。浏览器验收以匹配最终版本且 Ready 的 Preview 为准。

## Release notes

候选补丁基于 `Naissy/singcanton` 的 `edc5c1f479772c510656077ac793c64b8b427512`，位于 `output/seo-brand-20261124/seo-brand.patch`。它包含 SEO、关于/联系页面、共享页头和完整目录的页头接入，不包含本工作区之前的统计试验、播放器或其他界面改动。

`output/seo-brand-20261124/candidate/` 是相关文件的审查副本，不是完整网站，不可直接部署。补丁不包含从代表页面生成的缩小版站点地图；正式站点地图必须由完整部署源码生成。

将补丁应用到最新网站维护分支后，准备非生产分支的 Preview，核对项目、环境、Ready 状态和候选版本，再检查标签标题与静态 HTML 元信息。正式发布后只做部署元数据与 HTTP 校验，不用 AI 浏览器访问 Production。

Google 需要重新抓取页面后才可能更新搜索展示，且可能自行改写标题或站点名。发布后可在 Search Console 提交 `https://singcanton.com/sitemap.xml` 并请求重新抓取首页；代码修改不会让已有搜索结果立即刷新。

参考：https://developers.google.com/search/docs/appearance/site-names
