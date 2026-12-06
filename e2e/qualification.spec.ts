import { expect, test } from '@playwright/test'

test('parcours complet : espace, entité, qualification et persistance', async ({ page }) => {
  await page.goto('/#/dashboard')

  /* Onboarding */
  await expect(page.getByRole('heading', { name: "Bienvenue dans EUDR Compass" })).toBeVisible()
  await page.getByLabel("Nom de l'espace").fill('Client Test')
  await page.getByLabel('Client (facultatif)').fill('Client Test SAS')
  await page.getByRole('button', { name: 'Créer mon premier espace' }).click()

  /* Dashboard */
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()
  await expect(
    page.getByText("Aide à la décision, ne constitue pas un conseil juridique").first(),
  ).toBeVisible()

  /* Entity */
  await page.getByRole('link', { name: 'Qualification' }).click()
  await page.getByRole('button', { name: "Renseigner l'entité" }).click()
  await page.getByLabel('Raison sociale').fill('Test SARL')
  await page.getByLabel("Taille de l'entreprise").selectOption('large')
  await page.getByRole('combobox', { name: 'Pays' }).fill('France')
  await page.getByRole('combobox', { name: 'Pays' }).press('Enter')
  await page.getByRole('button', { name: "Enregistrer l'entité" }).click()
  /* The form closes on save and the summary card now shows the entity. */
  await expect(page.getByText('Test SARL')).toBeVisible()

  /* Wizard */
  await page.getByRole('button', { name: 'Qualifier un flux' }).first().click()
  await expect(page.getByRole('heading', { name: 'Nouveau flux' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Donnez un nom à ce flux (facultatif)' }).fill("Cacao Côte d'Ivoire")
  await page.getByRole('button', { name: 'Suivant' }).click()

  await page.getByRole('radio', { name: /Première mise sur le marché de l'UE/ }).check()
  await page.getByRole('button', { name: 'Suivant' }).click()

  await page.getByRole('radio', { name: 'Cacao' }).check()
  await page.getByRole('button', { name: 'Suivant' }).click()

  await page.getByRole('combobox', { name: "Quels sont les pays d'origine ?" }).fill('Côte d')
  await page.getByRole('combobox', { name: "Quels sont les pays d'origine ?" }).press('Enter')
  await page.getByRole('button', { name: 'Suivant' }).click()

  await page.getByRole('button', { name: 'Suivant' }).click()

  await page.getByRole('radio', { name: 'Je ne sais pas' }).check()
  await page.getByRole('button', { name: 'Suivant' }).click()

  await page.getByRole('button', { name: 'Terminer' }).click()

  /* Result */
  await expect(page.getByRole('heading', { name: 'Résultat de la qualification' })).toBeVisible()
  await expect(page.getByText('Opérateur', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('30/12/2026').first()).toBeVisible()
  await expect(page.getByText('Obligations', { exact: true })).toBeVisible()
  await expect(page.getByText('Références juridiques')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sources et références exactes' })).toBeVisible()
  await expect(page.locator('[data-citation="ART38"]')).toBeVisible()
  await expect(page.locator('[data-citation="ANNEXE_I"]')).toBeVisible()
  await expect(
    page.getByText("Aide à la décision, ne constitue pas un conseil juridique").first(),
  ).toBeVisible()

  /* Persistence after reload */
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Résultat de la qualification' })).toBeVisible()
  await expect(page.getByText("Cacao Côte d'Ivoire").first()).toBeVisible()

  /* Stored flow appears in the list */
  await page.goto('/#/qualification')
  await expect(page.getByText("Cacao Côte d'Ivoire")).toBeVisible()
})

test('la navigation au clavier atteint les modules', async ({ page }) => {
  await page.goto('/#/dashboard')
  await page.getByLabel("Nom de l'espace").fill('Clavier')
  await page.getByLabel("Nom de l'espace").press('Enter')
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()

  const nav = page.getByRole('navigation', { name: 'Navigation principale' })
  await nav.getByRole('link', { name: 'Produits' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Périmètre produits' })).toBeVisible()
})

test('vérification rapide sans espace de travail : verdict, échéances et sources', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Suis-je concerné/ })).toBeVisible()

  await page.getByLabel("Taille de l'entreprise").selectOption('large')
  await page.getByLabel('Code NC (facultatif)').fill('1806 10 15')
  await page.getByRole('button', { name: 'Voir mon résultat' }).click()

  await expect(page.getByRole('heading', { name: 'Vous êtes probablement concerné' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Échéances' })).toBeVisible()
  await expect(page.getByText('30/12/2026', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ce qui est attendu de vous' })).toBeVisible()
  await expect(page.locator('[data-citation="ART38"]')).toBeVisible()
  await expect(page.getByText('Aide à la décision, ne constitue pas un conseil juridique').first()).toBeVisible()

  await page.getByRole('link', { name: 'Guide' }).first().click()
  await expect(page.getByRole('heading', { name: /Guide : comment fonctionne/ })).toBeVisible()
})

test('vérification rapide : calcul de la taille, nature du produit et livrables', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Je ne connais pas ma catégorie').click()
  await page.getByLabel('Effectif (moyenne annuelle)').fill('30')
  await page.getByLabel("Chiffre d'affaires net (€)").fill('9000000')
  await page.getByLabel('Total du bilan (€)').fill('4000000')
  await page.getByRole('button', { name: 'Appliquer la catégorie' }).click()
  await expect(page.getByLabel("Taille de l'entreprise")).toHaveValue('small')

  await page.getByLabel('Nature du produit').selectOption('ingredient')
  await page.getByLabel('Code NC (facultatif)').fill('1803 10 00')
  await page.getByRole('button', { name: 'Voir mon résultat' }).click()

  await expect(page.getByRole('heading', { name: 'À produire ou préparer' })).toBeVisible()
  await expect(page.getByTestId('deliverables')).toContainText('Géolocalisation de toutes les parcelles')
  await expect(page.getByText('Ingrédient ou produit intermédiaire : la description').first()).toBeVisible()
})

test('mobile : pas de défilement horizontal, barre de navigation basse et feuille de route', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const overflows = () =>
    page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(await overflows()).toBe(false)

  const bottomNav = page.getByRole('navigation', { name: 'Navigation principale' })
  await expect(bottomNav.getByRole('link', { name: 'Vérifier' })).toBeVisible()
  await expect(bottomNav.getByRole('button', { name: 'Plus' })).toBeVisible()

  await page.getByLabel('Code NC (facultatif)').fill('1806 10 15')
  await page.getByRole('button', { name: 'Voir mon résultat' }).click()
  await expect(page.getByRole('button', { name: /Imprimer ma feuille de route/ })).toBeVisible()
  expect(await overflows()).toBe(false)

  /* The roadmap exists in the DOM but is only displayed when printing. */
  await expect(page.getByTestId('roadmap')).toBeHidden()
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByTestId('roadmap')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Feuille de route RDUE' })).toBeVisible()
})

test('vérification rapide : conversion en espace de travail, rappel de sauvegarde et liste d’étapes', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Code NC (facultatif)').fill('1806 10 15')
  await page.getByRole('button', { name: 'Voir mon résultat' }).click()
  await page.getByRole('button', { name: 'Convertir en espace de travail' }).click()

  await page.getByRole('link', { name: 'Tableau de bord' }).first().click()
  await expect(page.getByTestId('steps')).toBeVisible()
  await expect(page.getByText(/jamais été sauvegardées/)).toBeVisible()
  await expect(page.getByText('Où en êtes-vous ?')).toBeVisible()
})

test('modifier un flux existant et créer un produit depuis l’assistant', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Code NC (facultatif)').fill('1806 10 15')
  await page.getByRole('button', { name: 'Voir mon résultat' }).click()
  await page.getByRole('button', { name: 'Convertir en espace de travail' }).click()
  await expect(page.getByRole('heading', { name: 'Qualification' }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Modifier', exact: true }).first().click()
  await expect(page).toHaveURL(/\/qualification\/flow_[^/]+\/edit/)
  await page.locator('#wizard-label').fill('Flux modifié')
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Suivant' }).click()
  const origin = page.getByRole('combobox', { name: "Quels sont les pays d'origine ?" })
  await origin.fill('Côte d')
  await origin.press('Enter')
  await page.getByRole('button', { name: 'Suivant' }).click()

  await page.getByLabel('Libellé').last().fill('Chocolat noir')
  await page.getByRole('button', { name: 'Créer et ajouter ce produit' }).click()
  await expect(page.getByText('Chocolat noir').first()).toBeVisible()
  while (await page.getByRole('button', { name: 'Suivant' }).isVisible()) {
    await page.getByRole('button', { name: 'Suivant' }).click()
  }
  await page.getByRole('button', { name: 'Terminer' }).click()
  await expect(page).toHaveURL(/\/qualification\/flow_[^/]+$/)
  await page.goto('/#/qualification')
  await expect(page.getByText('Flux modifié')).toHaveCount(1)
})
