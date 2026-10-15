const songs = [
  ['至少做一件離譜的事', 'Kiri T'],
  ['老派約會之必要', 'MC 張天賦'],
  ['我可能是迴避型', 'Kiri T'],
  ['世一（不可一世）', 'MC 張天賦'],
  ['用背脊唱情歌', 'Gareth.T'],
  ['浮誇', '陳奕迅'],
  ['K歌之王', '陳奕迅'],
];

const $ = id => document.getElementById(id);
const status = message => { $('status').textContent = message; };
let selectedLines = [];
let playerUrl = null;
let jyutpingModule;

for (const [title, artist] of songs) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = title;
  button.addEventListener('click', () => {
    $('title').value = title;
    $('artist').value = artist;
    $('search-form').requestSubmit();
  });
  $('presets').append(button);
}

async function getJyutping() {
  if (!jyutpingModule) jyutpingModule = import('https://esm.sh/to-jyutping@3.1.1');
  const module = await jyutpingModule;
  return module.default || module;
}

function parseLyrics(record) {
  if (record.syncedLyrics) {
    return record.syncedLyrics.split(/\r?\n/).map(line => {
      const match = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
      return match ? { time: Number(match[1]) * 60 + Number(match[2]), text: match[3].trim() } : null;
    }).filter(line => line?.text);
  }
  return (record.plainLyrics || '').split(/\r?\n/).map(text => ({ time: null, text: text.trim() })).filter(line => line.text);
}

function renderLine(line, converter) {
  const row = document.createElement('div');
  row.className = 'line';
  if (line.time !== null) {
    const time = document.createElement('span');
    time.className = 'line-time';
    time.textContent = `${Math.floor(line.time / 60)}:${String(Math.floor(line.time % 60)).padStart(2, '0')}`;
    row.append(time);
    row.addEventListener('click', () => { if ($('audio').src) $('audio').currentTime = line.time; });
  }
  for (const [character, reading] of converter.getJyutpingList(line.text)) {
    const unit = document.createElement('span');
    unit.className = 'unit';
    if (reading) {
      const ruby = document.createElement('ruby');
      ruby.textContent = character;
      const rt = document.createElement('rt');
      rt.textContent = reading;
      ruby.append(rt);
      unit.append(ruby);
    } else unit.textContent = character;
    row.append(unit);
  }
  return row;
}

async function selectRecord(record) {
  $('reader').hidden = false;
  $('selected-title').textContent = record.trackName || record.name || '';
  $('selected-meta').textContent = `${record.artistName || ''} · ${record.albumName || '专辑未注明'}${record.syncedLyrics ? ' · 有时间轴' : ' · 无时间轴'}`;
  $('source-link').href = `https://lrclib.net/api/get/${encodeURIComponent(record.id)}`;
  const lines = parseLyrics(record);
  selectedLines = lines;
  $('lyrics').replaceChildren();
  if (!lines.length) { status('这个版本没有可显示的歌词，请换一个结果。'); return; }
  try {
    const converter = await getJyutping();
    const fragment = document.createDocumentFragment();
    for (const line of lines) fragment.append(renderLine(line, converter));
    $('lyrics').append(fragment);
    status(`已载入 ${lines.length} 行歌词，请核对版本和多音字。`);
  } catch {
    status('粤拼模块加载失败；请检查网络后重试。');
  }
}

$('search-form').addEventListener('submit', async event => {
  event.preventDefault();
  const title = $('title').value.trim();
  const artist = $('artist').value.trim();
  if (!title || !artist) return;
  $('results').replaceChildren();
  $('reader').hidden = true;
  status('正在查找歌词…');
  try {
    const query = new URLSearchParams({ track_name: title, artist_name: artist });
    const response = await fetch(`https://lrclib.net/api/search?${query}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const records = await response.json();
    const matches = records.filter(record => !record.instrumental && (record.plainLyrics || record.syncedLyrics));
    if (!matches.length) { status('没有找到可显示的歌词。可试繁简体歌名或歌手别名。'); return; }
    for (const record of matches.slice(0, 12)) {
      const button = document.createElement('button');
      button.type = 'button';
      const label = document.createElement('span');
      label.textContent = `${record.trackName || record.name} — ${record.artistName}`;
      const detail = document.createElement('small');
      detail.textContent = `${record.albumName || '专辑未注明'} · ${record.syncedLyrics ? '同步歌词' : '普通歌词'}`;
      button.append(label, detail);
      button.addEventListener('click', () => selectRecord(record));
      $('results').append(button);
    }
    status(`找到 ${matches.length} 个结果，请选择与原唱一致的版本。`);
  } catch (error) {
    status(`搜索失败：${error.message}。请稍后重试。`);
  }
});

$('audio-file').addEventListener('change', event => {
  if (playerUrl) URL.revokeObjectURL(playerUrl);
  const file = event.target.files[0];
  if (!file) return;
  playerUrl = URL.createObjectURL(file);
  $('audio').src = playerUrl;
  $('audio').hidden = false;
});

$('audio').addEventListener('timeupdate', () => {
  const time = $('audio').currentTime;
  const index = selectedLines.findLastIndex(line => line.time !== null && line.time <= time);
  for (const [i, row] of [...$('lyrics').children].entries()) row.classList.toggle('active', i === index);
});
