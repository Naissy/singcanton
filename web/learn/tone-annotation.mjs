const pitches = [[5,5],[3,5],[3,3],[2,1],[2,3],[2,2]];

export function createToneAnnotation(document, reading, {flagged=false}={}) {
  const rt = document.createElement('rt');
  rt.className = 'course-tone-annotation';
  const match = /^([a-z]+)([1-6])$/i.exec(reading);
  if (!match) {
    rt.textContent = reading + (flagged ? '*' : '');
    return rt;
  }
  const [, syllable, digit] = match;
  rt.dataset.tone = digit;
  rt.style.setProperty('--tone-color', `var(--tone-${digit})`);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'course-tone-line');
  svg.setAttribute('viewBox', '0 0 60 40');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const contour = pitches[Number(digit) - 1];
  const checked = /[ptk]$/i.test(syllable);
  const y = pitch => 34 - (pitch - 1) * 7;
  path.setAttribute('d', `M${checked ? 22 : 14} ${y(contour[0])} L${checked ? 38 : 46} ${y(contour[1])}`);
  svg.append(path);
  const label = document.createElement('span');
  label.className = 'course-reading';
  label.textContent = syllable;
  const number = document.createElement('sup');
  number.className = 'course-tone-number';
  number.textContent = digit;
  label.append(number);
  if (flagged) label.append(document.createTextNode('*'));
  rt.append(svg, label);
  return rt;
}
