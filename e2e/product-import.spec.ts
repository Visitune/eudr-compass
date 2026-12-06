import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const fixture = fileURLToPath(new URL('./fixtures/products.csv', import.meta.url))

test.beforeEach(async ({ page }) => {
  await page.goto('/#/dashboard')
  await page.getByLabel("Nom de l'espace").fill('Import produits')
  await page.getByRole('button', { name: 'Créer mon premier espace' }).click()
  await page.getByRole('link', { name: 'Produits' }).click()
  await expect(page.getByRole('heading', { name: 'Périmètre produits' })).toBeVisible()
})

test('importe un catalogue CSV et affiche le statut de chaque produit', async ({ page }) => {
  await page.locator('input[type="file"]').first().setInputFiles(fixture)
  await expect(page.getByText('22 lignes importées.')).toBeVisible()

  await expect(page.locator('tbody tr')).toHaveCount(22)

  await expect(page.getByRole('cell', { name: 'Chocolat noir 70%' })).toBeVisible()
  await expect(
    page.getByRole('row', { name: /Chocolat noir 70%/ }).getByText('Concerné', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('row', { name: /Cuir brut bovin/ }).getByText('Hors périmètre', { exact: true }),
  ).toBeVisible()
  /* Annex I lists 2101 11 00 (8 digits, applies from 30/12/2027): a 6-digit code stays « À vérifier ». */
  await expect(
    page.getByRole('row', { name: /Café soluble/ }).getByText('À vérifier', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('row', { name: /Graisses végétales/ }).getByText('À vérifier', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('row', { name: /Produit divers/ }).getByText('À vérifier', { exact: true }),
  ).toBeVisible()
})

test('filtre les produits par statut et les exporte en CSV', async ({ page }) => {
  await page.locator('input[type="file"]').first().setInputFiles(fixture)
  await expect(page.getByText('22 lignes importées.')).toBeVisible()

  await page.getByLabel('Filtrer').selectOption('to_verify')
  const rows = page.locator('tbody tr')
  await expect(rows).not.toHaveCount(0)
  for (const row of await rows.all()) {
    await expect(row.getByText('À vérifier', { exact: true })).toBeVisible()
  }

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exporter en CSV' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('products.csv')
})

test('classe un produit à la volée sans code NC', async ({ page }) => {
  await page.getByLabel('Libellé').fill('Chocolat artisanal')
  await page.getByRole('button', { name: 'Classer' }).click()
  await expect(page.getByText('À vérifier').first()).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter' }).click()
  await expect(page.getByText('Enregistré')).toBeVisible()
})
