// inventory.js - the object browser that opens with I: categories, search, pictures, stats
export const ICON = {
  all: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', cargo: '<path d="M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10"/>', road: '<path d="M10 4h4l4 15H6zM8.4 10h7.2M7.2 15h9.6M3.5 20h17"/>', ramps: '<path d="M3 19h18V7z"/><path d="M9 19v-4M15 19v-8"/>',
  fun: '<circle cx="12" cy="12" r="8.5"/><path d="M4.5 8.5c4 2.5 11 2.5 15 0M4.5 15.5c4-2.5 11-2.5 15 0"/>', home: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 12.500a1.800 1.800 0 0 1 3.600 0V14h10.800v-1.500a1.800 1.800 0 0 1 3.600 0V18H3zM5.500 18v2M18.500 18v2"/>', vehicles: '<path d="M4 16v-3.500l2-5.500h12l2 5.500V16M3.500 12.500h17v5h-17zM6 17.500v2M18 17.500v2M7 15h1.500M15.500 15H17"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', move: '<path d="M12 3v18M3 12h18M12 3 9 6M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>', trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10.500 11v5.500M13.500 11v5.500"/>',
};
export const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const CATS = [['all', 'All'], ['cargo', 'Cargo'], ['road', 'Road'], ['ramps', 'Ramps'], ['fun', 'Balls and fun'], ['home', 'Home and yard'], ['vehicles', 'Vehicles']];
// items: { key, label, cat, about, pic, facts: [[name, value]], slot }
export function makeInventory({ items, onPick, onTool, onToggle, touch }) {
  const el = document.createElement('div'); el.id = 'inv'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Objects');
  el.innerHTML = `<div class="win glass"><div class="top"><h2>Objects</h2><div class="find">${icon('search')}<input type="text" placeholder="Search ${items.length} objects" aria-label="Search objects" autocomplete="off" spellcheck="false"></div><button class="x" aria-label="Close">${icon('close')}</button></div>
    <nav role="tablist">${CATS.map(([k, t]) => `<button role="tab" data-cat="${k}">${icon(k)}${t}<small>${k === 'all' ? items.length : items.filter((i) => i.cat === k).length}</small></button>`).join('')}<hr><button data-tool="move">${icon('move')}Move a thing</button><button data-tool="delete">${icon('trash')}Delete a thing</button><button data-tool="clear">${icon('close')}Clear all</button></nav>
    <div class="grid"></div><aside><div class="shot"><img alt=""></div><h3></h3><p></p><dl></dl><button class="btn go">Place it</button></aside></div>`;
  const tip = document.createElement('div'); tip.id = 'itip'; tip.className = 'glass'; tip.hidden = true; document.body.append(el, tip);
  const $ = (s) => el.querySelector(s), grid = $('.grid'), find = $('input'), side = $('aside'); let cat = 'all', cur = null, chosen = null, shown = [];
  function detail(it) { if (!it) return; cur = it; side.querySelector('img').src = it.pic; side.querySelector('h3').textContent = it.label; side.querySelector('p').textContent = it.about; side.querySelector('dl').innerHTML = it.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); for (const b of grid.children) b.classList?.toggle('cur', b.dataset.k === it.key); }
  function draw() {
    const q = find.value.trim().toLowerCase(); shown = items.filter((i) => (q ? (i.label + ' ' + i.about + ' ' + i.cat).toLowerCase().includes(q) : cat === 'all' || i.cat === cat));
    for (const b of el.querySelectorAll('[data-cat]')) b.setAttribute('aria-selected', !q && b.dataset.cat === cat);
    grid.innerHTML = shown.map((i) => `<button class="obj" data-k="${i.key}" aria-pressed="${i.key === chosen}">${i.slot ? `<kbd>${i.slot}</kbd>` : ''}<img src="${i.pic}" alt="" loading="lazy"><span>${i.label}</span></button>`).join('') || `<div class="none">Nothing called “${q.replace(/[<>&]/g, '')}”. Try another word.</div>`;
    detail(shown.find((i) => i.key === chosen) || shown[0]);
  }
  const pick = (it) => { if (!it) return; chosen = it.key; show(false); onPick(it.key); };
  function show(on) { if (on === !el.hidden) return; el.hidden = !on; tip.hidden = true; document.body.classList.toggle('inv-open', on); onToggle(on); if (on) { find.value = ''; draw(); if (!touch) find.focus({ preventScroll: true }); } else { find.blur(); document.activeElement?.blur?.(); } }
  const item = (e) => { const b = e.target.closest?.('.obj'); return b && items.find((i) => i.key === b.dataset.k); };
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return show(false); const c = e.target.closest('[data-cat]'), t = e.target.closest('[data-tool]');
    if (c) { cat = c.dataset.cat; find.value = ''; draw(); grid.scrollTop = 0; } else if (t) { show(false); onTool(t.dataset.tool); } else if (e.target.closest('aside .btn')) pick(cur); else pick(item(e));
  });
  grid.addEventListener('mousemove', (e) => { const it = item(e); if (touch || !it) { tip.hidden = true; return; } if (it !== cur) detail(it); if (tip.dataset.k !== it.key || tip.hidden) { tip.dataset.k = it.key; tip.innerHTML = `<b>${it.label}</b><p>${it.about}</p>${it.facts.slice(0, 4).map(([a, b]) => `<div><span>${a}</span><span>${b}</span></div>`).join('')}`; tip.hidden = false; } const r = tip.getBoundingClientRect(); tip.style.left = Math.min(e.clientX + 16, innerWidth - r.width - 10) + 'px'; tip.style.top = Math.min(e.clientY + 18, innerHeight - r.height - 10) + 'px'; });
  grid.addEventListener('mouseleave', () => (tip.hidden = true)); find.addEventListener('input', draw);
  el.addEventListener('keydown', (e) => {
    e.stopPropagation(); if (e.key === 'Escape' || (e.code === 'KeyI' && e.target !== find)) { e.preventDefault(); return show(false); }
    if (e.key === 'Enter' && (e.target === find || e.target.classList.contains('obj'))) { e.preventDefault(); return pick(cur); }
    const cols = Math.max(1, Math.round(grid.clientWidth / ((grid.firstElementChild?.offsetWidth || 118) + 9))), step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (step && (e.target !== find || Math.abs(step) > 1 || !find.value)) { e.preventDefault(); const i = Math.max(0, Math.min(shown.length - 1, shown.indexOf(cur) + step)); detail(shown[i]); grid.children[i]?.scrollIntoView({ block: 'nearest' }); }
  });
  el.addEventListener('keyup', (e) => e.stopPropagation()); el.addEventListener('contextmenu', (e) => e.preventDefault());
  return { el, show, get open() { return !el.hidden; }, choose(k) { chosen = k; } };
}
