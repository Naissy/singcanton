(() => {
  const lyrics = document.getElementById('lyrics');
  const toggle = document.getElementById('toggle-jp');
  const audio = document.getElementById('audio');
  const player = document.getElementById('player');
  player.defaultPlaybackRate = 0.55;
  player.playbackRate = 0.55;
  const lines = [];
  fetch('lyrics.json').then(response => {
    if (!response.ok) throw new Error('无法加载歌词');
    return response.json();
  }).then(song => {
    document.getElementById('source').href = song.sourceUrl;
    document.getElementById('jp-source').href = song.jyutpingReferenceUrl;
    for (const item of song.lines) {
      const row = document.createElement('div');
      row.className = 'line';
      const units = document.createElement('div');
      units.className = 'units';
      for (const unit of item.units) {
        const cell = document.createElement('span');
        cell.className = 'unit';
        const jp = document.createElement('span');
        jp.className = 'jp';
        jp.textContent = unit.jyutping || ' ';
        const han = document.createElement('span');
        han.className = 'han';
        han.textContent = unit.character;
        cell.append(jp, han);
        units.append(cell);
      }
      row.append(units);
      lyrics.append(row);
      lines.push({time: item.startSeconds, row});
    }
  }).catch(() => { lyrics.textContent = '歌词加载失败，请稍后重试。'; });
  toggle.addEventListener('click', () => {
    const hidden = lyrics.classList.toggle('hide-jp');
    toggle.setAttribute('aria-pressed', String(!hidden));
    toggle.textContent = hidden ? '显示粤拼' : '隐藏粤拼';
  });
  audio.addEventListener('change', () => {
    if (audio.dataset.url) URL.revokeObjectURL(audio.dataset.url);
    if (audio.files[0]) audio.dataset.url = URL.createObjectURL(audio.files[0]);
    player.src = audio.dataset.url || '';
  });
  player.addEventListener('timeupdate', event => {
    const current = event.target.currentTime;
    let active = -1;
    lines.forEach((line, index) => {
      if (line.time <= current) active = index;
      line.row.classList.toggle('active', index === active);
    });
  });
})();
