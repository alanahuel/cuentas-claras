import { test, expect } from '@playwright/test';

test('screens have their own address: reload, deep link and back button stay in the app', async ({ page, baseURL }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const email = `nav-${Date.now()}@example.test`;
  const r = await page.request.post('/api/register', { headers: { Origin: baseURL }, data: { name: 'Navegación', email, password: 'synthetic-navigation-test' } });
  expect(r.status()).toBe(201);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Tu trimestre, en orden.' })).toBeVisible();
  await page.getByRole('link', { name: 'Facturas y gastos', exact: true }).click();
  await expect(page).toHaveURL(/\/facturas$/);
  await page.getByRole('link', { name: 'Resumen fiscal', exact: true }).click();
  await expect(page).toHaveURL(/\/impuestos$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/facturas$/);
  await expect(page.getByRole('heading', { name: 'Facturas y gastos', level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Facturas y gastos', level: 1 })).toBeVisible();
  await page.goto('/cuenta/informacion');
  await expect(page.getByRole('heading', { name: 'Información de tu cuenta', level: 1 })).toBeVisible();
  await page.goto('/no-existe');
  await expect(page).toHaveURL(/\/$/);
  // The removed agency areas are gone from the interface.
  await expect(page.getByText(/Mi gestoría|Mensajes|Ayuda con IA|Gestoría y accesos/)).toHaveCount(0);
  expect(errors).toEqual([]);
});
