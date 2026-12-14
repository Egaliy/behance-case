// The anatomy of an open Behance project page: every module in order, background, gap, description, tags, tools.
// refs.mjs runs it headless. When Behance refuses the headless browser, open the project in a real browser tool
// (the Claude desktop browser pane, Claude in Chrome), scroll to the end so every module loads, and run this
// file's text in the page: the result is one JSON object, saved as one entry of refs/refs.json.
(() => {
  const box = document.querySelector('[class*="Project-projectModuleContainer"]') || document.querySelector('.project-content-wrap') || document.querySelector('.js-project-module')?.parentElement || document.body;
  const W = box.getBoundingClientRect().width;
  const mods = [...document.querySelectorAll('.js-project-module')].map(m => {
    const mb = m.getBoundingClientRect(); const img = m.querySelector('img'), vid = m.querySelector('video'), ifr = m.querySelector('iframe');
    const src = img ? (img.currentSrc || img.src || '') : ''; const txt = (m.innerText || '').trim();
    let kind = vid ? 'video' : ifr ? 'embed' : img ? (/\.gif(\?|$)/i.test(src) ? 'gif' : 'image') : txt ? 'text' : 'other';
    if (m.querySelectorAll('img').length > 1 && kind !== 'video') kind = 'grid';
    return { kind, top: mb.top + scrollY, bottom: mb.bottom + scrollY, h: Math.round(mb.height * 1400 / W), text: kind === 'text' ? txt.slice(0, 300) : '', words: kind === 'text' ? txt.split(/\s+/).length : 0 };
  });
  const gaps = mods.slice(1).map((m, i) => Math.round(m.top - mods[i].bottom)).sort((a, b) => a - b);
  const total = mods.reduce((a, m) => a + m.h, 0);
  mods.forEach(m => { delete m.top; delete m.bottom; });
  const uniq = a => [...new Set(a)].filter((t, i, all) => !/^(Tools|search)/i.test(t) && all.filter(o => o !== t && t.includes(o)).length < 2);
  const num = s => (document.body.innerText.match(new RegExp('([\\d.,]+[KkMm]?)\\s*' + s)) || [])[1] || '';
  const c = k => mods.filter(m => m.kind === k).length;
  return {
    url: location.href.split('?')[0],
    title: document.querySelector('[class*="Project-title"]')?.innerText || document.title.replace(/ (on|::) Behance$/, ''),
    width: Math.round(W), height1400: total, bg: getComputedStyle(box).backgroundColor,
    gap: gaps.length ? Math.round(gaps[gaps.length >> 1] * 1400 / W) : 0,
    mods, desc: (document.querySelector('[class*="ProjectInfo-projectDescription"]')?.innerText || '').slice(0, 1200),
    tags: uniq([...document.querySelectorAll('a[href*="/search/projects"]')].map(a => a.innerText.trim()).filter(t => t && t.length < 40)).slice(0, 20),
    tools: uniq([...document.querySelectorAll('[class*="ProjectTools"] a, [class*="Tools-tool"]')].map(a => a.innerText.trim()).filter(Boolean)).slice(0, 12),
    appreciations: num('Appreciations'), views: num('Views'),
    cover: document.querySelector('meta[property="og:image"]')?.content || '',
    stats: { modules: mods.length, images: c('image') + c('grid'), gifs: c('gif'), videos: c('video') + c('embed'), texts: c('text'), words: mods.reduce((a, m) => a + m.words, 0), screens: +(total / 900).toFixed(1) },
  };
})()
