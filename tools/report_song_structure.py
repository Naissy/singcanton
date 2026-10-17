"""Report song-page structure without changing deployed files."""

from collections import Counter, defaultdict
from pathlib import Path
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PAGES = sorted((ROOT / 'web/song').glob('*/index.html'))
variants = defaultdict(list)
versions = defaultdict(list)
raw_json = []
fields = Counter()
unit_count = 0
candidate_count = 0
errors = []

for page in PAGES:
    source = page.read_text()
    slug = page.parent.name
    for key in ('dictionary-data', 'song-data'):
        match = re.search(r'<script id="' + key + r'" type="application/json">(.*?)</script>', source, re.S)
        if not match:
            errors.append(f'{slug}: missing {key}')
            continue
        raw = match.group(1)
        try:
            value = json.loads(raw)
        except json.JSONDecodeError as error:
            errors.append(f'{slug}: invalid {key}: {error}')
            continue
        raw_json.append((slug, key, raw))
        if key == 'song-data':
            for field in ('id', 'audioReady', 'ttsVoice'):
                fields[field] += field in value
            for line in value.get('lines', []):
                for unit in line.get('units', []):
                    unit_count += 1
                    candidate_count += 'candidates' in unit
    skeleton = re.sub(r'(<script id="(?:song|dictionary)-data" type="application/json">).*?(</script>)', r'\1JSON\2', source, flags=re.S)
    tags = tuple(re.findall(r'<([A-Za-z][A-Za-z0-9-]*)\b', skeleton))
    variants[tags].append(slug)
    version = re.search(r'site-glass\.css\?v=([^" ]+)', source)
    versions[version.group(1) if version else '(missing)'].append(slug)

head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
node_code = "const fs=require('fs');const rows=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(rows.flatMap(([slug,key,raw])=>{const canonical=JSON.stringify(JSON.parse(raw));return raw===canonical?[]:[[slug,key,slug==='hei-fun-nei'?'legacy spacing/serialization':'numeric lexical form (1.0 → 1)',raw.length-canonical.length]]})))"
serialization = json.loads(subprocess.check_output(['node', '-e', node_code], input=json.dumps(raw_json), text=True))
version_values = {version: slugs for version, slugs in versions.items() if version != '(missing)'}
lines = [
    '# 歌曲页结构差异报告', '',
    f'基线提交：`{head}`。本报告只读取该提交的独立工作区；未修改 `web/`。', '',
    f'共检查 **{len(PAGES)}** 个歌曲页，发现 **{len(variants)}** 种标签结构、**{len(version_values)}** 种 `site-glass.css?v=` 参数；另有 **{len(versions.get("(missing)", []))}** 页未使用版本参数。', '',
    '## 模板结构变体', '',
    '移除两段内嵌 JSON 的内容后，按 HTML 起始标签序列分组。相同标签序列不代表文字或属性完全相同。', '',
    '| 变体 | 页数 | 代表页面 |', '|---|---:|---|',
]
for index, (_, slugs) in enumerate(sorted(variants.items(), key=lambda item: -len(item[1])), 1):
    lines.append(f'| {index} | {len(slugs)} | `{slugs[0]}` |')
lines += ['', '## JSON 序列化差异', '',
          f'按生成器拟使用的 Node `JSON.stringify(JSON.parse(raw))` 比较，**{len(serialization)}** 段与原文不同。重建时不能直接全部替换为标准序列化。', '',
          '| 页面 | JSON 段 | 差异类型 | 原文与标准长度差 |', '|---|---|---|---:|']
for slug, key, kind, length_difference in serialization:
    lines.append(f'| `{slug}` | `{key}` | {kind} | {length_difference} |')
lines += ['', '## CSS 版本引用', '', '| 版本参数 | 页面数 |', '|---|---:|']
for version, slugs in sorted(versions.items(), key=lambda item: (-len(item[1]), item[0])):
    lines.append(f'| `{version}` | {len(slugs)} |')
lines += ['', '## 数据字段与异常', '',
          *(f'- `song.{field}`：{fields[field]}/{len(PAGES)} 页。' for field in ('id', 'audioReady', 'ttsVoice')),
          f'- `unit.candidates`：{candidate_count}/{unit_count} 个字；缺失值不得在提取时静默补入。',
          f'- JSON 缺失或解析失败：{len(errors)} 处。',
          *(f'  - {error}' for error in errors),
          '', '## 迁移约束', '',
          '- 第一轮生成结果须逐字节等于基线页面与歌曲库；不得顺带统一 CSS 版本或文案。',
          '- 《喜欢你》是独立旧版结构，仍须纳入同一数据与生成流程，不能静默跳过。',
          '- 同一模板变体内仍可能存在属性、文案和素材路径差异，不能只按标签序列套模板。', '']

output = ROOT / 'docs/song-page-structure-report.md'
output.parent.mkdir(exist_ok=True)
output.write_text('\n'.join(lines))
print(f'{output}: pages={len(PAGES)} variants={len(variants)} versions={len(versions)} serialization_differences={len(serialization)}')
