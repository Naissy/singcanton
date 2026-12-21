# 粤唱粤识 · 推广与学习周报

首轮主推“想唱粤语歌，但不知道怎么发音”。三个平台使用相同落地页和素材，方便比较。不要把昵称或用户信息放进链接。

| 平台 | 主页或视频推广链接 |
| --- | --- |
| 小红书 | https://singcanton.com/songs/?utm_source=xiaohongshu&utm_medium=social&utm_campaign=first_song |
| Instagram | https://singcanton.com/songs/?utm_source=instagram&utm_medium=social&utm_campaign=first_song |
| TikTok | https://singcanton.com/songs/?utm_source=tiktok&utm_medium=social&utm_campaign=first_song |

自然搜索无需加参数。只按渠道统计，medium 与 campaign 用于统一链接命名。优先识别首次进入时的 utm_source，其次识别常见社媒和搜索引擎域名。没有来源记 direct，其他来源记 other。应用内浏览器可能隐藏来源，organic 是估计值。直接发 /songs/ 可避开根路径跳转丢参数。

## 看哪些数

按渠道用 start ÷ visit 衡量开始率，同时比较开始学习的访问量。每个标签页在已接入页面首次可见时记一次 visit。连续 30 分钟没有页面可见或受测行为、北京时间跨日，均重新计数。每次访问每项只计一次，刷新和切歌沿用首个来源。跨标签页和设备无法识别同一人。

| 事件 | 条件 |
| --- | --- |
| search | 曲库搜索停顿 200 毫秒且内容非空 |
| tap | 歌曲字词实际开始发音，或课堂单字成功读完 |
| line | 歌曲整句开始播放，含连播与缺音时的整句替代 |
| spoken | 歌词对应的日常口语开始播放 |
| listen | 课堂设备语音成功读完，含情景、词汇、单字和声调 |
| repeat / vocab_repeat | 情景或词汇跟读在本机生成非空录音，无法判断是否真的说话或读对 |
| favorite | 成功新增歌曲、词句或场景收藏 |
| start | 首次触发 tap、line、spoken、listen、repeat 或 vocab_repeat 中任何一项 |

各项可重叠。跟读率为 repeat ÷ visit，收藏率为 favorite ÷ visit。单看搜索或收藏不算开始学习。不要用 Vercel 独立访客做分母。搜索多、开始少时先检查搜歌结果与点读提示。点读多、整句少时可测试更明显的整句入口。只比较同一时期的数据，保留分子和分母，小样本不急着排序。

## 应用与验收

基于 Naissy/singcanton 的 f1d5aabc2bf3026e713c1d0850f96673a643d6c0。Node 24，无新增 npm 包。在仓库根目录新建工作分支，使用补丁的实际路径。

```sh
git switch -c feature/learning-metrics
git apply --check SingCanton-learning.patch
git apply SingCanton-learning.patch
node --test tests/learning-metrics.test.mjs
```

1. Vercel 项目 cantonese-song-learning 的根目录为 web。保留原 Web Analytics 与 Speed Insights，Hobby 无自定义事件。应用会将这两个脚本的 beforeSend URL 去掉查询和片段，并合并歌曲、歌手和课堂详情路径，原面板的页面粒度会变粗。
2. 已使用 Vercel Marketplace 的 Upstash for Redis Free。自动配置的 KV_REST_API_URL 和 KV_REST_API_TOKEN 供服务端使用。仅在生产环境启用写入。请勿将密钥写入仓库、浏览器或公开页面。缺少配置时接口返回 503。预览域名不会发送学习事件。
3. 发布后用全新标签页打开一条带来源的链接，在网络面板检查 /api/learning 返回 204。搜索、点读两次、播放整句、收藏再取消，确认只有首次播放带 start。拒绝麦克风不会产生 repeat。检查请求体只有 channel 与 events。若有异常先检查配置、额度或拦截器。
4. 在本机环境设置KV_REST_API_URL 与 KV_REST_API_READ_ONLY_TOKEN（仅使用只读令牌），执行 `node tools/learning-report.mjs 7` 查看含今天的近七日汇总。可选 1 至 90 天。原访问趋势仍在 https://vercel.com/naissys-projects/cantonese-song-learning/analytics 查看。

## 边界与回退

新增接口按北京时间每日聚合，键 sc:v1:日期，最后一次写入约 90 天后过期。仅接收固定渠道和事件名，无用户 ID、搜索词、曲目、录音、文本或转写。不会转发访客请求头到数据库。托管平台常规请求日志独立于本统计。原有可选语音识别逻辑不变。

关闭存储、GPC、DNT、网络失败或拦截会漏计。没有后台重试。仅覆盖加载统计脚本的页面。公开写入口检查来源与字段，但不能消除机器人或伪造请求。正式推广前设置平台流量限制与用量提醒。撤回时回退本次提交并移除专用环境变量，已存计数自然到期。

参考 [Vercel 套餐](https://vercel.com/docs/analytics/limits-and-pricing) 和 [Upstash REST](https://upstash.com/docs/redis/features/restapi)。
