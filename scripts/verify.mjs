import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve, dirname, extname, join, relative } from 'node:path';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';

export const LOCALES = ['pt', 'en', 'es', 'fr', 'de'];
export const HTML_LANG = { pt: 'pt-BR', en: 'en', es: 'es', fr: 'fr', de: 'de' };
export const DESTINATIONS = ['portugal', 'canada', 'londres', 'irlanda', 'espanha', 'australia', 'alemanha', 'franca', 'brasil'];
export const SERVICES = ['vistos', 'cidadania', 'passaporte-e-documentos', 'intercambio', 'viagens-internacionais'];

export async function filesUnder(root) {
  const entries = await readdir(root, { withFileTypes: true });
  return (await Promise.all(entries.map(e => e.isDirectory() ? filesUnder(join(root, e.name)) : [join(root, e.name)]))).flat().sort();
}

export function localeOf(relativePath) {
  const first = relativePath.split('/').filter(Boolean)[0];
  return LOCALES.includes(first) && first !== 'pt' ? first : 'pt';
}

// Route of a page inside its locale, e.g. "destinos/portugal/" or "" for the home page.
function localRoute(relativePath) {
  const segments = relativePath.split('/').filter(Boolean);
  if (segments[segments.length - 1] === 'index.html') segments.pop();
  if (LOCALES.includes(segments[0]) && segments[0] !== 'pt') segments.shift();
  return segments.length ? segments.join('/') + '/' : '';
}

