import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const pages = ['/', '/destinos/portugal/', '/servicos/vistos/', '/servicos/cidadania/', '/servicos/intercambio/', '/en/', '/de/destinos/londres/', '/fr/servicos/passaporte-e-documentos/', '/es/destinos/brasil/', '/privacidade.html'];

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error' && !/hero-tower-bridge\.mp4|Failed to load resource/.test(message.text())) errors.push(message.text()); });
  return errors;
}

for (const path of pages) {
  test(`${path} renders without errors or horizontal overflow`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('[data-site-header]')).toBeVisible();
    await expect(page.locator('.site-footer')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('header becomes solid after scrolling past the home hero', async ({ page }) => {
  await page.goto('/');
  const header = page.locator('[data-site-header]');
  await expect(header).not.toHaveClass(/is-solid/);
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.2));
  await expect(header).toHaveClass(/is-solid/);
});

test('desktop navigation panels open, link to destinations and close with Escape', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop navigation only');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/destinos/canada/');
  const toggle = page.locator('button[aria-controls="panel-destinos"]');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const panel = page.locator('#panel-destinos');
  await expect(panel).toBeVisible();
  await expect(panel.locator('a')).toHaveCount(9);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
  await page.locator('button[aria-controls="panel-servicos"]').click();
  await page.locator('#panel-servicos a', { hasText: 'Cidadania' }).click();
  await expect(page).toHaveURL(/\/servicos\/cidadania\/$/);
});

test('language switcher keeps the current page', async ({ page, isMobile }) => {
  await page.goto('/destinos/franca/');
  if (isMobile) {
    await page.locator('.menu-toggle').click();
    await page.locator('.mobile-menu__langs a', { hasText: 'DE' }).click();
  } else {
    await page.locator('.lang__toggle').click();
    await page.locator('#lang-panel a[hreflang="de"]').click();
  }
  await expect(page).toHaveURL(/\/de\/destinos\/franca\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('h1')).toContainText('Frankreich');
});

test('mobile menu opens as a dialog and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.locator('.menu-toggle');
  await toggle.click();
  const menu = page.locator('#mobile-menu');
  await expect(menu).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await menu.locator('summary', { hasText: 'Destinos' }).click();
  await expect(menu.locator('a[href="/destinos/irlanda/"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('WhatsApp panel opens with the official number and the chosen message', async ({ page }) => {
  await page.goto('/');
  await page.locator('.whatsapp-fab').click();
  const panel = page.locator('#whatsapp-panel');
  await expect(panel).toBeVisible();
  const link = panel.locator('[data-whatsapp-link]');
  await expect(link).toHaveAttribute('href', /^https:\/\/wa\.me\/5511921723666\?text=Ol%C3%A1/);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  const moment = page.locator('.moment button[data-whatsapp]').nth(2);
  await moment.scrollIntoViewIfNeeded();
  await moment.click();
  await expect(link).toHaveAttribute('href', /processo%20j%C3%A1%20come%C3%A7ou/);
});

test('FAQ items expand and collapse', async ({ page }) => {
  await page.goto('/#duvidas');
  const item = page.locator('#duvidas details').nth(3);
  await item.locator('summary').click();
  await expect(item).toHaveAttribute('open', '');
  await expect(item.locator('p')).toBeVisible();
});

test('home hero shows only the animated logo over the blurred video', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.hero--home');
  await expect(hero.locator('.hero__brand .hero__mark')).toBeVisible();
  await expect(hero.locator('.btn, .hero__lead')).toHaveCount(0);
  const filter = await hero.locator('.hero__video').evaluate((video) => getComputedStyle(video).filter);
  expect(filter).toContain('blur');
});

test('phone layout: roles, method steps and first-contact details open on demand', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout only');
  await page.goto('/');
  const role = page.locator('.role').first();
  await expect(role.locator('.role__body')).toBeHidden();
  await role.locator('.role__toggle').click();
  await expect(role.locator('.role__toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(role.locator('.role__body')).toBeVisible();
  const steps = page.locator('#etapas-detalhe');
  await expect(steps.locator('.step p').first()).toBeHidden();
  await page.locator('[data-steps-toggle]').click();
  await expect(steps.locator('.step p').first()).toBeVisible();
  const how = page.locator('.contact__how-toggle');
  await how.click();
  await expect(how).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#contato-como-funciona')).toBeVisible();
});

test('contact form validates and never reports success while intake is disabled', async ({ page }) => {
  await page.goto('/#contato');
  const form = page.locator('#lead-main');
  await expect(form.locator('button[type="submit"] .lbl')).toHaveText('Enviar pedido');
  await form.locator('button[type="submit"]').click();
  await expect(form.locator('[name="nome"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(form.locator('.consent-error')).toBeVisible();
  await form.locator('[name="nome"]').fill('Teste Aureum');
  await form.locator('[name="email"]').fill('teste@example.com');
  await form.locator('[name="consentimento"]').check();
  await form.locator('button[type="submit"]').click();
  await expect(form.locator('.aureum-lead-status')).toContainText('Nenhum dado foi enviado');
  await expect(page.locator('.aureum-lead-result')).toHaveCount(0);
});

test('destination "request" links prefill the objective of the page form', async ({ page }) => {
  await page.goto('/destinos/alemanha/');
  await page.locator('.front .text-link').first().click();
  await expect(page.locator('#lead-alemanha [name="objetivo"]')).toHaveValue('Trabalho e qualificação');
  await expect(page.locator('#lead-alemanha [name="destino"]')).toHaveValue('Alemanha');
});

for (const path of ['/', '/destinos/portugal/', '/servicos/cidadania/', '/privacidade.html']) {
  test(`${path} has no serious accessibility violations`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact));
    expect(serious.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
  });
}
