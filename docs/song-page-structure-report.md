# 歌曲页结构差异报告

基线提交：`9df990a3dcf0f831f136a994f2461678ca2c7d66`。本报告只读取该提交的独立工作区；未修改 `web/`。

共检查 **118** 个歌曲页，发现 **8** 种标签结构、**23** 种 `site-glass.css?v=` 参数；另有 **8** 页未使用版本参数。

## 模板结构变体

移除两段内嵌 JSON 的内容后，按 HTML 起始标签序列分组。相同标签序列不代表文字或属性完全相同。

| 变体 | 页数 | 代表页面 |
|---|---:|---|
| 1 | 52 | `aa-mun` |
| 2 | 35 | `bik-dak-taai-gan` |
| 3 | 20 | `bei-wai-hei-dik-gung-zyu` |
| 4 | 4 | `cin-cin-kyut-go` |
| 5 | 2 | `cat-zik` |
| 6 | 2 | `fau-kwaa` |
| 7 | 2 | `k-go-zi-wong` |
| 8 | 1 | `hei-fun-nei` |

## JSON 序列化差异

按生成器拟使用的 Node `JSON.stringify(JSON.parse(raw))` 比较，**8** 段与原文不同。重建时不能直接全部替换为标准序列化。

| 页面 | JSON 段 | 差异类型 | 原文与标准长度差 |
|---|---|---|---:|
| `can-pang-mat-jau` | `song-data` | numeric lexical form (1.0 → 1) | 2 |
| `cong-hoi-jat-sing-siu` | `song-data` | numeric lexical form (1.0 → 1) | 2 |
| `gei-jik-min` | `song-data` | numeric lexical form (1.0 → 1) | 2 |
| `hak-baak-ziu` | `song-data` | numeric lexical form (1.0 → 1) | 2 |
| `hei-fun-nei` | `song-data` | legacy spacing/serialization | 872 |
| `hung-jat` | `song-data` | numeric lexical form (1.0 → 1) | 2 |
| `laam-haai-zi` | `song-data` | numeric lexical form (1.0 → 1) | 2 |
| `zung-mou-jim` | `song-data` | numeric lexical form (1.0 → 1) | 2 |

## CSS 版本引用

| 版本参数 | 页面数 |
|---|---:|
| `20261016-twenty-songs` | 49 |
| `20261015-female10` | 10 |
| `20261015-ktv10` | 10 |
| `20261016-ten-songs` | 10 |
| `(missing)` | 8 |
| `20261016-cover-colors` | 5 |
| `20261015-batch` | 4 |
| `20261016-plus-three` | 3 |
| `20261015-moon2` | 2 |
| `20261016-faa-cin-syu` | 2 |
| `20261016-sau-san-gei` | 2 |
| `20261016-caan-huk` | 1 |
| `20261016-duk-gaa-cyun` | 1 |
| `20261016-jyu-seoi` | 1 |
| `20261016-lin-zuk-kek` | 1 |
| `20261016-lit-neoi` | 1 |
| `20261016-maau-teon` | 1 |
| `20261016-nei-mun-dik-hang-fuk` | 1 |
| `20261016-nichome` | 1 |
| `20261016-saan-lam` | 1 |
| `20261016-sisters` | 1 |
| `20261016-street` | 1 |
| `20261016-zang-hei` | 1 |
| `20261016-zuk-zaap` | 1 |

## 数据字段与异常

- `song.id`：117/118 页。
- `song.audioReady`：117/118 页。
- `song.ttsVoice`：115/118 页。
- `unit.candidates`：44490/44662 个字；缺失值不得在提取时静默补入。
- JSON 缺失或解析失败：0 处。

## 迁移约束

- 第一轮生成结果须逐字节等于基线页面与歌曲库；不得顺带统一 CSS 版本或文案。
- 《喜欢你》是独立旧版结构，仍须纳入同一数据与生成流程，不能静默跳过。
- 同一模板变体内仍可能存在属性、文案和素材路径差异，不能只按标签序列套模板。