export async function verify(root = 'dist') {
  const files = await filesUnder(root);
  const htmlFiles = files.filter(f => extname(f) === '.html');
  const failures = [];
  let scripts = 0;
  let marketingPages = 0;
  let leadFormCount = 0;

  for (const file of files) {
    if (!['.html', '.css', '.js'].includes(extname(file))) continue;
    const content = await readFile(file, 'utf8');
    if (extname(file) === '.js') {
      try { new Script(content, { filename: file }); scripts++; } catch (e) { failures.push(e.message); }
      continue;
    }
    const relativePath = relative(resolve(root), file).replace(/\\/g, '/');
    if (extname(file) === '.html') {
      if (/https:\/\/vercel\.live\//.test(content)) failures.push(`${file}: injected deployment toolbar`);
      const inline = [...content.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
      for (const [i, match] of inline.entries()) {
        if (/\bsrc\s*=|application\/ld\+json/i.test(match[1]) || !match[2].trim()) continue;
        try { new Script(match[2], { filename: `${file}:inline-${i}` }); scripts++; } catch (e) { failures.push(e.message); }
      }

      const locale = localeOf(relativePath);
      const lang = content.match(/<html\b[^>]*\blang=["']([^"']+)["']/i)?.[1];
      if (lang !== HTML_LANG[locale]) failures.push(`${file}: html lang must be ${HTML_LANG[locale]} (found ${lang})`);
      if (!/<title>[^<]{8,}<\/title>/.test(content)) failures.push(`${file}: missing title`);
      if (!/<meta name="description" content="[^"]{40,}">/.test(content)) failures.push(`${file}: missing meta description`);
      if (!/<meta name="viewport" content="width=device-width/.test(content)) failures.push(`${file}: missing responsive viewport`);
      if ((content.match(/<h1\b/g) || []).length !== 1) failures.push(`${file}: expected exactly one h1`);
      if ((content.match(/data-site-header/g) || []).length !== 1) failures.push(`${file}: expected exactly one site header`);
      if ((content.match(/id="mobile-menu"/g) || []).length !== 1) failures.push(`${file}: expected exactly one mobile menu`);
      if (!/<footer class="site-footer">/.test(content)) failures.push(`${file}: missing site footer`);
      if (!/href="\/privacidade\.html"/.test(content)) failures.push(`${file}: footer must link to the privacy notice`);

      if (relativePath !== 'privacidade.html') {
        marketingPages += 1;
        const route = localRoute(relativePath);
        for (const target of LOCALES) {
          const expected = (target === 'pt' ? '/' : `/${target}/`) + route;
          if (!content.includes(`href="${expected}" hreflang="${HTML_LANG[target]}"`)) failures.push(`${file}: language switcher is missing ${expected}`);
        }
        const home = locale === 'pt' ? '/' : `/${locale}/`;
        for (const destination of DESTINATIONS) if (!content.includes(`href="${home}destinos/${destination}/"`)) failures.push(`${file}: navigation is missing destination ${destination}`);
        for (const service of SERVICES) if (!content.includes(`href="${home}servicos/${service}/"`)) failures.push(`${file}: navigation is missing service ${service}`);
      }

      const leadForms = [...content.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)].filter((match) => /\bclass=["'][^"']*\blead\b[^"']*["']/i.test(match[0].match(/^<form\b[^>]*>/i)?.[0] ?? ''));
      leadFormCount += leadForms.length;
      for (const [index, match] of leadForms.entries()) {
        const form = match[0];
        const open = form.match(/^<form\b[^>]*>/i)?.[0] ?? '';
        if (!/data-aureum-lead-form=["']v1["']/i.test(open)) failures.push(file + ': lead form ' + index + ' was not transformed');
        if (!/<select\b(?=[^>]*\bname=["']codigo_pais["'])/i.test(form)) failures.push(file + ': lead form ' + index + ' is missing the country code selector');
        if (!/<input\b(?=[^>]*\bname=["']whatsapp["'])(?=[^>]*\btype=["']text["'])/i.test(form)) failures.push(file + ': lead form ' + index + ' is missing the international phone input');
        if (/<input\b(?=[^>]*\bname=["']email["'])(?=[^>]*\brequired\b)/i.test(form)) failures.push(file + ': email must remain optional');
        if (!/contact-method-note/.test(form)) failures.push(file + ': lead form ' + index + ' is missing the contact requirement');
        if (!/name=["']website["']/.test(form)) failures.push(file + ': lead form ' + index + ' is missing the spam honeypot');
        if (!/name=["']consentimento["']/.test(form) || !/href="\/privacidade\.html#/.test(form)) failures.push(file + ': lead form ' + index + ' must link the privacy notice in its consent');
      }
      if (leadForms.length) {
        if (!/href=["']\/assets\/css\/aureum-lead-form\.css(?:[?#][^"']*)?["']/i.test(content)) failures.push(file + ': missing shared lead form stylesheet');
        if (!/src=["']\/assets\/js\/aureum-lead-form\.js(?:[?#][^"']*)?["']/i.test(content)) failures.push(file + ': missing shared lead form script');
      }
      if (/Sem envio automático|não realiza envio automático|Preparar mensagem/.test(content)) failures.push(file + ': outdated manual-sending copy');
    }

    const references = [
      ...content.matchAll(/\b(?:href|src|poster)\s*=\s*["']([^"']+)["']/gi),
      ...content.matchAll(/\bsrcset\s*=\s*["']([^"']+)["']/gi).flatMap(([, set]) => set.split(',').map((part) => [null, part.trim().split(/\s+/)[0]])),
      ...content.matchAll(/url\(\s*["']?([^\s)"']+)/gi),
    ];
    for (const [, value] of references) {
      if (!value || /^(?:#|https?:|data:|blob:|mailto:|tel:|javascript:)/i.test(value)) continue;
      const pathname = value.split(/[?#]/)[0];
      if (!pathname || pathname.startsWith('/api/')) continue;
      const target = pathname.startsWith('/') ? resolve(root, '.' + pathname) : resolve(dirname(file), pathname);
      if (!target.startsWith(resolve(root) + '/') && target !== resolve(root)) { failures.push(`${file}: unsafe reference ${value}`); continue; }
      const candidates = [target, join(target, 'index.html')];
      if (!(await Promise.all(candidates.map(async p => { try { return (await stat(p)).isFile(); } catch { return false; } }))).some(Boolean)) failures.push(`${file}: missing ${value}`);
    }
  }

  for (const locale of LOCALES) {
    const prefix = locale === 'pt' ? '' : locale + '/';
    const expected = [join(root, prefix, 'index.html')];
    for (const destination of DESTINATIONS) expected.push(join(root, prefix, 'destinos', destination, 'index.html'));
    for (const service of SERVICES) expected.push(join(root, prefix, 'servicos', service, 'index.html'));
    for (const page of expected) if (!files.includes(page)) failures.push(`Missing route ${page}`);
  }
  const critical = ['privacidade.html', 'assets/hero-tower-bridge.mp4', 'assets/hero-tower-bridge-poster.jpg', 'assets/brand/aureum-motion-branco.svg', 'assets/brand/aureum-logo.svg', 'assets/brand/favicon-aureum.svg', 'favicon.ico', 'apple-touch-icon.png', 'assets/fonts/lora-400.woff2', 'assets/fonts/aureum-refined-inter-400.woff', 'assets/css/aureum-site.css', 'assets/js/aureum-site.js', 'assets/js/aureum-lead-form.js'];
  for (const asset of critical) if (!files.includes(join(root, asset))) failures.push(`Missing critical asset ${asset}`);
  if (marketingPages !== 75) failures.push('Expected 75 marketing pages; found ' + marketingPages);
  if (htmlFiles.length !== 76) failures.push(`Expected 76 pages; found ${htmlFiles.length}`);
  if (failures.length) throw new Error([...new Set(failures)].join('\n'));
  return { pages: htmlFiles.length, files: files.length, parsedScripts: scripts, marketingPages, leadForms: leadFormCount };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await verify(process.argv[2] || 'dist'), null, 2));
