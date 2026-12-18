import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { renderSite } from './site/render.mjs';
import { applyLeadForms } from './scripts/lead-forms.mjs';
import { applySearchMetadata } from './scripts/search-metadata.mjs';
import { applyContentSecurity } from './scripts/content-security.mjs';
import { verify, filesUnder } from './scripts/verify.mjs';

// Builds use only versioned source. No deployment, URL, or network is a build input.
// The connector's upload limit requires storing the original video as binary parts.
// Reassembly is lossless and verified against the recovered original's SHA-256.
const media = JSON.parse(await readFile('media/hero-tower-bridge/manifest.json', 'utf8'));
const videoParts = [];
for (const part of media.parts) {
  const bytes = await readFile(part.path);
  if (bytes.length !== part.bytes || createHash('sha256').update(bytes).digest('hex') !== part.sha256) throw new Error(`Invalid video part: ${part.path}`);
  videoParts.push(bytes);
}
const video = Buffer.concat(videoParts);
if (video.length !== media.bytes || createHash('sha256').update(video).digest('hex') !== media.sha256) throw new Error('Recovered video checksum mismatch');
await mkdir('public/assets', { recursive: true });
await writeFile(media.output, video);

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
// Static assets (fonts, photos, brand, CSS and JS) come from public/; every page is rendered from site/.
await cp('public', 'dist', { recursive: true });
const pages = await renderSite('dist');
console.log('Rendered ' + pages.length + ' pages from site/content (5 locales).');
const leadForms = await applyLeadForms('dist');
console.log('Prepared ' + leadForms.forms + ' lead forms on ' + leadForms.pages + ' pages.');
await applySearchMetadata('dist');

const outputFiles = await filesUnder('dist');
const versions = new Map();
const versionedBrand = new Set(['dist/assets/brand/favicon-aureum.svg', 'dist/assets/brand/aureum-logo.svg']);
for (const file of outputFiles.filter(file => /\.(?:js|css)$/.test(file) || versionedBrand.has(file))) {
  const hash = createHash('sha256').update(await readFile(file)).digest('hex').slice(0, 12);
  versions.set('/' + file.slice('dist/'.length), hash);
}
for (const file of outputFiles.filter(file => file.endsWith('.html'))) {
  const html = await readFile(file, 'utf8');
  const versioned = html.replace(/\b(href|src)=(['"])(\/[^'"?#]+\.(?:js|css)|\/assets\/brand\/(?:favicon-aureum|aureum-logo)\.svg)(#[^'"]*)?\2/g, (match, attribute, quote, url, fragment = '') => {
    const version = versions.get(url);
    return version ? `${attribute}=${quote}${url}?v=${version}${fragment}${quote}` : match;
  });
  await writeFile(file, applyContentSecurity(versioned));
}
const verification = await verify('dist');
const assets = {};
for (const file of outputFiles) {
  assets[file.slice('dist/'.length)] = createHash('sha256').update(await readFile(file)).digest('hex');
}
await writeFile('dist/release.json', JSON.stringify({
  commit: process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || null,
  branch: process.env.VERCEL_GIT_COMMIT_REF || process.env.GITHUB_REF_NAME || null,
  ...verification,
  assets,
}, null, 2) + '\n');
console.log(`Built ${verification.pages} pages and ${verification.files} files from Git source.`);
