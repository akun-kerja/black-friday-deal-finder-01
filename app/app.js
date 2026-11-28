// Deal Beacon: a working deal finder that runs from static files with no
// network. The list page searches, filters by category, store and minimum
// discount, and sorts; each deal has its own page with the full check record
// and, where the same product is listed at a second store, a price comparison.
// State lives in the hash, so a filtered view is a link:
//   #/                              the full list, biggest discount first
//   #/?q=lego&cat=Toys             a search with a category filter
//   #/deal/<id>                     one deal
//
// window.__shotReady is false while a page renders and true once it is on
// screen, so a screenshot script knows when to capture.

import { CHECKED, deals } from './data.js';

const app = document.getElementById('app');

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const usd = (n) =>
  '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
const pct = (d) => Math.round((1 - d.price / d.was) * 100);
const save = (d) => d.was - d.price;
const checkedDay = new Date(CHECKED).toLocaleString('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
}) + ' UTC';

const CATEGORIES = [...new Set(deals.map((d) => d.category))].sort();
const STORES = [...new Set(deals.map((d) => d.store))].sort();
const SORTS = [
  ['discount', 'Biggest discount'],
  ['saving', 'Biggest saving ($)'],
  ['price', 'Lowest price'],
  ['newlow', 'New lows first'],
];

function stats() {
  const total = deals.length;
  const stores = STORES.length;
  const cats = CATEGORIES.length;
  const avg = Math.round(
    (deals.reduce((a, d) => a + (1 - d.price / d.was), 0) / total) * 100,
  );
  const lows = deals.filter((d) => d.verdict === 'new-low').length;
  const saved = deals.reduce((a, d) => a + save(d), 0);
  const biggest = Math.max(...deals.map(pct));
  return { total, stores, cats, avg, lows, saved, biggest };
}

function verdictChip(d) {
  return d.verdict === 'new-low'
    ? '<span class="verdict new-low">NEW LOW</span>'
    : '<span class="verdict strong">STRONG PRICE</span>';
}

function card(d) {
  return `<article class="card">
  <p class="meta"><span class="store">${escape(d.store)}</span><span class="cat">${escape(d.category)}</span></p>
  <h3><a href="#/deal/${encodeURIComponent(d.id)}">${escape(d.title)}</a></h3>
  <p class="price">${usd(d.price)} <s>${usd(d.was)}</s> <span class="off">${pct(d)}% off</span></p>
  <p class="save">You save ${usd(save(d))} ${verdictChip(d)}</p>
  <p class="checked">Checked ${checkedDay}</p>
  <p><a class="go" href="${escape(d.url)}" rel="noopener">View at ${escape(d.store)} &rarr;</a></p>
</article>`;
}

function readState() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const params = new URLSearchParams(query ?? '');
  return {
    deal: path.startsWith('deal/') ? decodeURIComponent(path.slice(5)) : null,
    q: params.get('q') ?? '',
    cat: params.get('cat') ?? 'All',
    store: params.get('store') ?? 'All',
    min: Number(params.get('min') ?? 0),
    sort: params.get('sort') ?? 'discount',
  };
}

function writeState(s) {
  const params = new URLSearchParams();
  if (s.q) params.set('q', s.q);
  if (s.cat !== 'All') params.set('cat', s.cat);
  if (s.store !== 'All') params.set('store', s.store);
  if (s.min > 0) params.set('min', String(s.min));
  if (s.sort !== 'discount') params.set('sort', s.sort);
  const query = params.toString();
  history.replaceState(null, '', '#/' + (query ? '?' + query : ''));
}

function filtered(s) {
  const q = s.q.trim().toLowerCase();
  let list = deals.filter(
    (d) =>
      (s.cat === 'All' || d.category === s.cat) &&
      (s.store === 'All' || d.store === s.store) &&
      pct(d) >= s.min &&
      (q === '' ||
        `${d.title} ${d.store} ${d.category}`.toLowerCase().includes(q)),
  );
  const by = {
    discount: (a, b) => pct(b) - pct(a) || save(b) - save(a),
    saving: (a, b) => save(b) - save(a) || pct(b) - pct(a),
    price: (a, b) => a.price - b.price || pct(b) - pct(a),
    newlow: (a, b) =>
      (b.verdict === 'new-low') - (a.verdict === 'new-low') ||
      pct(b) - pct(a),
  };
  return list.sort(by[s.sort] ?? by.discount);
}

function controls(s) {
  const pills = ['All', ...CATEGORIES]
    .map(
      (c) =>
        `<button type="button" class="pill${c === s.cat ? ' on' : ''}" data-cat="${escape(c)}">${escape(c)}</button>`,
    )
    .join('');
  const storeOptions = ['All', ...STORES]
    .map(
      (st) =>
        `<option value="${escape(st)}"${st === s.store ? ' selected' : ''}>${escape(st)}</option>`,
    )
    .join('');
  const minOptions = [0, 20, 40, 60]
    .map(
      (m) =>
        `<option value="${m}"${m === s.min ? ' selected' : ''}>${m === 0 ? 'Any discount' : m + '% off or more'}</option>`,
    )
    .join('');
  const sortOptions = SORTS.map(
    ([v, label]) =>
      `<option value="${v}"${v === s.sort ? ' selected' : ''}>${label}</option>`,
  ).join('');
  return `<section class="controls" aria-label="Search and filters">
  <label class="search">Search deals
    <input type="search" id="q" value="${escape(s.q)}" placeholder="Try 'AirPods' or 'LEGO'" autocomplete="off">
  </label>
  <div class="pills" role="group" aria-label="Category">${pills}</div>
  <div class="filters">
    <label>Store <select id="store">${storeOptions}</select></label>
    <label>Min. discount <select id="min">${minOptions}</select></label>
    <label>Sort by <select id="sort">${sortOptions}</select></label>
  </div>
</section>`;
}

