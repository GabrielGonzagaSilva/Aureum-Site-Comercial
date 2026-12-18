import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { LOCALES, LOCALE_CODES, COUNTRY_SLUGS, SERVICE_SLUGS, routes, renderPage, routePath, rich } from '../site/render.mjs';

const HTML_LANG = { pt: 'pt-BR', en: 'en', es: 'es', fr: 'fr', de: 'de' };

// Walks a content module and returns a structural signature (keys, array lengths, function results).
function shape(value, sample) {
  if (typeof value === 'function') return { fn: shape(value(sample), sample) };
  if (Array.isArray(value)) return value.map((item) => shape(item, sample));
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((key) => [key, shape(value[key], sample)]));
  return typeof value;
}

test('every locale has the same content structure as Portuguese', () => {
  const sample = LOCALES.pt.countries.portugal;
  const reference = JSON.stringify(shape(LOCALES.pt, sample));
  for (const code of LOCALE_CODES) {
    assert.equal(JSON.stringify(shape(LOCALES[code], LOCALES[code].countries.portugal)), reference, code + ': content keys and list sizes must match pt');
    assert.equal(LOCALES[code].code, code);
    assert.equal(LOCALES[code].lang, HTML_LANG[code]);
  }
});

test('translations are not Portuguese copies', () => {
  const pt = LOCALES.pt;
  const sentences = [pt.home.about.text, pt.home.contact.howText, pt.common.how.limitsText, pt.form.consent, pt.footer.disclaimer, pt.countries.irlanda.lead, pt.servicePages.cidadania.lead];
  for (const code of LOCALE_CODES.filter((c) => c !== 'pt')) {
    const t = LOCALES[code];
    const translated = [t.home.about.text, t.home.contact.howText, t.common.how.limitsText, t.form.consent, t.footer.disclaimer, t.countries.irlanda.lead, t.servicePages.cidadania.lead];
    translated.forEach((text, index) => assert.notEqual(text, sentences[index], code + ': sentence ' + index + ' was not translated'));
  }
});

test('rich text supports italic accents and wide-screen line breaks with a safe space', () => {
  assert.equal(rich('Seu projeto,\n*com método.*'), 'Seu projeto, <br class="br-wide"><em>com método.</em>');
  assert.equal(rich('<script>'), '&lt;script&gt;');
});

test('the site has 76 routes: 15 pages in five locales plus the privacy notice', () => {
  const list = routes();
  assert.equal(list.length, 76);
  const paths = new Set(list.map(({ code, route }) => routePath(code, route)));
  assert.equal(paths.size, 76, 'routes must be unique');
  for (const code of LOCALE_CODES) {
    const home = code === 'pt' ? '/' : `/${code}/`;
    assert.ok(paths.has(home));
    for (const slug of COUNTRY_SLUGS) assert.ok(paths.has(`${home}destinos/${slug}/`), `${code}/${slug}`);
    for (const slug of SERVICE_SLUGS) assert.ok(paths.has(`${home}servicos/${slug}/`), `${code}/${slug}`);
  }
});

test('rendered pages keep language, navigation, accessibility and contact invariants', async () => {
  for (const { code, route } of routes()) {
    const html = await renderPage(code, route);
    const path = routePath(code, route);
    assert.match(html, new RegExp(`<html lang="${HTML_LANG[code]}">`), path);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, path + ': one h1');
    assert.match(html, /<a class="skip-link" href="#conteudo">/, path + ': skip link');
    assert.match(html, /<main id="conteudo"/, path + ': main landmark');
    assert.doesNotMatch(html, /\*[^*\s][^*]*\*/, path + ': unrendered emphasis markers');
    assert.doesNotMatch(html, /undefined|\[object Object\]/, path + ': missing content');
    assert.doesNotMatch(html, /Sem envio automático|não realiza envio automático|revise a mensagem antes de enviar|Termos de uso|>Cookies</, path + ': outdated copy');
    assert.match(html, /href="https:\/\/www\.instagram\.com\/aureum\.assessoria\/"/, path + ': official Instagram');
    assert.doesNotMatch(html, /facebook\.com|linkedin\.com/i, path + ': social links without an official profile');
    assert.match(html, /https:\/\/wa\.me\/5511921723666\?text=/, path + ': official WhatsApp link');
    for (const img of html.matchAll(/<img\b[^>]*>/g)) assert.match(img[0], /\balt="/, path + ': every image needs alt text (empty when decorative)');
    if (route.kind !== 'privacy') {
      for (const target of LOCALE_CODES) {
        const href = routePath(target, route);
        assert.ok(html.includes(`href="${href}" hreflang="${HTML_LANG[target]}"`), `${path}: language link to ${href}`);
      }
    }
  }
});

test('forms appear where the design places them and keep the API contract', async () => {
  const withForms = [];
  for (const { code, route } of routes()) {
    const html = await renderPage(code, route);
    const forms = html.match(/<form class="form lead"[\s\S]*?<\/form>/g) || [];
    if (!forms.length) continue;
    withForms.push(routePath(code, route));
    for (const form of forms) {
      for (const name of ['nome', 'email', 'whatsapp', 'consentimento', 'objetivo']) assert.match(form, new RegExp(`name="${name}"`), routePath(code, route) + ': field ' + name);
      assert.match(form, /name="destino"/, routePath(code, route) + ': destination field');
    }
  }
  assert.equal(withForms.length, 60);
  assert.ok(withForms.includes('/') && withForms.includes('/de/destinos/canada/') && withForms.includes('/fr/servicos/cidadania/'));
  assert.ok(!withForms.includes('/servicos/intercambio/'), 'short service pages link to the home form');
});

test('destination forms send the Portuguese country name to the team inbox', async () => {
  const html = await renderPage('de', { kind: 'destination', slug: 'londres', requestAnchor: 'solicitar' });
  assert.match(html, /<input type="hidden" name="destino" value="Reino Unido">/);
  const select = await renderPage('en', { kind: 'service', slug: 'vistos', requestAnchor: 'solicitar' });
  assert.match(select, /<option value="Alemanha">Germany<\/option>/);
});

test('the approved privacy notice text is published unchanged', async () => {
  const sections = await readFile(new URL('../site/content/privacy-sections.html', import.meta.url), 'utf8');
  const html = await renderPage('pt', { kind: 'privacy' });
  assert.match(sections, /Versão 2026-11-25-v1/);
  for (const id of ['contato', 'privacy-en', 'contacto', 'contact', 'kontakt', 'navegacao', 'mia']) assert.match(html, new RegExp(`<section class="privacy-section" id="${id}"`), id);
  assert.match(html, /Controladora:<\/strong> Katarina, responsável pela Aureum/);
  assert.match(html, /cláusulas-padrão contratuais brasileiras da ANPD/);
  const approved = await readFile(new URL('../api/leads.mjs', import.meta.url), 'utf8');
  assert.match(approved, /2026-11-25-v1/, 'the API must keep the approved notice version');
});
