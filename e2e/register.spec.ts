import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const bomFixture = fileURLToPath(new URL('./fixtures/bom.csv', import.meta.url))

test.beforeEach(async ({ page }) => {
  await page.goto('/#/dashboard')
  await page.getByLabel("Nom de l'espace").fill('Registre')
  await page.getByRole('button', { name: 'Créer mon premier espace' }).click()
})

test('registre : ajouter, modifier, filtrer et exporter un partenaire', async ({ page }) => {
  await page.getByRole('link', { name: 'Registre' }).first().click()
  await page.getByRole('button', { name: 'Nouveau partenaire' }).click()
  await page.locator('#partner-name').fill('Coop Ghana')
  await page.getByRole('button', { name: 'Enregistrer le partenaire' }).click()
  await page.getByRole('button', { name: 'Nouveau partenaire' }).click()
  await page.locator('#partner-name').fill('=CMD()')
  await page.getByRole('button', { name: 'Enregistrer le partenaire' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(2)

  await page.getByRole('row', { name: /Coop Ghana/ }).getByRole('button', { name: 'Modifier' }).click()
  await page.locator('#partner-name').fill('Coop Ghana Nord')
  await page.getByRole('button', { name: 'Enregistrer le partenaire' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await expect(page.getByText('Coop Ghana Nord')).toBeVisible()

  await page.getByLabel('Filtrer la liste').fill('nord')
  await expect(page.locator('tbody tr')).toHaveCount(1)

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exporter en CSV' }).click()
  expect((await download).suggestedFilename()).toMatch(/^partners-.*\.csv$/)
})

test('la nomenclature importée persiste après rechargement', async ({ page }) => {
  await page.getByRole('link', { name: 'Produits' }).click()
  await page.locator('input[type="file"]').last().setInputFiles(bomFixture)
  await expect(page.getByRole('heading', { name: 'CH-1' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'CH-1' })).toBeVisible()
})
