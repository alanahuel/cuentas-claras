import { expect } from '@playwright/test';

/** Choose a quarter (and optionally a year) with the period picker in the top bar. */
export async function setPeriod(page, { year, quarter }) {
  await page.getByRole('button', { name: /Cambiar periodo/ }).click();
  const shown = page.getByRole('dialog').getByText(/^Ejercicio \d{4}$/);
  if (year) {
    for (let i = 0; i < 200; i++) {
      const current = Number((await shown.innerText()).replace(/\D/g, ''));
      if (current === year) break;
      await page.getByRole('button', { name: current > year ? 'Año anterior' : 'Año siguiente' }).click();
    }
    await expect(shown).toHaveText(`Ejercicio ${year}`);
  }
  const option = page.getByRole('radio', { name: `${quarter}.º trimestre`, exact: true });
  if ((await option.getAttribute('aria-checked')) === 'true') await page.keyboard.press('Escape');
  else await option.click();
  await expect(page.getByRole('button', { name: new RegExp(`${quarter}\\.º trimestre de ${year ?? '\\d{4}'}`) })).toBeVisible();
}
