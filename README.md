<p align="center">
  <img src="web/favicon.png" width="72" height="72" alt="粤唱粤识音符标志">
</p>

<h1 align="center">粤唱粤识 SingCanton</h1>

<p align="center">
  从喜欢的歌开始，慢慢听懂粤语。<br>
  <a href="https://singcanton.com/songs/"><strong>选一首歌</strong></a> ·
  <a href="https://singcanton.com/learn/listening/">练粤语听力</a> ·
  <a href="https://singcanton.com/learn/conversations/">练情景对话</a> ·
  <a href="https://singcanton.com/learn/jyutping/">学粤拼</a> ·
  <a href="https://singcanton.com/about/#contact">反馈与联系</a>
</p>

**Learn Cantonese with Cantopop.** Tap a Jyutping syllable to hear it, read a line of lyrics, then try the same expression in a Hong Kong conversation. [Start in English](https://singcanton.com/learn/english/) or [practise ordering breakfast](https://singcanton.com/learn/conversations/cha-chaan-teng/) with English translations.

**粵唱粵識**陪你用廣東歌學廣東話。想練聽力，可以先聽一句，再看粵拼，最後跟讀。

「喜欢你」这三个字怎么唱，又怎么说？

歌里唱的是「**喜欢你**」（hei2 fun1 nei5），日常表白时可以说「**我鍾意你**」（ngo5 zung1 ji3 nei5）。

[粤唱粤识](https://singcanton.com/) 是一个免费的香港粤语学习网站。你可以从 **5,000 首粤语歌**里找一首熟悉的歌，听清每个字，再去 **96 个生活场景**里练习开口。手机和电脑都能用。

## 跟着《喜欢你》学一句

打开邓紫棋的[《喜欢你》](https://singcanton.com/song/hei-fun-nei/)，或直接点下面的标签进入练习。

| 标签 | 怎么用 |
| --- | --- |
| [歌词](https://singcanton.com/song/hei-fun-nei/) | 点粤拼听单字发音，点汉字查词义。点 ▶ 听整句朗读，跟着高亮读一遍。 |
| [逐句学](https://singcanton.com/song/hei-fun-nei/?mode=learn&line=l19l6lb2) | 先点「听这一句」，再点「听日常说法」，听听「喜欢」怎么变成了「鍾意」。 |
| [词汇](https://singcanton.com/song/hei-fun-nei/?mode=vocab) | 点星号收藏想记住的词，之后到[我的单词卡](https://singcanton.com/words/)复习。 |

也可以按歌名或歌手[搜索曲库](https://singcanton.com/songs/)，或从[歌手档案](https://singcanton.com/artists/)选歌。点读和口语示例以各曲页面为准，网站提供朗读练习，不提供原唱音频。

## 换个场景用「鍾意」

在[筹备生日惊喜 · 第 5 句](https://singcanton.com/learn/?line=birthday-dinner-plans-5#lesson/birthday-dinner-plans)里，朋友们聊到蛋糕口味时说「佢鍾意芒果味」。试着把「芒果」换成你喜欢的口味。允许使用麦克风后，还可以录下来回听。

- [情景对话](https://singcanton.com/learn/#scenarios)有 8 类场景、982 句对话，可以从[茶餐厅吃早餐](https://singcanton.com/learn/#lesson/cha-chaan-teng)练起。
- [分类词汇](https://singcanton.com/learn/#vocabulary)收录 155 个词条，可以按主题查找、试听和收藏。
- [粤拼课堂](https://singcanton.com/learn/#jyutping)可以查声母和韵母、听六声例字，练习拼写和标调。

歌曲单词卡与[课堂收藏](https://singcanton.com/learn/#saved)分开保存。收藏和学习进度保存在当前浏览器里，换设备不会自动同步。

## 按学习目标找练习

| 想学什么 | 从哪里开始 |
| --- | --- |
| 听得懂歌，跟不上聊天 | [三遍听力练习](https://singcanton.com/learn/listening/) |
| 看不懂粤拼数字 | [用六个例字比较粤语声调](https://singcanton.com/learn/jyutping/) |
| 去香港问路 | [搭港铁问路 · 粤语、粤拼与翻译](https://singcanton.com/learn/conversations/mtr/) |
| 学会用「唔該」和「多謝」 | [常用粤语词汇](https://singcanton.com/learn/vocabulary/) |

## 本地预览

用 Python 3 在仓库根目录启动静态服务器，即可查看已生成的页面。

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

手动打开[本地歌曲库](http://127.0.0.1:8000/songs/)或[本地课堂](http://127.0.0.1:8000/learn/)。预览已有页面无需安装前端依赖。

## 维护网站

| 要修改的内容 | 源文件 |
| --- | --- |
| 歌曲、逐字粤拼和合集 | `data/songs/`、`data/collections.json` |
| 歌曲页模板、点读和整句播放 | `tools/templates/`、`web/song/` |
| 曲库和歌曲卡片配色 | `web/songs/`、`web/song-card-colors.js` |
| 课堂、对话和词汇 | `web/learn/`、`web/learn/data/content.json` |

修改歌曲时，先编辑源数据，保留标点和空格对应的 `units`，这些位置的粤拼留空。在仓库根目录用 Node.js 生成并检查页面，更多选项见[歌曲页生成器说明](docs/song-generator.md)。

```bash
node tools/build.mjs
node tools/build.mjs --check
```

修改粤拼课堂或页面元数据后，可单独运行对应测试。

```bash
node --test tests/jyutping-guide.test.mjs tests/seo.test.mjs
```

Vercel 以 `web/` 为根目录，部署时运行 `node seo-build.mjs`，从课堂数据生成可独立阅读的对话、听力与粤拼指南，并更新页面元数据和[站点地图](https://singcanton.com/sitemap.xml)。在全新副本中执行 `node web/seo-build.mjs` 可生成相同页面，随后用 `node web/seo-build.mjs --check` 检查一致性。自动化浏览器验收只在已确认项目、提交和就绪状态的 Vercel Preview 独立网址上进行。

## 反馈与授权

发现读音、释义或口语表达有疑问，欢迎[联系作者](https://singcanton.com/about/#contact)或提交 Issue。附上页面链接、所在行和建议读法即可。报告播放问题时，请补充设备和浏览器。

原创代码的许可与第三方内容的授权分开管理。歌词、封面、照片、词典和发音素材各有使用条件，转载或再分发前请核对[网站来源与致谢](https://singcanton.com/credits/)及[课堂来源与许可](https://singcanton.com/learn/#sources)。
