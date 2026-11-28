import { createWordAudio } from '../../words/audio.mjs';
import { assetURL } from './content.js';
export function createAudio(onStatus) {
    const syllables = createWordAudio({ onStatus });
    let generation = 0, asset = null, finish = null;
    function stop() { generation++; syllables.stop(); asset?.pause(); asset = null; finish?.(false); finish = null; }
    async function play(ref, slow = false, rate) {
        stop();
        if (!ref || ref.locale !== 'yue-HK') {
            onStatus('暫時未有粵語音訊。可以重試或跳過聽力題。');
            return false;
        }
        if (ref.kind === 'syllables')
            return syllables.play(ref.jyutping, slow, rate);
        if (!ref.url) {
            onStatus('暫時未有粵語音訊。');
            return false;
        }
        const current = generation;
        return new Promise(resolve => { asset = new Audio(assetURL(ref.url)); asset.playbackRate = slow ? .75 : 1; let done = false; const end = (ok) => { if (done)
            return; done = true; clearTimeout(timer); finish = null; resolve(ok); if (current === generation)
            onStatus(ok ? '播放完成。' : '粵語音頻未能播放，可重試或跳過。'); }; const timer = setTimeout(() => { asset?.pause(); end(false); }, 15000); finish = end; asset.onended = () => end(true); asset.onerror = () => end(false); onStatus('正在播放粵語…'); void asset.play().catch(() => end(false)); });
    }
    return { play, stop };
}
