const frameSeconds = .01;
const isHan = /\p{Script=Han}/u;
const isLatin = /[\p{Script=Latin}\p{N}'’]/u;

function spokenGroups(units, from, to) {
  const groups = [];
  for (let index = from; index < to; index++) {
    const {character, jyutping} = units[index];
    if (!jyutping && !isHan.test(character) && !isLatin.test(character)) continue;
    let end = index + 1;
    if (isLatin.test(character)) {
      while (end < to && isLatin.test(units[end].character)) end++;
    }
    const text = units.slice(index, end).map(unit => unit.character).join('');
    const weight = isLatin.test(character)
      ? Math.max(1, (text.toLowerCase().match(/[aeiouy]+/g) || []).length)
      : /[ptk][1-6]$/.test(jyutping) ? .8 : 1;
    groups.push({from: index, to: end, weight});
    index = end - 1;
  }
  return groups;
}

function energyFrames(samples, sampleRate) {
  const size = Math.round(sampleRate * frameSeconds);
  const energy = [];
  for (let start = 0; start + size <= samples.length; start += size) {
    let sum = 0;
    for (let index = start; index < start + size; index++) sum += samples[index] ** 2;
    energy.push(Math.sqrt(sum / size));
  }
  return energy;
}

function audibleRange(energy, start, end) {
  const peak = Math.max(...energy.slice(start, end));
  const threshold = Math.max(.001, peak * .055);
  while (start < end && energy[start] < threshold) start++;
  while (end > start && energy[end - 1] < threshold) end--;
  return [start, end];
}

function splitGroups(groups, energy, start, end) {
  if (!groups.length) return [];
  const first = Math.max(0, Math.floor(start / frameSeconds));
  const last = Math.min(energy.length, Math.ceil(end / frameSeconds));
  const [speechStart, speechEnd] = audibleRange(energy, first, last);
  if (speechEnd - speechStart < groups.length * 5) return [];

  const totalWeight = groups.reduce((sum, group) => sum + group.weight, 0);
  const average = (speechEnd - speechStart) / totalWeight;
  const cuts = [speechStart];
  let expected = speechStart;
  for (let index = 0; index < groups.length - 1; index++) {
    expected += groups[index].weight * average;
    const radius = Math.max(4, Math.round(average * .55));
    const min = Math.max(cuts.at(-1) + 5, Math.round(expected - radius));
    const max = Math.min(speechEnd - (groups.length - index - 1) * 5, Math.round(expected + radius));
    if (min > max) return [];
    let best = min;
    let bestScore = -Infinity;
    for (let cut = min; cut <= max; cut++) {
      const level = (energy[cut - 1] + energy[cut] + energy[cut + 1]) / 3;
      const shoulder = Math.min(
        Math.max(...energy.slice(Math.max(speechStart, cut - 10), cut - 1)),
        Math.max(...energy.slice(cut + 2, Math.min(speechEnd, cut + 12))),
      );
      const depth = 1 - level / Math.max(.003, shoulder);
      const score = Math.max(-1, depth) - .7 * Math.abs(cut - expected) / radius;
      if (score > bestScore) {
        bestScore = score;
        best = cut;
      }
    }
    cuts.push(best);
  }
  cuts.push(speechEnd);

  return groups.map(({from, to}, index) => {
    const [onset, offset] = audibleRange(energy, cuts[index], cuts[index + 1]);
    return [from, to, Math.max(start, onset * frameSeconds), Math.min(end, offset * frameSeconds)];
  }).filter(([, , onset, offset]) => offset > onset);
}

export function recordedCues(units, samples, sampleRate, words = []) {
  const energy = energyFrames(samples, sampleRate);
  if (!words.length) {
    return splitGroups(spokenGroups(units, 0, units.length), energy, 0, samples.length / sampleRate);
  }
  return words.flatMap(word => {
    const [from, to, start, end] = word;
    const groups = spokenGroups(units, from, to);
    if (groups.length < 2) return [word];
    const cues = splitGroups(groups, energy, start, end);
    return cues.length === groups.length ? cues : [word];
  });
}

export function cueAt(cues, seconds) {
  let low = 0;
  let high = cues.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (cues[middle][2] <= seconds) low = middle + 1;
    else high = middle;
  }
  const cue = cues[low - 1];
  return cue && seconds < cue[3] ? cue : null;
}
