const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const songRoot = __dirname;
const siteRoot = path.resolve(songRoot, '..');

test('every song uses the shared full-song player and has its audio assets', () => {
  const slugs = fs.readdirSync(songRoot).filter(slug => fs.existsSync(path.join(songRoot, slug, 'index.html')));
  assert.ok(slugs.length > 0);
  for (const slug of slugs) {
    const page = fs.readFileSync(path.join(songRoot, slug, 'index.html'), 'utf8');
    const data = page.match(/<script id="song-data" type="application\/json">(.*?)<\/script>/);
    if (!data) continue;
    const song = JSON.parse(data[1]);
    assert.match(page, /href="\.\.\/learning-refined\.css\?v=microsoft-timing-1"/, slug);
    assert.match(page, /src="\.\.\/learning-refined\.js\?v=microsoft-timing-1"/, slug);
    assert.match(page, /src="\.\.\/microsoft-syllables\.js\?v=1"/, slug);
    assert.doesNotMatch(page, /source-local|syllable-onsets\.js|本地版/, slug);
    assert.equal(song.audioReady, true, slug);
    const edgeRoot = path.join(siteRoot, 'tts-samples/edge', song.ttsVoice === 'WanLung' ? 'wan-lung' : '');
    const recordingFolder = song.edgeAudioPrefix || song.id || slug;
    song.lines.forEach((line, index) => {
      const name = `${String(index + 1).padStart(2, '0')}.mp3`;
      assert.ok(fs.existsSync(path.join(edgeRoot, recordingFolder, 'lines', name)), `${slug}: missing line ${name}`);
      if (line.spoken) assert.ok(fs.existsSync(path.join(edgeRoot, recordingFolder, 'spoken', name)), `${slug}: missing spoken ${name}`);
    });
  }
});
