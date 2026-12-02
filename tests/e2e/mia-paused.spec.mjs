import { test, expect } from '@playwright/test';

// Mia is paused while public contact channels remain available.
for (const locale of ['', 'en/', 'es/', 'fr/', 'de/']) {
  for (const width of [390, 1440]) {
    test(`Mia is paused and the contact panel offers a channel in ${locale || 'pt/'} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/' + locale, { waitUntil: 'domcontentloaded' });
      const mia = page.locator('#launch-assistant');
      await expect(mia).toBeHidden();
      await expect(mia).toBeDisabled();
      await expect(mia).toHaveAttribute('aria-hidden', 'true');
      const miaView = page.locator('#contact-panel .contact-view[data-view="assistant"]');
      await expect(miaView).toBeHidden();
      await expect(miaView).toHaveAttribute('inert', '');
      await page.locator('#launch-whatsapp').click();
      await expect(page.locator('#contact-panel')).toBeVisible();
      await expect(page.locator('#contact-panel')).toHaveAttribute('data-current-view', 'whatsapp');
      const whatsappView = page.locator('#contact-panel .contact-view[data-view="whatsapp"]');
      await expect(whatsappView.locator('form, input, button')).toHaveCount(0);
      await expect(whatsappView.getByRole('link')).toHaveCount(1);
      const link = whatsappView.locator('#aureum-send-whatsapp');
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('target', '_blank');
      const url = new URL(await link.getAttribute('href'));
      expect(url.origin + url.pathname).toBe('https://wa.me/5511921723666');
      const message = url.searchParams.get('text');
      if (locale === '') {
        expect(message).toBe('Olá! Vim pelo site da Aureum e gostaria de saber como vocês podem me ajudar a planejar minha mudança para outro país.');
      } else {
        expect(message).toContain('Aureum');
      }
      await page.locator('#contact-panel .contact-close').click();
      await expect(page.locator('#contact-panel')).toBeHidden();
      await page.locator('#hdr .btn-hdr').evaluate(button => button.click());
      const modalLink = page.locator('#aureum-lead-dialog .aureum-lead-dialog__whatsapp');
      await expect(modalLink).toBeVisible();
      await expect(modalLink).toHaveAttribute('href', url.href);
      await page.locator('.aureum-lead-dialog__close').click();
    });
  }
}

test('Mia stays paused on an internal destination page', async ({ page }) => {
  await page.goto('/destinos/australia/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#launch-assistant')).toBeHidden();
  await expect(page.locator('#launch-assistant')).toBeDisabled();
  await expect(page.locator('#launch-whatsapp')).toBeVisible();
});
