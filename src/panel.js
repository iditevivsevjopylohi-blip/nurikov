// Builds the inside of an open folder from content.js. Text is always inserted as
// text (never as HTML), so nothing in content.js can break the page.

const ICONS = {
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".5"/>',
  x: '<path d="M4.5 4.5h4.2l10.8 15h-4.2z"/><path d="M19.3 4.5l-6.1 6.8M4.7 19.5l6.1-6.8"/>',
  telegram: '<path d="M20.5 4.5L3.5 11.2l5.4 1.9 1.9 6.1 3.1-3.5 4.7 3.5z"/><path d="M8.9 13.1l8.7-6-7 7.6"/>',
  tiktok: '<path d="M13.5 4v10.6a3.6 3.6 0 1 1-3.6-3.6"/><path d="M13.5 4c.4 2.6 2.3 4.4 5 4.6"/>',
  youtube: '<rect x="3" y="6" width="18" height="12" rx="3.5"/><path d="M10.5 9.6v4.8l4.1-2.4z"/>',
  email: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>',
  website: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.6 5.4 3.6 8.5s-1.2 6-3.6 8.5c-2.4-2.5-3.6-5.4-3.6-8.5S9.6 6 12 3.5z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  arrow: '<path d="M7.5 16.5l9-9M9.5 7.5h7v7"/>',
};

function icon(name) {
  const span = document.createElement('span');
  span.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.link}</svg>`;
  return span.firstChild;
}

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false && kid !== '') el.append(kid);
  return el;
}

// only allow ordinary links (no javascript: urls)
function safeUrl(u) {
  u = String(u || '').trim();
  return /^(https?:|mailto:|tg:|#|\/|\.\/)/i.test(u) || /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u) ? u : '#';
}
const isExternal = u => /^https?:/i.test(u);
const empty = () => h('p', { class: 'empty', text: 'Nothing here yet.' });
const has = v => (Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== '');

function links(data) {
  const items = (data.items || []).filter(it => has(it.name) || has(it.url));
  if (!items.length) return empty();
  return h('ul', { class: 'link-list' }, items.map(it => {
    const url = safeUrl(it.url);
    return h('li', null, h('a', {
      class: 'link-row', href: url,
      target: isExternal(url) ? '_blank' : null,
      rel: isExternal(url) ? 'noopener noreferrer' : null,
    },
    h('span', { class: 'link-icon' }, icon(it.icon)),
    h('span', { class: 'link-text' },
      h('span', { class: 'link-name', text: it.name || url }),
      has(it.handle) && h('span', { class: 'link-handle', text: it.handle })),
    h('span', { class: 'link-arrow' }, icon('arrow'))));
  }));
}

function about(data) {
  const facts = (data.facts || []).filter(f => has(f.label) || has(f.value));
  const hasAvatar = data.avatar !== null && data.avatar !== undefined;
  if (!has(data.bio) && !facts.length && !has(data.avatar)) {
    return hasAvatar ? h('div', { class: 'about-top' }, avatar(data), empty()) : empty();
  }
  return h('div', null,
    h('div', { class: 'about-top' },
      hasAvatar && avatar(data),
      has(data.bio) ? h('p', { class: 'bio', text: data.bio }) : empty()),
    facts.length > 0 && h('dl', { class: 'facts' },
      facts.map(f => [h('dt', { text: f.label }), h('dd', { text: f.value })])));
}
function avatar(data) {
  return h('figure', { class: 'avatar' + (has(data.avatar) ? '' : ' avatar-empty') },
    has(data.avatar)
      ? h('img', { src: data.avatar, alt: 'Avatar', width: 96, height: 96, loading: 'lazy', decoding: 'async' })
      : h('span', { class: 'sr-only', text: 'Avatar slot' }));
}

function dni(data) {
  const items = (data.items || []).filter(has);
  if (!items.length && !has(data.intro)) return empty();
  return h('div', null,
    has(data.intro) && h('p', { class: 'intro', text: data.intro }),
    items.length > 0 && h('ul', { class: 'dash-list' }, items.map(t => h('li', { text: t }))));
}

function commissions(data) {
  const prices = (data.prices || []).filter(p => has(p.type) || has(p.price));
  const terms = (data.terms || []).filter(has);
  const c = data.contact || {};
  const status = String(data.status || '').toLowerCase();
  const anyContact = has(c.email) || has(c.formUrl) || has(c.note);
  if (!status && !prices.length && !terms.length && !anyContact) return empty();
  return h('div', null,
    (status === 'open' || status === 'closed') &&
      h('p', { class: 'badge badge-' + status },
        h('span', { class: 'sr-only', text: 'Commissions are ' }), status.toUpperCase()),
    prices.length > 0 && [
      h('h3', { class: 'section-title', text: 'Prices' }),
      h('table', { class: 'prices' },
        h('caption', { class: 'sr-only', text: 'Commission prices' }),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col', text: 'Type' }),
          h('th', { scope: 'col', text: 'Description' }),
          h('th', { scope: 'col', class: 'price', text: 'Price' }))),
        h('tbody', null, prices.map(p => h('tr', null,
          h('td', { class: 'type', text: p.type }),
          h('td', { class: 'desc', text: p.description || '' }),
          h('td', { class: 'price', text: p.price || '' }))))),
    ],
    terms.length > 0 && [
      h('h3', { class: 'section-title', text: 'Terms' }),
      h('ul', { class: 'dash-list' }, terms.map(t => h('li', { text: t }))),
    ],
    anyContact && [
      h('h3', { class: 'section-title', text: 'Contact' }),
      h('div', { class: 'contact' },
        has(c.email) && h('p', null, h('span', { class: 'muted', text: 'Email: ' }), h('span', { class: 'email', text: c.email })),
        has(c.formUrl) && h('p', null, h('a', {
          class: 'button-link', href: safeUrl(c.formUrl),
          target: isExternal(c.formUrl) ? '_blank' : null,
          rel: isExternal(c.formUrl) ? 'noopener noreferrer' : null,
        }, c.formLabel || 'Request form', icon('arrow'))),
        has(c.note) && h('p', { class: 'muted', text: c.note })),
    ]);
}

const RENDER = { links, about, dni, commissions };

export function renderSection(id, data) {
  const frag = document.createDocumentFragment();
  frag.append(RENDER[id](data || {}));
  return frag;
}
