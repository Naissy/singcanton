// Vercel's static HTML integration; Analytics tracks client-side navigation.
if (!window.__singcantonObservability) {
window.__singcantonObservability = true;
window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
window.si = window.si || function () { (window.siq = window.siq || []).push(arguments); };
for (const src of ['/_vercel/insights/script.js', '/_vercel/speed-insights/script.js']) {
  const script = document.createElement('script');
  script.defer = true;
  script.src = src;
  document.head.appendChild(script);
}
}
