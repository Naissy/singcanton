export const VERSION = 1;
export const INTERVALS = [1, 3, 7, 14, 30];
export const emptyStore = () => ({version: VERSION, events: [], sessions: {}, settings: {newLimit: 10, reviewLimit: 20}});
export function dayKey(time, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  return new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(time));
}
export function mergeEvents(...groups) {
  const unique = new Map();
  for (const event of groups.flat()) if (event?.eventId && !unique.has(event.eventId)) unique.set(event.eventId, event);
  return [...unique.values()].sort((a,b) => a.createdAt.localeCompare(b.createdAt) || a.eventId.localeCompare(b.eventId));
}
export function deriveProgress(events) {
  const progress = {}, attempts = new Set();
  for (const event of mergeEvents(events)) {
    const attempt = `${event.sessionId}:${event.exerciseId}`;
    if (event.type === 'answer' && (attempts.has(attempt) || event.firstAttempt === false)) continue;
    if (event.type === 'answer') attempts.add(attempt);
    for (const id of event.senseIds || []) {
      const p = progress[id] ||= {state: 'new', saved: false, seen: false, selfKnown: false, usable: false, streak: 0, lapseCount: 0, correctCount: 0, wrongCount: 0, successDays: [], successTypes: []};
      if (event.type === 'save') { p.saved = event.saved; continue; }
      if (['skipped','unavailable'].includes(event.result)) continue;
      p.seen = true; p.firstSeenAt ||= event.createdAt;
      if (event.type === 'flip') {if (p.state === 'new') p.state = 'learning'; continue;}
      const objective = event.type === 'answer';
      if (!objective && event.type !== 'self_rating') continue;
      p.lastReviewedAt = event.createdAt;
      if (event.type === 'self_rating') p.selfKnown = event.rating === 'good';
      if (event.result === 'incorrect' || event.rating === 'again') {
        p.state = 'review'; p.streak = 0; p.successDays = []; p.successTypes = []; p.lapseCount++;
        if (objective) p.wrongCount++;
        p.nextReviewAt = event.createdAt;
      } else if (objective && event.result === 'correct' && !event.assisted) {
        p.correctCount++; p.usable = true;
        const day = dayKey(event.createdAt, event.timeZone || 'Asia/Hong_Kong');
        // Repeating an exercise today cannot advance the spacing interval.
        if (!p.successDays.includes(day)) p.streak++;
        p.successDays = [...new Set([...p.successDays, day])];
        p.successTypes = [...new Set([...p.successTypes, event.exerciseType])];
        p.state = p.successDays.length >= 2 && p.successTypes.length >= 2 ? 'mastered' : 'learning';
        p.nextReviewAt = new Date(Date.parse(event.createdAt) + INTERVALS[Math.min(p.streak - 1,4)] * 86400000).toISOString();
      } else {
        if (p.state !== 'mastered') p.state = 'learning';
        p.nextReviewAt = new Date(Date.parse(event.createdAt) + 86400000).toISOString();
      }
      p.updatedAt = event.createdAt;
    }
  }
  return progress;
}
export function reviewQueue(words, progress, now = Date.now(), limit = 20) {
  return words.filter(w => progress[w.id]?.nextReviewAt && Date.parse(progress[w.id].nextReviewAt) <= now)
    .sort((a,b) => Date.parse(progress[a.id].nextReviewAt) - Date.parse(progress[b.id].nextReviewAt)).slice(0,limit);
}
export function score(events, sessionId, mode) {
  const unique = new Map();
  for (const e of mergeEvents(events)) if (e.type === 'answer' && e.sessionId === sessionId && (!mode || e.mode === mode) && e.firstAttempt !== false && !unique.has(e.exerciseId)) unique.set(e.exerciseId,e);
  const answers = [...unique.values()], graded = answers.filter(e=>['correct','incorrect'].includes(e.result));
  const unassisted = graded.filter(e=>!e.assisted);
  return {total: graded.length, correct: unassisted.filter(e=>e.result==='correct').length, denominator: unassisted.length,
    assisted: graded.filter(e=>e.assisted).length, unavailable: answers.filter(e=>e.result==='unavailable').length,
    skipped: answers.filter(e=>e.result==='skipped').length, wrong: graded.filter(e=>e.result==='incorrect').flatMap(e=>e.senseIds)};
}
export function normalizeToken(text, aliases = {}) {
  const value = text.normalize('NFKC').replace(/[\s。！？!?.,，、；;：:]/g,'');
  return aliases[value] || value;
}
export function gradeSequence(tokens, acceptedSequences, aliases = {}) {
  const normalize = seq => seq.map(t=>normalizeToken(t,aliases)).filter(Boolean);
  const submitted = normalize(tokens);
  return submitted.length > 0 && acceptedSequences.some(seq=>JSON.stringify(normalize(seq))===JSON.stringify(submitted));
}
export function shuffle(values, random = Math.random) {
  const result = [...values];
  for (let i=result.length-1;i>0;i--) {const j=Math.floor(random()*(i+1)); [result[i],result[j]]=[result[j],result[i]];}
  return result;
}
export function createStore(storage, notify = () => {}, owner = '') {
  const key = 'singcanton:word-lab:v1' + (owner ? ':' + encodeURIComponent(owner) : ''); let data = emptyStore();
  try {const saved = JSON.parse(storage.getItem(key)||'null'); if (saved?.version===VERSION && Array.isArray(saved.events) && saved.sessions && typeof saved.sessions==='object') data={...data,...saved};}
  catch {notify('無法讀取本機記錄；本次仍可練習。');}
  function persist() {
    try {
      const other=JSON.parse(storage.getItem(key)||'null');
      data.events=mergeEvents(other?.events||[],data.events);
      storage.setItem(key,JSON.stringify(data)); return true;
    } catch {notify('瀏覽器未能保存進度，請保持此頁開啟。'); return false;}
  }
  return {key, get data(){return data;}, persist, add(event){data.events=mergeEvents(data.events,[event]);persist();},
    merge(events, write = true){data.events=mergeEvents(data.events,events);if(write)persist();}};
}
