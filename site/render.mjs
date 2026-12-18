// Renders the Aureum marketing site (75 localized pages + privacy page) from the content modules.
// Design source: Figma "AUREUM INSTAGRAM" › Site / páginas atualizadas / GPT.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { icon } from './icons.mjs';
import pt from './content/pt.mjs';
import en from './content/en.mjs';
import es from './content/es.mjs';
import fr from './content/fr.mjs';
import de from './content/de.mjs';

export const SITE_ORIGIN = 'https://aureumassessoria.com.br';

// Brand marks are drawn as inline vectors (not <img>) so the browser renders the outlines directly at any size
// and position: no resampling of a pre-rasterised bitmap, no clipped antialiasing at the edges.
const LOGO_SPRITE = '/assets/brand/aureum-logo.svg';
const LOGO_VIEWBOX = '0 0 763.643 185.638';
const logo = (className, width, label = '') => {
  const height = Math.round((width * 185.638) / 763.643);
  const a11y = label ? `role="img" aria-label="${attr(label)}"` : 'aria-hidden="true"';
  return `<svg class="brand-logo ${className}" viewBox="${LOGO_VIEWBOX}" width="${width}" height="${height}" ${a11y} focusable="false"><use href="${LOGO_SPRITE}#aureum-reduzida"></use></svg>`;
};
// The animated hero mark is inlined with namespaced ids, classes and keyframes so it cannot collide with page CSS.
const HERO_MARK_SOURCE = await readFile(new URL('../public/assets/brand/aureum-motion-branco.svg', import.meta.url), 'utf8');
const heroMark = (label) => HERO_MARK_SOURCE
  .replace(/<\?xml[^>]*>\s*/, '')
  .replace(/<title[^>]*>[\s\S]*?<\/title>\s*/, '')
  .replace(/<svg [^>]*>/, `<svg class="hero__mark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 763.643 524.343" width="395" height="271" role="img" aria-label="${attr(label)}" focusable="false">`)
  .replace(/id="horizon"/g, 'id="aureum-mark-horizon"').replace(/url\(#horizon\)/g, 'url(#aureum-mark-horizon)')
  .replace(/\.(sun|word|signature)\b/g, '.aureum-mark-$1').replace(/class="(sun|word|signature)"/g, 'class="aureum-mark-$1"')
  .replace(/\b(sunrise|rise|appear)\b/g, 'aureum-mark-$1')
  .trim();
export const LOCALES = { pt, en, es, fr, de };
export const LOCALE_CODES = ['pt', 'en', 'es', 'fr', 'de'];
export const COUNTRY_SLUGS = ['portugal', 'canada', 'londres', 'irlanda', 'espanha', 'australia', 'alemanha', 'franca', 'brasil'];
export const SERVICE_SLUGS = ['vistos', 'cidadania', 'passaporte-e-documentos', 'intercambio', 'viagens-internacionais'];
export const WHATSAPP_NUMBER = '5511921723666';
export const INSTAGRAM_URL = 'https://www.instagram.com/aureum.assessoria/';

const FLAGS = { portugal: 'pt', canada: 'ca', londres: 'gb', irlanda: 'ie', espanha: 'es', australia: 'au', alemanha: 'de', franca: 'fr', brasil: 'br' };
// Destination photography already in the repository (alt text lives in the content modules).
const PHOTOS = {
  portugal: { hero: 'portugal-03', card: 'portugal-02', request: 'portugal-01' },
  canada: { hero: 'canada-03', card: 'canada-04', request: 'canada-02' },
  londres: { hero: 'londres-hd-2560', card: 'londres-hd-2560', request: 'londres-hd-2560' },
  irlanda: { hero: 'irlanda-01', card: 'irlanda-03', request: 'irlanda-02' },
  espanha: { hero: 'espanha-01', card: 'espanha-01', request: 'espanha-01' },
  australia: { hero: 'australia-01', card: 'australia-02', request: 'australia-01' },
  alemanha: { hero: 'alemanha-01', card: 'alemanha-02', request: 'alemanha-02' },
  franca: { hero: 'franca-05', card: 'franca-01', request: 'franca-02' },
  brasil: { hero: 'brasil-04', card: 'brasil-04', request: 'brasil-03' },
};
const SERVICE_PHOTOS = {
  vistos: { stem: 'vistos-6ebed6b9', widths: [720, 1440, 2160], ratio: 1.5 },
  cidadania: { stem: 'cidadania-a628ae67', widths: [960, 1920, 2880], ratio: 0.6667 },
  'passaporte-e-documentos': { stem: 'passaporte-documentos-6183616b', widths: [720, 1440, 2160], ratio: 1.5 },
  intercambio: { stem: 'intercambio-65e0c973', widths: [720, 1440, 2160], ratio: 1.36 },
  'viagens-internacionais': { stem: 'viagens-internacionais-451d389a', widths: [720, 1440, 2160], ratio: 1.42 },
};
const SERVICE_ICONS = { vistos: 'vistos', cidadania: 'cidadania' };

// ---------- helpers ----------
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// *italic accent* and \n line breaks (headings only).
export function rich(text, { breaks = true } = {}) {
  let html = escapeHtml(text).replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = breaks ? html.replace(/\n/g, ' <br class="br-wide">') : html.replace(/\n/g, ' ');
  return html;
}
export const plain = (text) => escapeHtml(String(text ?? '').replace(/\*/g, '')).replace(/\s*\n\s*/g, ' <br class="br-wide">');
const attr = (value) => escapeHtml(String(value ?? '').replace(/\*/g, '').replace(/\s*\n\s*/g, ' '));

export const homePath = (code) => (code === 'pt' ? '/' : `/${code}/`);
export const destinationPath = (code, slug) => `${homePath(code)}destinos/${slug}/`;
export const servicePath = (code, slug) => `${homePath(code)}servicos/${slug}/`;
export const PRIVACY_PATH = '/privacidade.html';
const privacyAnchor = { pt: 'contato', en: 'privacy-en', es: 'contacto', fr: 'contact', de: 'kontakt' };

function photo(stem, { alt = '', sizes = '100vw', className = '', eager = false, width = 1920, height = 1280 } = {}) {
  const small = `/assets/photos/${stem}-960.webp`;
  const large = `/assets/photos/${stem}.webp`;
  return `<img class="${className}" src="${large}" srcset="${small} 960w, ${large} ${width}w" sizes="${sizes}" alt="${attr(alt)}" width="${width}" height="${height}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
}
function servicePhoto(slug, { alt = '', sizes = '50vw', className = '', eager = false } = {}) {
  const s = SERVICE_PHOTOS[slug];
  const [a, b, c] = s.widths;
  const src = (w) => `/assets/photos/services/${s.stem}-${w}.webp`;
  const height = Math.round(b / s.ratio);
  return `<img class="${className}" src="${src(b)}" srcset="${src(a)} ${a}w, ${src(b)} ${b}w, ${src(c)} ${c}w" sizes="${sizes}" alt="${attr(alt)}" width="${b}" height="${height}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
}
function passportsPhoto({ alt = '', className = '', sizes = '100vw' } = {}) {
  return `<img class="${className}" src="/assets/photos/site/passaportes-embarque-1440.webp" srcset="/assets/photos/site/passaportes-embarque-960.webp 960w, /assets/photos/site/passaportes-embarque-1440.webp 1440w" sizes="${sizes}" alt="${attr(alt)}" width="1440" height="940" loading="lazy" decoding="async">`;
}
const flag = (slug, size = 26) => `<img class="flag" src="/assets/flags/${FLAGS[slug]}.svg" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`;
const arrow = (className = 'i i--arrow') => icon('seta', className);

function button(href, label, variant = 'primary', { arrowIcon = true, attrs = '' } = {}) {
  return `<a class="btn btn--${variant}" href="${attr(href)}"${attrs}><span>${escapeHtml(label)}</span>${arrowIcon ? arrow() : ''}</a>`;
}
const textLink = (href, label, attrs = '') => `<a class="text-link" href="${attr(href)}"${attrs}><span>${escapeHtml(label)}</span>${arrow()}</a>`;
const eyebrow = (text) => `<p class="eyebrow">${escapeHtml(text)}</p>`;

function sectionHead({ eyebrow: eb, title, text, id, level = 2, className = '' }) {
  return `<header class="section-head ${className}">${eb ? eyebrow(eb) : ''}<h${level} class="section-title"${id ? ` id="${id}"` : ''}>${rich(title)}</h${level}>${text ? `<p class="section-text">${plain(text)}</p>` : ''}</header>`;
}

function waLink(message) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

// ---------- context ----------
function context(code, route) {
  const t = LOCALES[code];
  const home = homePath(code);
  const onHome = route.kind === 'home';
  const anchor = (id) => (onHome ? `#${id}` : `${home}#${id}`);
  const alternates = Object.fromEntries(LOCALE_CODES.map((c) => [c, routePath(c, route)]));
  return { code, t, home, onHome, anchor, route, alternates };
}
export function routePath(code, route) {
  if (route.kind === 'home') return homePath(code);
  if (route.kind === 'destination') return destinationPath(code, route.slug);
  if (route.kind === 'service') return servicePath(code, route.slug);
  return PRIVACY_PATH;
}

// ---------- header, menus and footer ----------
function navPanels(ctx) {
  const { t, code } = ctx;
  const destinations = COUNTRY_SLUGS.map((slug) => `<li><a href="${destinationPath(code, slug)}">${flag(slug, 22)}<span>${escapeHtml(t.countries[slug].name)}</span>${arrow()}</a></li>`).join('');
  const services = SERVICE_SLUGS.map((slug) => `<li><a href="${servicePath(code, slug)}"><span>${escapeHtml(t.services[slug].name)}</span>${arrow()}</a></li>`).join('');
  const panel = (id, title, list, cls) => `<div class="nav-panel nav-panel--${cls}" id="${id}" hidden><div class="nav-panel__head"><p class="nav-panel__title">${escapeHtml(title)}</p><button class="icon-button nav-panel__close" type="button" data-close-panel aria-label="${attr(t.ui.close)}">${icon('fechar')}</button></div><ul class="nav-panel__list">${list}</ul></div>`;
  return {
    destinations: panel('panel-destinos', t.ui.nav.destinos, destinations, 'destinations'),
    services: panel('panel-servicos', t.ui.nav.servicos, services, 'services'),
  };
}

function languageSwitcher(ctx, id) {
  const { t, code, alternates } = ctx;
  const items = LOCALE_CODES.map((c) => `<li><a href="${alternates[c]}" hreflang="${LOCALES[c].lang}" lang="${LOCALES[c].lang}"${c === code ? ' aria-current="true"' : ''}><span class="lang__code">${c.toUpperCase()}</span><span>${escapeHtml(t.languages[c])}</span></a></li>`).join('');
  return `<div class="lang"><button class="lang__toggle" type="button" aria-expanded="false" aria-controls="${id}" aria-label="${attr(t.ui.language)}: ${attr(t.languages[code])}">${icon('idioma', 'i i--lang')}<span>${code.toUpperCase()}</span>${icon('chevron', 'i i--chevron')}</button><ul class="lang__panel" id="${id}" hidden>${items}</ul></div>`;
}

function header(ctx) {
  const { t, home, anchor, onHome } = ctx;
  const panels = navPanels(ctx);
  const ctaHref = ctx.route.requestAnchor ? `#${ctx.route.requestAnchor}` : anchor('contato');
  return `<header class="site-header${onHome ? ' site-header--home' : ''}" data-site-header>
<div class="site-header__bar">
<a class="site-header__logo" href="${onHome ? '#topo' : home}" aria-label="${attr(t.ui.homeLink)}">${logo('site-header__mark', 156)}</a>
<nav class="site-nav" aria-label="${attr(t.ui.mainNav)}"><ul class="site-nav__list">
<li class="site-nav__item"><button class="site-nav__link" type="button" aria-expanded="false" aria-controls="panel-destinos">${escapeHtml(t.ui.nav.destinos)}${icon('chevron', 'i i--chevron')}</button>${panels.destinations}</li>
<li class="site-nav__item"><button class="site-nav__link" type="button" aria-expanded="false" aria-controls="panel-servicos">${escapeHtml(t.ui.nav.servicos)}${icon('chevron', 'i i--chevron')}</button>${panels.services}</li>
<li class="site-nav__item"><a class="site-nav__link" href="${anchor('sobre')}">${escapeHtml(t.ui.nav.sobre)}</a></li>
<li class="site-nav__item"><a class="site-nav__link" href="${anchor('como-funciona')}">${escapeHtml(t.ui.nav.como)}</a></li>
<li class="site-nav__item"><a class="site-nav__link" href="${anchor('contato')}">${escapeHtml(t.ui.nav.contato)}</a></li>
</ul></nav>
<div class="site-header__actions">${languageSwitcher(ctx, 'lang-panel')}<a class="btn btn--white btn--sm site-header__cta" href="${ctaHref}"><span>${escapeHtml(t.ui.cta)}</span></a><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-menu" aria-label="${attr(t.ui.openMenu)}" data-label-open="${attr(t.ui.openMenu)}" data-label-close="${attr(t.ui.closeMenu)}">${icon('menu')}</button></div>
</div>
</header>
${mobileMenu(ctx)}`;
}

function mobileMenu(ctx) {
  const { t, code, home, anchor, alternates } = ctx;
  const row = (href, label) => `<li><a class="mobile-menu__link" href="${href}"><span>${escapeHtml(label)}</span>${arrow()}</a></li>`;
  const group = (label, items) => `<li><details class="mobile-menu__group"><summary class="mobile-menu__link"><span>${escapeHtml(label)}</span>${icon('chevron', 'i i--chevron')}</summary><ul>${items}</ul></details></li>`;
  const destinations = COUNTRY_SLUGS.map((slug) => `<li><a href="${destinationPath(code, slug)}">${flag(slug, 22)}<span>${escapeHtml(t.countries[slug].name)}</span></a></li>`).join('');
  const services = SERVICE_SLUGS.map((slug) => `<li><a href="${servicePath(code, slug)}"><span>${escapeHtml(t.services[slug].name)}</span></a></li>`).join('');
  const langs = LOCALE_CODES.map((c) => `<a href="${alternates[c]}" hreflang="${LOCALES[c].lang}" lang="${LOCALES[c].lang}"${c === code ? ' aria-current="true"' : ''}>${c.toUpperCase()}</a>`).join('');
  return `<div class="mobile-menu" id="mobile-menu" hidden data-mobile-menu>
<div class="mobile-menu__backdrop" data-close-menu></div>
<div class="mobile-menu__card" role="dialog" aria-modal="true" aria-label="${attr(t.ui.mainNav)}">
<div class="mobile-menu__top"><a href="${home}" aria-label="${attr(t.ui.homeLink)}">${logo('mobile-menu__mark', 124)}</a><nav class="mobile-menu__langs" aria-label="${attr(t.ui.language)}">${langs}</nav><button class="icon-button" type="button" data-close-menu aria-label="${attr(t.ui.closeMenu)}">${icon('fechar')}</button></div>
<ul class="mobile-menu__list">
${row(home, t.ui.nav.inicio)}
${group(t.ui.nav.destinos, destinations)}
${group(t.ui.nav.servicos, services)}
${row(anchor('sobre'), t.ui.nav.sobre)}
${row(anchor('como-funciona'), t.ui.nav.como)}
${row(PRIVACY_PATH, t.ui.nav.privacidade)}
${row(anchor('contato'), t.ui.nav.contato)}
</ul>
<button class="btn btn--primary btn--block" type="button" data-whatsapp><span>${escapeHtml(t.ui.talk)}</span>${arrow()}</button>
</div>
</div>`;
}

function footer(ctx) {
  const { t, code, anchor } = ctx;
  const f = t.footer;
  const list = (items) => `<ul>${items.map(([href, label]) => `<li><a href="${href}">${escapeHtml(label)}</a></li>`).join('')}</ul>`;
  const firstDestinations = COUNTRY_SLUGS.slice(0, 5).map((s) => [destinationPath(code, s), t.countries[s].name]);
  const otherDestinations = COUNTRY_SLUGS.slice(5).map((s) => [destinationPath(code, s), t.countries[s].name]);
  const ctaHref = ctx.route.requestAnchor ? `#${ctx.route.requestAnchor}` : anchor('contato');
  return `<footer class="site-footer">
<div class="container">
<div class="site-footer__cta">
<div>${eyebrow(f.eyebrow)}<p class="site-footer__title">${rich(f.title)}</p></div>
${button(ctaHref, t.ui.cta, 'light')}
</div>
<div class="site-footer__main">
<div class="site-footer__brand">${logo('site-footer__mark', 200, 'Aureum — assessoria internacional')}<p>${plain(f.about)}</p><a class="f-social-link" href="${INSTAGRAM_URL}" target="_blank" rel="noopener noreferrer" aria-label="${attr(f.instagram)}">${icon('instagram')}</a></div>
<div class="site-footer__col site-footer__col--destinations"><p class="eyebrow">${escapeHtml(f.columns.destinos)}</p><div class="site-footer__lists">${list(firstDestinations)}${list(otherDestinations)}</div></div>
<div class="site-footer__col"><p class="eyebrow">${escapeHtml(f.columns.servicos)}</p>${list(SERVICE_SLUGS.map((s) => [servicePath(code, s), t.services[s].name]))}</div>
<div class="site-footer__col site-footer__col--institutional"><div class="site-footer__group"><p class="eyebrow">${escapeHtml(f.columns.aureum)}</p>${list([[anchor('sobre'), f.links.sobre], [anchor('como-funciona'), f.links.como], [anchor('duvidas'), f.links.duvidas]])}</div><div class="site-footer__group"><p class="eyebrow">${escapeHtml(f.columns.atendimento)}</p>${list([[ctaHref, f.links.analise], [anchor('primeiro-contato'), f.links.primeiro]])}</div></div>
</div>
<div class="site-footer__legal"><p>${escapeHtml(f.rights)}</p><a href="${PRIVACY_PATH}">${escapeHtml(f.privacy)}</a></div>
<p class="site-footer__disclaimer">${plain(f.disclaimer)}</p>
</div>
</footer>`;
}

function whatsappPanel(ctx) {
  const w = ctx.t.whatsapp;
  return `<button class="whatsapp-fab" type="button" data-whatsapp aria-label="${attr(ctx.t.ui.whatsappFab)}">${icon('whatsapp')}</button>
<div class="whatsapp-panel" id="whatsapp-panel" role="dialog" aria-modal="false" aria-labelledby="whatsapp-title" hidden data-whatsapp-panel data-default-message="${attr(w.message)}">
<div class="whatsapp-panel__head"><p class="eyebrow">${escapeHtml(w.eyebrow)}</p><button class="icon-button" type="button" data-close-whatsapp aria-label="${attr(ctx.t.ui.close)}">${icon('fechar')}</button></div>
<p class="whatsapp-panel__title" id="whatsapp-title">${rich(w.title)}</p>
<p class="whatsapp-panel__text">${plain(w.text)}</p>
<ul class="whatsapp-panel__points">${w.points.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
<a class="btn btn--primary btn--block" href="${waLink(w.message)}" target="_blank" rel="noopener noreferrer" data-whatsapp-link>${icon('whatsapp')}<span>${escapeHtml(w.button)}</span></a>
<p class="whatsapp-panel__note">${escapeHtml(w.note)}</p>
</div>`;
}

function layout(ctx, { title, description, body, bodyClass = '', image }) {
  const { t, code, alternates } = ctx;
  const alt = LOCALE_CODES.map((c) => `<link rel="alternate" hreflang="${LOCALES[c].lang}" href="${SITE_ORIGIN}${alternates[c]}">`).join('\n');
  const ogImage = image ? `${SITE_ORIGIN}${image}` : `${SITE_ORIGIN}/assets/hero-tower-bridge-poster.jpg`;
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${attr(description)}">
<meta name="robots" content="index,follow">
<meta name="theme-color" content="#0c231c">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Aureum">
<meta property="og:locale" content="${t.ogLocale}">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(description)}">
<meta property="og:image" content="${ogImage}">
${ctx.route.kind === 'privacy' ? '' : `${alt}\n<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${alternates.pt}">`}
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" type="image/svg+xml" href="/assets/brand/favicon-aureum.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/lora-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/aureum-refined-inter-400.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="/assets/css/aureum-site.css">
</head>
<body class="${bodyClass}" data-locale="${code}">
<a class="skip-link" href="#conteudo">${escapeHtml(t.ui.skip)}</a>
${header(ctx)}
<main id="conteudo" tabindex="-1">
${body}
</main>
${footer(ctx)}
${whatsappPanel(ctx)}
<script defer src="/assets/js/aureum-site.js"></script>
</body>
</html>
`;
}

// ---------- shared blocks ----------
function faqList(ctx, keys, { openFirst = true } = {}) {
  const items = keys.map((key, index) => {
    const [q, a] = ctx.t.faq[key];
    return `<details class="faq__item"${openFirst && index === 0 ? ' open' : ''}><summary><span>${escapeHtml(q)}</span>${icon('mais', 'i i--plus')}${icon('menos', 'i i--minus')}</summary><p>${plain(a)}</p></details>`;
  }).join('');
  return `<div class="faq__list">${items}</div>`;
}

function faqSection(ctx, { id, eyebrowText, title, keys, tone = 'cream' }) {
  const { t, anchor } = ctx;
  return `<section class="section section--${tone} faq" id="${id}" aria-labelledby="${id}-title">
<div class="container faq__grid">
<div class="faq__intro">${eyebrow(eyebrowText)}<h2 class="section-title" id="${id}-title">${rich(title)}</h2><div class="faq__more"><p>${escapeHtml(t.common.faq.more)}</p>${textLink('#', t.ui.talkShort, ' data-whatsapp')}</div></div>
${faqList(ctx, keys)}
</div>
</section>`;
}

function infoPoints(points, tone) {
  return `<ul class="info-points info-points--${tone}">${points.map(([ic, text]) => `<li>${icon(ic, 'i i--point')}<span>${escapeHtml(text)}</span></li>`).join('')}</ul>`;
}

function countryOptions(ctx, selected = '') {
  return COUNTRY_SLUGS.map((slug) => {
    const name = ctx.t.countries[slug].name;
    const value = LOCALES.pt.countries[slug].name; // values stay in Portuguese for the team inbox
    return `<option value="${attr(value)}"${selected === value ? ' selected' : ''}>${escapeHtml(name)}</option>`;
  }).join('');
}

// Lead form source. scripts/lead-forms.mjs adds the international phone controls, the
// honeypot and the localized consent copy during the build; aureum-lead-form.js submits it.
function leadForm(ctx, { id, title, intro = true, nameLabel, destination = 'select', destinationValue = '', destinationLabel, destinationEmpty, message = true, messageLabel, messagePlaceholder, objective }) {
  const { t } = ctx;
  const f = t.form;
  const dest = destination === 'select'
    ? `<div class="f f--full"><label for="${id}-dest">${escapeHtml(destinationLabel || f.destination)}</label><div class="sel"><select class="dest-select" id="${id}-dest" name="destino"><option value="">${escapeHtml(destinationEmpty || f.destinationEmpty)}</option>${countryOptions(ctx, destinationValue)}</select>${icon('chevron', 'i i--chevron')}</div></div>`
    : destination === 'hidden' ? `<input type="hidden" name="destino" value="${attr(destinationValue)}">` : '';
  const msg = message
    ? `<div class="f f--full"><label for="${id}-msg">${escapeHtml(messageLabel || f.message)}</label><textarea id="${id}-msg" name="mensagem" rows="3" placeholder="${attr(messagePlaceholder || f.messagePlaceholder)}"></textarea></div>`
    : '';
  return `<div class="form-card">
<h3 class="form-card__title">${escapeHtml(title || f.title)}</h3>
<form class="form lead" id="${id}" novalidate>
<p class="f-intro">${escapeHtml(f.intro)}</p>
<input type="hidden" name="objetivo" value="${attr(objective || f.objective)}">
${destination === 'hidden' ? dest : ''}<div class="f"><label for="${id}-name">${escapeHtml(nameLabel || f.name)}</label><input id="${id}-name" name="nome" type="text" autocomplete="name" data-rule="name" minlength="2" required placeholder="${attr(f.namePlaceholder)}"><span class="err">${escapeHtml(f.nameError)}</span></div>
<div class="f"><label for="${id}-email">${escapeHtml(f.email)}</label><input id="${id}-email" name="email" type="email" inputmode="email" autocomplete="email" data-rule="email" placeholder="${attr(f.emailPlaceholder)}"><span class="err">${escapeHtml(f.emailError)}</span></div>
<div class="f f--full"><label for="${id}-phone">${escapeHtml(f.phone)}</label><input id="${id}-phone" name="whatsapp" type="tel" data-rule="phone"><span class="err"></span></div>
${destination === 'select' ? dest : ''}
${msg}
<label class="consent"><input name="consentimento" type="checkbox" data-rule="consent"><span>${escapeHtml(f.consent)}</span></label>
<div class="form__actions"><button class="btn btn--primary" type="submit"><span class="lbl">${escapeHtml(f.submit)}</span>${arrow()}</button><p class="f-note">${escapeHtml(f.note)}</p></div>
</form>
</div>`;
}

function requestSection(ctx, { id = 'solicitar', eyebrowText, title, text, points, form, image }) {
  return `<section class="section section--forest request" id="${id}" aria-labelledby="${id}-title">
<div class="request__media" aria-hidden="true">${image}</div>
<div class="container request__grid">
<div class="request__intro">${eyebrow(eyebrowText)}<h2 class="section-title" id="${id}-title">${rich(title)}</h2><p class="section-text">${plain(text)}</p><hr class="rule rule--gold">${infoPoints(points, 'dark')}</div>
${form}
</div>
</section>`;
}

function howSection(ctx, { steps, limitsTitle, limitsText, id = 'como-funciona-etapas' }) {
  const h = ctx.t.common.how;
  const list = steps.map(([title, text], i) => `<li class="step"><span class="step__number">${String(i + 1).padStart(2, '0')}</span><h3 class="step__title">${rich(title, { breaks: false })}</h3><p>${plain(text)}</p></li>`).join('');
  return `<section class="section section--forest section--map how" id="${id}" aria-labelledby="${id}-title">
<div class="container">
${sectionHead({ eyebrow: h.eyebrow, title: h.title, text: h.text, id: `${id}-title` })}
<ol class="steps steps--3">${list}</ol>
<hr class="rule rule--gold">
<div class="limits"><p class="limits__title">${escapeHtml(limitsTitle || h.limitsTitle)}</p><p class="limits__text">${plain(limitsText || h.limitsText)}</p></div>
</div>
</section>`;
}

function highlights(items) {
  return `<section class="highlights" aria-label="Destaques"><div class="container"><dl class="highlights__list">${items.map(([label, value]) => `<div class="highlight"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl></div></section>`;
}

function aspectsBlock(aspects) {
  return `<ul class="aspects">${aspects.map(([ic, title, text]) => `<li class="aspect">${icon(ic, 'i i--aspect')}<h3>${escapeHtml(title)}</h3><p>${plain(text)}</p></li>`).join('')}</ul>`;
}

function overviewSection({ eyebrowText, title, text, aspects, id = 'visao-geral' }) {
  return `<section class="section section--cream overview" id="${id}" aria-labelledby="${id}-title">
<div class="container overview__grid">
<div class="overview__intro">${eyebrow(eyebrowText)}<h2 class="section-title" id="${id}-title">${rich(title)}</h2><p class="section-text">${plain(text)}</p></div>
${aspectsBlock(aspects)}
</div>
</section>`;
}

function destinationCard(ctx, slug, { size = 'default', headingLevel = 3 } = {}) {
  const c = ctx.t.countries[slug];
  const audience = c.audience ? `<span class="dest-card__tag">${escapeHtml(c.audience)}</span>` : '';
  return `<li class="dest-card dest-card--${size}"><a href="${destinationPath(ctx.code, slug)}">${photo(PHOTOS[slug].card, { alt: c.cardAlt, sizes: '(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw', className: 'dest-card__img' })}${audience}<span class="dest-card__body"><span class="dest-card__country">${flag(slug)}<h${headingLevel} class="dest-card__name">${escapeHtml(c.name)}</h${headingLevel}></span><span class="dest-card__more"><span>${escapeHtml(ctx.t.ui.knowDestination)}</span><span class="round-arrow">${arrow()}</span></span></span></a></li>`;
}

function otherServicesSection(ctx, current) {
  const o = ctx.t.common.otherServices;
  const items = SERVICE_SLUGS.filter((s) => s !== current).map((slug) => {
    const s = ctx.t.services[slug];
    return `<li><a class="service-row" href="${servicePath(ctx.code, slug)}">${servicePhoto(slug, { alt: '', sizes: '126px', className: 'service-row__img' })}<span class="service-row__body"><span class="service-row__name">${escapeHtml(s.name)}</span><span class="service-row__text">${plain(s.short)}</span></span><span class="round-arrow round-arrow--plain">${arrow()}</span></a></li>`;
  }).join('');
  return `<section class="section section--cream others" aria-labelledby="outros-servicos-title">
<div class="container">
<div class="others__head">${sectionHead({ eyebrow: o.eyebrow, title: o.title, id: 'outros-servicos-title' })}${textLink(`${ctx.home}#servicos`, o.all)}</div>
<ul class="service-rows">${items}</ul>
</div>
</section>`;
}

// ---------- pages ----------
function homePage(ctx) {
  const { t, code } = ctx;
  const h = t.home;
  const destCards = COUNTRY_SLUGS.map((slug) => destinationCard(ctx, slug)).join('');
  const serviceList = SERVICE_SLUGS.map((slug, i) => {
    const s = t.services[slug];
    return `<li><a class="service-item${i === 0 ? ' is-active' : ''}" href="${servicePath(code, slug)}" data-service-preview="${slug}"><span class="service-item__thumb" aria-hidden="true">${servicePhoto(slug, { sizes: '72px' })}</span><span class="service-item__body"><span class="service-item__name">${escapeHtml(s.name)}</span><span class="service-item__text">${plain(String(s.short).replace(/\n/g, ' '))}</span></span><span class="round-arrow round-arrow--gold">${arrow()}</span></a></li>`;
  }).join('');
  const servicePhotos = SERVICE_SLUGS.map((slug, i) => `<div class="service-photo${i === 0 ? ' is-active' : ''}" data-service-photo="${slug}">${servicePhoto(slug, { alt: t.services[slug].alt, sizes: '(min-width: 1024px) 520px, 100vw' })}</div>`).join('');
  const steps = h.method.steps.map(([title, text], i) => `<li class="step"><span class="step__number">${String(i + 1).padStart(2, '0')}</span><h3 class="step__title">${rich(title)}</h3><p>${plain(text)}</p></li>`).join('');
  const roles = h.roles.items.map(([who, ic, title, text, bullets], i) => `<li class="role" data-disclosure><button class="role__toggle" type="button" aria-expanded="false" aria-controls="role-${i + 1}" data-disclosure-toggle><span class="eyebrow">${escapeHtml(who)}</span><span class="role__toggle-title">${escapeHtml(title)}</span><span class="sr-only">${escapeHtml(t.ui.openExplanation)}</span>${arrow()}</button><div class="role__head"><p class="eyebrow">${escapeHtml(who)}</p>${icon(ic, 'i i--role')}</div><h3>${escapeHtml(title)}</h3><div class="role__body" id="role-${i + 1}"><p>${plain(text)}</p><ul class="dash-list">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul></div></li>`).join('');
  const moments = h.moment.items.map(([tag, ic, title, text, message]) => `<li class="moment"><div class="moment__head"><p class="eyebrow">${escapeHtml(tag)}</p>${icon(ic, 'i i--role')}</div><h3>${escapeHtml(title)}</h3><p>${plain(text)}</p><button class="text-link" type="button" data-whatsapp data-message="${attr(message)}"><span>${escapeHtml(h.moment.link)}</span>${arrow()}</button></li>`).join('');
  const approach = h.approach.items.map(([ic, title, text]) => `<li class="promise">${icon(ic, 'i i--promise')}<h3>${escapeHtml(title)}</h3><p>${plain(text)}</p></li>`).join('');

  const body = `<section class="hero hero--home" id="topo" aria-labelledby="hero-title">
<video class="hero__video" autoplay muted loop playsinline preload="metadata" poster="/assets/hero-tower-bridge-poster.jpg" aria-hidden="true" data-hero-video><source src="/assets/hero-tower-bridge.mp4" type="video/mp4"></video>
<div class="hero__veil" aria-hidden="true"></div>
<div class="hero__center">
<h1 class="hero__brand" id="hero-title">${heroMark(h.heroTitle)}</h1>
</div>
<a class="hero__scroll" href="#sobre"><span>${escapeHtml(t.ui.scroll)}</span>${icon('chevron', 'i i--chevron')}</a>
</section>

<section class="section section--cream about" id="sobre" aria-labelledby="sobre-title">
<div class="container about__grid">
<div class="about__media">${passportsPhoto({ alt: h.about.imageAlt, className: 'about__img', sizes: '(min-width: 1024px) 522px, 100vw' })}</div>
<div class="about__content">
${eyebrow(h.about.eyebrow)}
<h2 class="section-title" id="sobre-title">${rich(h.about.title)}</h2>
<p class="section-text">${plain(h.about.text)}</p>
<hr class="rule rule--bronze">
<dl class="stats">${h.about.stats.map(([n, label]) => `<div><dt>${escapeHtml(n)}</dt><dd>${escapeHtml(label)}</dd></div>`).join('')}</dl>
<div class="actions">${button('#como-funciona', h.about.primary, 'primary')}${button('#destinos', h.about.secondary, 'outline', { arrowIcon: false })}</div>
</div>
</div>
</section>

<section class="section section--forest section--map approach" id="como-atendemos" aria-labelledby="como-atendemos-title">
<div class="container">
${sectionHead({ eyebrow: h.approach.eyebrow, title: h.approach.title, id: 'como-atendemos-title' })}
<p class="quote-note">${plain(h.approach.note)}</p>
<ul class="promises">${approach}</ul>
<div class="approach__next"><p>${escapeHtml(h.approach.next)}</p>${textLink('#destinos', h.approach.nextLink)}</div>
</div>
</section>

<section class="section section--forest destinations" id="destinos" aria-labelledby="destinos-title">
<div class="container">
<hr class="rule rule--gold rule--top">
${sectionHead({ eyebrow: h.destinations.eyebrow, title: h.destinations.title, text: h.destinations.text, id: 'destinos-title' })}
<ul class="dest-grid" data-collapsible>${destCards}</ul>
<button class="btn btn--outline-light dest-grid__toggle" type="button" aria-expanded="false" data-dest-toggle data-label-more="${attr(t.ui.seeAllDestinations)}" data-label-less="${attr(t.ui.showFewerDestinations)}"><span>${escapeHtml(t.ui.seeAllDestinations)}</span></button>
</div>
</section>

<section class="section section--cream services" id="servicos" aria-labelledby="servicos-title">
<div class="container">
${sectionHead({ eyebrow: h.services.eyebrow, title: h.services.title, text: h.services.text, id: 'servicos-title' })}
<div class="services__grid"><div class="services__photos" aria-hidden="true">${servicePhotos}</div><ul class="service-list">${serviceList}</ul></div>
<div class="services__help"><div><p class="services__help-title">${escapeHtml(h.services.helpTitle)}</p><p>${plain(h.services.helpText)}</p></div><button class="btn btn--outline" type="button" data-whatsapp><span>${escapeHtml(t.ui.talk)}</span>${arrow()}</button></div>
</div>
</section>

<section class="section section--forest section--map method" id="como-funciona" aria-labelledby="como-funciona-title">
<div class="container">
${sectionHead({ eyebrow: h.method.eyebrow, title: h.method.title, text: h.method.text, id: 'como-funciona-title' })}
<ol class="steps steps--5" id="etapas-detalhe">${steps}</ol>
<button class="btn btn--outline-light steps__toggle" type="button" aria-expanded="false" aria-controls="etapas-detalhe" data-steps-toggle data-label-more="${attr(t.ui.stepsMore)}" data-label-less="${attr(t.ui.stepsLess)}"><span>${escapeHtml(t.ui.stepsMore)}</span></button>
<div class="method__cta"><p>${escapeHtml(h.method.free)}</p>${button('#contato', t.ui.cta, 'light')}</div>
</div>
</section>

<section class="section section--cream roles" id="responsabilidades" aria-labelledby="responsabilidades-title">
<div class="container">
${sectionHead({ eyebrow: h.roles.eyebrow, title: h.roles.title, text: h.roles.text, id: 'responsabilidades-title' })}
<ul class="role-grid">${roles}</ul>
<hr class="rule rule--bronze">
<div class="limits limits--light"><p class="limits__title">${escapeHtml(h.roles.limitsTitle)}</p><p class="limits__text">${plain(h.roles.limitsText)}</p></div>
</div>
</section>

${faqSection(ctx, { id: 'duvidas', eyebrowText: h.faq.eyebrow, title: h.faq.title, keys: h.faq.items, tone: 'white' })}

<section class="section section--forest next-step" aria-labelledby="proximo-passo-title">
<div class="next-step__media" aria-hidden="true">${photo('australia-01', { alt: '', sizes: '100vw', width: 1920, height: 926 })}</div>
<div class="container">
${eyebrow(h.nextStep.eyebrow)}<h2 class="section-title" id="proximo-passo-title">${rich(h.nextStep.title)}</h2><p class="section-text">${plain(h.nextStep.text)}</p>
${button('#contato', t.ui.cta, 'light')}
</div>
</section>

<section class="section section--white moments" id="seu-momento" aria-labelledby="seu-momento-title">
<div class="container">
${sectionHead({ eyebrow: h.moment.eyebrow, title: h.moment.title, text: h.moment.text, id: 'seu-momento-title' })}
<ul class="moment-grid">${moments}</ul>
<p class="moments__note">${plain(h.moment.note)}</p>
</div>
</section>

<section class="section section--cream contact" id="contato" aria-labelledby="contato-title">
<div class="container contact__grid">
<div class="contact__intro" id="primeiro-contato">
${eyebrow(h.contact.eyebrow)}<h2 class="section-title" id="contato-title">${rich(h.contact.title)}</h2><p class="section-text">${plain(h.contact.text)}</p>
<hr class="rule rule--bronze">
<div class="contact__how-wrap" data-disclosure>
<button class="contact__how-toggle" type="button" aria-expanded="false" aria-controls="contato-como-funciona" data-disclosure-toggle><span>${escapeHtml(h.contact.howTitle)}</span>${arrow()}</button>
<h3 class="contact__how">${escapeHtml(h.contact.howTitle)}</h3>
<div class="contact__how-body" id="contato-como-funciona"><p>${plain(h.contact.howText)}</p>
${infoPoints(h.contact.points, 'light')}</div>
</div>
</div>
${leadForm(ctx, { id: 'lead-main' })}
</div>
</section>`;
  return layout(ctx, { title: t.meta.home.title, description: t.meta.home.description, body, bodyClass: 'page-home' });
}

function destinationPage(ctx, slug) {
  const { t, code } = ctx;
  const c = t.countries[slug];
  const cm = t.common;
  const others = COUNTRY_SLUGS.filter((s) => s !== slug);
  const index = COUNTRY_SLUGS.indexOf(slug);
  const picks = [others[index % others.length], others[(index + 4) % others.length]];
  const fronts = c.fronts.map(([ic, title, text]) => `<li class="front">${icon(ic, 'i i--front')}<h3>${escapeHtml(title)}</h3><p>${plain(text)}</p><a class="text-link" href="#solicitar" data-objective="${attr(title)}"><span>${escapeHtml(t.ui.cta)}</span>${arrow()}</a></li>`).join('');
  const body = `<section class="hero hero--page" aria-labelledby="page-title">
<div class="hero__media">${photo(PHOTOS[slug].hero, { alt: c.heroAlt, eager: true, sizes: '100vw' })}</div>
<div class="hero__veil" aria-hidden="true"></div>
<div class="container hero__content">
<nav class="breadcrumb" aria-label="${attr(t.ui.breadcrumb)}"><ol><li><a href="${ctx.home}">${escapeHtml(t.ui.nav.inicio)}</a></li><li><a href="${ctx.home}#destinos">${escapeHtml(t.ui.nav.destinos)}</a></li><li aria-current="page">${escapeHtml(c.name)}</li></ol></nav>
<div class="hero__text"><h1 class="hero__title" id="page-title">${flag(slug, 54)}<span>${escapeHtml(c.name)}</span></h1><p class="hero__lead">${plain(c.lead)}</p><div class="actions">${button('#solicitar', t.ui.cta, 'light')}${button('#frentes', cm.fronts.eyebrow, 'outline-light', { arrowIcon: false })}</div></div>
</div>
<p class="hero__caption">${escapeHtml(c.caption)}</p>
</section>
${highlights([[c.label, cm.highlights.fronts], cm.highlights.free, cm.highlights.service, cm.highlights.decision])}
${overviewSection({ eyebrowText: cm.overview.eyebrow, title: c.overviewTitle, text: cm.overview.text, aspects: cm.overview.aspects(c) })}
<section class="section section--white fronts" id="frentes" aria-labelledby="frentes-title">
<div class="container">
${sectionHead({ eyebrow: cm.fronts.eyebrow, title: cm.fronts.title(c), text: cm.fronts.text, id: 'frentes-title' })}
<ul class="front-grid">${fronts}</ul>
</div>
</section>
${howSection(ctx, { steps: cm.how.steps })}
${faqSection(ctx, { id: 'duvidas-destino', eyebrowText: cm.faq.eyebrow, title: cm.faq.title(c), keys: ['docs', 'guarantee', 'firstFree'] })}
${requestSection(ctx, {
    eyebrowText: cm.request.eyebrow, title: cm.request.title(c), text: cm.request.text, points: cm.request.points,
    image: photo(PHOTOS[slug].request, { alt: '', sizes: '100vw' }),
    form: leadForm(ctx, { id: `lead-${slug}`, title: cm.request.formTitle(c), nameLabel: t.form.nameFull, destination: 'hidden', destinationValue: LOCALES.pt.countries[slug].name, message: false }),
  })}
<section class="section section--cream others" aria-labelledby="outros-destinos-title">
<div class="container">
<div class="others__head">${sectionHead({ eyebrow: cm.others.eyebrow, title: cm.others.title, id: 'outros-destinos-title' })}${textLink(`${ctx.home}#destinos`, cm.others.all)}</div>
<ul class="dest-grid dest-grid--pair">${destinationCard(ctx, picks[0], { size: 'wide' })}${destinationCard(ctx, picks[1])}</ul>
<div class="services__help services__help--compact"><div><p class="services__help-title">${escapeHtml(cm.others.servicesTitle)}</p><p>${SERVICE_SLUGS.map((s) => escapeHtml(t.services[s].name)).join(' · ')}.</p></div>${textLink(`${ctx.home}#servicos`, cm.others.servicesLink)}</div>
</div>
</section>`;
  const meta = t.meta.destination(c);
  return layout(ctx, { title: meta.title, description: meta.description, body, bodyClass: 'page-destination', image: `/assets/photos/${PHOTOS[slug].hero}.webp` });
}

function longServicePage(ctx, slug) {
  const { t, code } = ctx;
  const s = t.services[slug];
  const p = t.servicePages[slug];
  const cm = t.common;
  const isVisa = slug === 'vistos';
  let middle = '';
  if (isVisa) {
    const chips = COUNTRY_SLUGS.map((cs) => `<li><a class="country-chip" href="${destinationPath(code, cs)}">${flag(cs, 32)}<span>${escapeHtml(t.countries[cs].name)}</span>${arrow()}</a></li>`).join('');
    middle = `<section class="section section--white" id="destinos-atendidos" aria-labelledby="destinos-atendidos-title"><div class="container">${sectionHead({ eyebrow: p.destinationsEyebrow, title: p.destinationsTitle, text: p.destinationsText, id: 'destinos-atendidos-title' })}<ul class="chip-grid">${chips}</ul></div></section>`;
  } else {
    const cards = p.situations.map(([ic, title, text]) => `<li class="front front--compact">${icon(ic, 'i i--front')}<h3>${escapeHtml(title)}</h3><p>${plain(text)}</p></li>`).join('');
    middle = `<section class="section section--white" id="situacoes" aria-labelledby="situacoes-title"><div class="container">${sectionHead({ eyebrow: p.situationsEyebrow, title: p.situationsTitle, text: p.situationsText, id: 'situacoes-title' })}<ul class="front-grid front-grid--3">${cards}</ul><div class="situations__note"><p>${plain(p.situationsNote)}</p>${button('#solicitar', t.ui.cta, 'primary')}</div></div></section>`;
  }
  const steps = isVisa ? cm.how.steps : [[cm.how.steps[0][0], p.step1], cm.how.steps[1], cm.how.steps[2]];
  const form = isVisa
    ? leadForm(ctx, { id: 'lead-vistos', title: p.formTitle, nameLabel: t.form.nameFull, destination: 'select', message: false, objective: s.name })
    : leadForm(ctx, { id: 'lead-cidadania', title: p.formTitle, nameLabel: t.form.nameFull, destination: 'select', destinationLabel: p.countryLabel, destinationEmpty: p.countryEmpty, messageLabel: p.tieLabel, messagePlaceholder: p.tiePlaceholder, objective: s.name });
  const body = `<section class="hero hero--page" aria-labelledby="page-title">
<div class="hero__media">${servicePhoto(slug, { alt: s.alt, eager: true, sizes: '100vw' })}</div>
<div class="hero__veil" aria-hidden="true"></div>
<div class="container hero__content">
<nav class="breadcrumb" aria-label="${attr(t.ui.breadcrumb)}"><ol><li><a href="${ctx.home}">${escapeHtml(t.ui.nav.inicio)}</a></li><li><a href="${ctx.home}#servicos">${escapeHtml(t.ui.nav.servicos)}</a></li><li aria-current="page">${escapeHtml(s.name)}</li></ol></nav>
<div class="hero__text"><h1 class="hero__title" id="page-title">${icon(SERVICE_ICONS[slug], 'i i--hero')}<span>${escapeHtml(s.name)}</span></h1><p class="hero__lead">${plain(p.lead)}</p><div class="actions">${button('#solicitar', t.ui.cta, 'light')}${button(isVisa ? '#destinos-atendidos' : '#situacoes', p.secondary, 'outline-light', { arrowIcon: false })}</div></div>
</div>
</section>
${highlights([p.highlight, cm.highlights.free, cm.highlights.service, cm.highlights.decision])}
${overviewSection({ eyebrowText: cm.overview.eyebrow, title: p.overviewTitle, text: p.overviewText, aspects: p.aspects })}
${middle}
${howSection(ctx, { steps, limitsText: isVisa ? undefined : p.limitsText })}
${faqSection(ctx, { id: 'duvidas-servico', eyebrowText: cm.faq.eyebrow, title: p.faqTitle, keys: p.faq })}
${requestSection(ctx, { eyebrowText: cm.request.eyebrow, title: p.requestTitle, text: p.requestText || cm.request.text, points: cm.request.points, image: passportsPhoto({ alt: '' }), form })}
${otherServicesSection(ctx, slug)}`;
  const meta = t.meta.service({ ...s, lead: p.lead });
  return layout(ctx, { title: meta.title, description: meta.description, body, bodyClass: 'page-service', image: `/assets/photos/services/${SERVICE_PHOTOS[slug].stem}-1440.webp` });
}

function shortServicePage(ctx, slug) {
  const { t } = ctx;
  const s = t.services[slug];
  const sh = t.servicePages.short;
  const body = `<section class="section section--forest section--map service-hero" aria-labelledby="page-title">
<div class="container service-hero__grid">
<div class="service-hero__content">
<p class="eyebrow">${escapeHtml(sh.eyebrow)}</p>
<h1 class="service-hero__title" id="page-title">${rich(s.titleEm)}</h1>
<p class="hero__lead">${plain(s.lead)}</p>
<p class="quote-note">${plain(sh.scope)}</p>
<div class="actions">${button(`${ctx.home}#contato`, t.ui.cta, 'light', { attrs: ` data-objective="${attr(LOCALES.pt.services[slug].name)}"` })}${button(`${ctx.home}#servicos`, sh.back, 'outline-light', { arrowIcon: false })}</div>
</div>
<div class="service-hero__media">${servicePhoto(slug, { alt: s.alt, eager: true, sizes: '(min-width: 1024px) 562px, 100vw' })}</div>
</div>
</section>`;
  const meta = t.meta.service(s);
  return layout(ctx, { title: meta.title, description: meta.description, body, bodyClass: 'page-service page-service--short', image: `/assets/photos/services/${SERVICE_PHOTOS[slug].stem}-1440.webp` });
}

async function privacyPage(ctx) {
  const { t } = ctx;
  const sections = await readFile(new URL('./content/privacy-sections.html', import.meta.url), 'utf8');
  const nav = [['contato', 'Português'], ['privacy-en', 'English'], ['contacto', 'Español'], ['contact', 'Français'], ['kontakt', 'Deutsch']]
    .map(([id, label]) => `<li><a href="#${id}">${label}</a></li>`).join('');
  const body = `<section class="section section--forest section--map privacy-hero" aria-labelledby="page-title">
<div class="container">
${eyebrow(t.privacy.eyebrow)}
<h1 class="section-title" id="page-title">${rich(t.privacy.title)}</h1>
${sections.match(/<!-- intro -->([\s\S]*?)<!-- \/intro -->/)[1]}
<nav class="privacy-hero__langs" aria-label="Idiomas"><ul>${nav}</ul></nav>
</div>
</section>
<section class="section section--cream privacy-body"><div class="container privacy-body__inner">
${sections.replace(/<!-- intro -->[\s\S]*?<!-- \/intro -->/, '').replace(/<\/h2>/g, `</h2>`).trim()}
<p class="privacy-body__links"><a href="/#contato">${escapeHtml(t.privacy.contact)}</a> · <a href="/">${escapeHtml(t.privacy.home)}</a></p>
</div></section>`;
  return layout(ctx, { title: t.meta.privacy.title, description: t.meta.privacy.description, body, bodyClass: 'page-privacy' });
}

// ---------- site ----------
export function routes() {
  const list = [];
  for (const code of LOCALE_CODES) {
    list.push({ code, route: { kind: 'home' } });
    for (const slug of COUNTRY_SLUGS) list.push({ code, route: { kind: 'destination', slug, requestAnchor: 'solicitar' } });
    for (const slug of SERVICE_SLUGS) list.push({ code, route: { kind: 'service', slug, requestAnchor: ['vistos', 'cidadania'].includes(slug) ? 'solicitar' : undefined } });
  }
  list.push({ code: 'pt', route: { kind: 'privacy' } });
  return list;
}

export async function renderPage(code, route) {
  const ctx = context(code, route);
  if (route.kind === 'home') return homePage(ctx);
  if (route.kind === 'destination') return destinationPage(ctx, route.slug);
  if (route.kind === 'service') return ['vistos', 'cidadania'].includes(route.slug) ? longServicePage(ctx, route.slug) : shortServicePage(ctx, route.slug);
  return privacyPage(ctx);
}

export function outputFile(root, code, route) {
  const path = routePath(code, route);
  return join(root, path.endsWith('/') ? `${path}index.html` : path);
}

export async function renderSite(root = 'dist') {
  const written = [];
  for (const { code, route } of routes()) {
    const file = outputFile(root, code, route);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, await renderPage(code, route));
    written.push(file);
  }
  return written;
}