function listPage(s) {
  const st = stats();
  const list = filtered(s);
  const rows = list.map(card).join('');
  return `<section class="stats" aria-label="Board totals">
  <div><strong>${st.total}</strong><span>verified deals</span></div>
  <div><strong>${st.stores}</strong><span>stores</span></div>
  <div><strong>${st.cats}</strong><span>categories</span></div>
  <div><strong>${st.avg}%</strong><span>average discount</span></div>
  <div><strong>${st.lows}</strong><span>new lows</span></div>
  <div><strong>${usd(st.saved)}</strong><span>total savings</span></div>
  <div><strong>${st.biggest}%</strong><span>biggest discount</span></div>
</section>
<p class="method">Every price was read in a deals source on 28 Nov 2026. Prices can
change fast on Black Friday — the store's page is the final word.</p>
${controls(s)}
<p class="count">${list.length} deal${list.length === 1 ? '' : 's'} shown</p>
${list.length === 0 ? '<p class="empty">No deals match. Try a different search or filter.</p>' : `<div class="grid">${rows}</div>`}`;
}

function dealPage(d) {
  const others =
    d.group != null
      ? deals.filter((o) => o.group === d.group && o.id !== d.id)
      : [];
  const compare =
    others.length === 0
      ? ''
      : `<section class="compare"><h2>Same product, another store</h2>
  ${others
    .map(
      (o) => `<p><a href="#/deal/${encodeURIComponent(o.id)}">${escape(o.title)}</a><br>
  <strong>${escape(o.store)}: ${usd(o.price)}</strong> <s>${usd(o.was)}</s> (${pct(o)}% off)
  — <a href="${escape(o.url)}" rel="noopener">view at ${escape(o.store)}</a></p>`,
    )
    .join('')}</section>`;
  return `<p><a href="#/">&larr; All deals</a></p>
<article class="detail">
  <p class="meta"><span class="store">${escape(d.store)}</span><span class="cat">${escape(d.category)}</span></p>
  <h1>${escape(d.title)}</h1>
  <p class="price big">${usd(d.price)} <s>${usd(d.was)}</s> <span class="off">${pct(d)}% off</span></p>
  <p class="save">You save ${usd(save(d))} ${verdictChip(d)}</p>
  <dl>
    <dt>Store</dt><dd>${escape(d.store)}</dd>
    <dt>Category</dt><dd>${escape(d.category)}</dd>
    <dt>Price checked</dt><dd>${checkedDay}</dd>
    <dt>Read in</dt><dd>${escape(d.source)}</dd>
    <dt>Is it really a deal?</dt><dd>${escape(d.evidence)}</dd>
  </dl>
  ${d.note != null ? `<p class="note">${escape(d.note)}</p>` : ''}
  <p><a class="go big" href="${escape(d.url)}" rel="noopener">View it at ${escape(d.store)} &rarr;</a></p>
</article>
${compare}`;
}

function missing() {
  return `<h1>Not found</h1>
<p>There is no deal at this address. <a href="#/">See all deals</a>.</p>`;
}

function render() {
  window.__shotReady = false;
  const s = readState();
  if (s.deal != null) {
    const found = deals.find((d) => d.id === s.deal);
    document.title = `${found ? found.title : 'Not found'} | Deal Beacon`;
    app.innerHTML = found ? dealPage(found) : missing();
  } else {
    document.title = 'Deal Beacon — Black Friday 2026';
    app.innerHTML = listPage(s);
    const q = app.querySelector('#q');
    const store = app.querySelector('#store');
    const min = app.querySelector('#min');
    const sort = app.querySelector('#sort');
    const update = () => {
      s.q = q.value;
      s.store = store.value;
      s.min = Number(min.value);
      s.sort = sort.value;
      writeState(s);
      render();
    };
    q.addEventListener('input', () => {
      s.q = q.value;
      writeState(s);
      const list = filtered(s);
      const count = app.querySelector('.count');
      const grid = app.querySelector('.grid');
      const empty = app.querySelector('.empty');
      if (count != null) {
        count.textContent = `${list.length} deal${list.length === 1 ? '' : 's'} shown`;
      }
      if (list.length === 0) {
        if (grid != null) grid.outerHTML = '<p class="empty">No deals match. Try a different search or filter.</p>';
      } else {
        const html = `<div class="grid">${list.map(card).join('')}</div>`;
        if (grid != null) grid.outerHTML = html;
        else if (empty != null) empty.outerHTML = html;
      }
    });
    store.addEventListener('change', update);
    min.addEventListener('change', update);
    sort.addEventListener('change', update);
    app.querySelectorAll('.pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        s.cat = pill.dataset.cat;
        writeState(s);
        render();
      });
    });
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

window.addEventListener('hashchange', render);
render();
