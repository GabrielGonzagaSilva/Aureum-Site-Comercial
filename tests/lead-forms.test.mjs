import assert from 'node:assert/strict';
import test from 'node:test';
import { localeFromPath, transformLeadFormsHtml } from '../scripts/lead-forms.mjs';
import { routes, renderPage, routePath } from '../site/render.mjs';

test('all rendered lead forms receive the same international contact controls in five locales', async () => {
  let pagesWithForms = 0;
  let totalForms = 0;

  for (const { code, route } of routes()) {
    const source = await renderPage(code, route);
    const file = routePath(code, route);
    const locale = localeFromPath(file.replace(/^\//, ''));
    assert.equal(locale, code, file + ': locale must follow the route');
    const originalForms = [...source.matchAll(/<form\b[^>]*>/gi)].filter((match) => /\bclass=["'][^"']*\blead\b[^"']*["']/i.test(match[0]));
    if (!originalForms.length) continue;

    pagesWithForms += 1;
    totalForms += originalForms.length;
    const output = transformLeadFormsHtml(source, locale);
    const transformedForms = [...output.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)]
      .filter((match) => /\bclass=["'][^"']*\blead\b[^"']*["']/i.test(match[0].slice(0, match[0].indexOf('>') + 1)));

    assert.equal(transformedForms.length, originalForms.length, file + ': form count must be preserved');
    for (const [index, match] of transformedForms.entries()) {
      const form = match[0];
      const label = {
        pt: 'Telefone / WhatsApp',
        en: 'Phone / WhatsApp',
        es: 'Teléfono / WhatsApp',
        fr: 'Téléphone / WhatsApp',
        de: 'Telefon / WhatsApp',
      }[locale] || 'Telefone / WhatsApp';
      assert.match(form, /data-aureum-lead-form=["']v1["']/i, file + ': form ' + index + ' must be marked');
      assert.match(form, /<select\b[^>]*name=["']codigo_pais["']/i, file + ': country code selector missing');
      assert.match(form, /<input\b(?=[^>]*name=["']whatsapp["'])(?=[^>]*type=["']text["'])/i, file + ': phone input must accept international text');
      assert.match(form, /<input\b(?=[^>]*name=["']email["'])/i, file + ': email input missing');
      assert.doesNotMatch(form, /<input\b(?=[^>]*name=["']email["'])(?=[^>]*\brequired\b)/i, file + ': email must be optional');
      assert.ok(form.includes(label), file + ': phone label must be localized');
      assert.match(form, /contact-method-note/, file + ': at-least-one-contact guidance missing');
      const consentPhrases = {
        pt: 'receber e responder ao meu pedido de orientação',
        en: 'receive and respond to my enquiry',
        es: 'recibir y responder a mi consulta',
        fr: 'recevoir et traiter ma demande',
        de: 'Entgegennahme und Beantwortung meiner Anfrage',
      };
      const submissionNotes = {
        pt: 'Ao enviar, sua solicitação será encaminhada à equipe Aureum.',
        en: 'When you submit, your request will be sent to the Aureum team.',
        es: 'Al enviar, tu solicitud se remitirá al equipo de Aureum.',
        fr: 'En envoyant ce formulaire, votre demande sera transmise à l’équipe Aureum.',
        de: 'Mit dem Absenden wird Ihre Anfrage an das Aureum-Team weitergeleitet.',
      };
      assert.ok(form.includes(consentPhrases[locale] || consentPhrases.pt), file + ': consent copy must describe active online intake');
      assert.ok(form.includes(submissionNotes[locale] || submissionNotes.pt), file + ': form note must describe direct submission');
      assert.match(form, /name=["']website["']/, file + ': honeypot missing');
      assert.match(form, /name=["']consentimento["']|data-rule=["']consent["']/i, file + ': consent control must be preserved');
      assert.match(form, /name=["']codigo_pais["'][^>]*aria-describedby=/i, file + ': country code selector needs an accessible description');
      assert.match(form, /name=["']codigo_pais_outro["'][^>]*aria-label=/i, file + ': custom country code needs an accessible name');
      assert.match(form, /consent-error["'][^>]*role=["']alert["']/i, file + ': consent error must be announced');
    }
    assert.match(output, /href=["']\/assets\/css\/aureum-lead-form\.css["']/i);
    assert.match(output, /src=["']\/assets\/js\/aureum-lead-form\.js["']/i);
    assert.doesNotMatch(output, /aureum-contact-modal/i, file + ': the legacy contact modal must not be injected');
    assert.equal(transformLeadFormsHtml(output, locale), output, file + ': transformation must be idempotent');
  }

  // Home (1) + nine destinations + visas + citizenship = 12 pages with one form each, in five locales.
  assert.equal(pagesWithForms, 60, 'home, destination and long service pages expose a contact form');
  assert.equal(totalForms, 60, 'each page with a form exposes exactly one');
});

test('localized contact guidance is available in all supported languages', () => {
  const samples = {
    pt: ['E-mail (opcional)', 'Informe pelo menos um meio de contato'],
    en: ['Email (optional)', 'Provide at least one way to reach you'],
    es: ['Correo electrónico (opcional)', 'Indica al menos un medio de contacto'],
    fr: ['E-mail (facultatif)', 'Indiquez au moins un moyen de contact'],
    de: ['E-Mail (optional)', 'Geben Sie mindestens eine Kontaktmöglichkeit an'],
  };
  for (const [locale, phrases] of Object.entries(samples)) {
    const source = '<html><head></head><body><form id="lead-test" class="form lead"><div class="f"><label for="lead-email">E-mail</label><input id="lead-email" name="email" type="email" required></div><div class="f"><label for="lead-phone">WhatsApp</label><input id="lead-phone" name="whatsapp" data-rule="phone" type="tel"><span class="err">Invalid</span></div><label class="consent"><input name="consentimento" type="checkbox"></label></form></body></html>';
    const output = transformLeadFormsHtml(source, locale);
    for (const phrase of phrases) assert.ok(output.includes(phrase), locale + ': missing ' + phrase);
  }
});
