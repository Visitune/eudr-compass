# EUDR Compass

Outil web statique d'aide à la qualification au règlement européen sur la déforestation
(RDUE / EUDR, règlement (UE) 2023/1115 modifié par le règlement (UE) 2025/2650).

L'application ne dépose aucune déclaration de diligence, ne contacte aucun serveur et ne
constitue pas un conseil juridique. Toutes les données saisies restent dans le navigateur
(IndexedDB).

## Périmètre livré

| Module | Contenu |
|---|---|
| Qualification (M1) | Assistant une question par écran, moteur de règles JSON, date d'application par rôle, obligations, avertissements, trace de décision |
| Rapport et sauvegarde (M2) | Rapport imprimable A4 (`window.print()`), export/import JSON complet avec vérification de la chaîne d'audit |
| Périmètre produits (M3) | Classification par code NC (règles 1-9), date de référence, recherche, import CSV en Web Worker, analyse BOM |
| Registre et journal (M4) | Partenaires, lots, références DDS, journal d'audit à chaînage SHA-256, tableau de bord |
| Mode consultant (M5) | Espaces de travail isolés, sélecteur en en-tête, indicateurs de maturité, export par espace |

## Commandes

```bash
npm install
npm run dev            # serveur de développement
npm run build          # typecheck + build de production (dist/)
npm run preview        # prévisualisation du build
npm test -- --run      # tests unitaires (Vitest)
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint
npm run validate-data  # validation zod des JSON + invariants inter-fichiers
npm run e2e            # Playwright (nécessite npx playwright install)
```

## Données juridiques

Tout est dans `data/` et validé au chargement par zod (`src/data/schemas.ts`).
Chaque fichier porte `source`, `retrievedAt` et `verified`. Tant qu'un jeu est
`verified: false`, l'interface le signale et les résultats portent un avertissement.

| Fichier | État | À faire |
|---|---|---|
| `legal/annex-i.json` | Amorce non vérifiée, 29 entrées au niveau position (retraits datés, historique avant retrait) | Importer la version consolidée EUR-Lex via `npm run import-annex-i -- <fichier.csv>` |
| `legal/signals.json` | Amorce non vérifiée | Enrichir et relire |
| `legal/country-risk.json` | Listes vides (tout pays = risque standard) | Importer le règlement d'exécution (UE) 2025/1093 via `npm run import-country-risk -- <fichier.csv>` |
| `legal/sme-thresholds.json` | Seuils 2013/34/UE, non vérifiés | Relire |
| `legal/legal-sources.json` | 15 sources EUR-Lex | Compléter si de nouveaux textes sortent |
| `rules/qualification.json` | 9 règles R00-R50 (v2.1.1), non vérifiées | Relecture juridique |
| `rules/obligations.json` | 19 obligations, non vérifiées | Relecture juridique |
| `rules/dates.json` | Article 38 (2025/2650), vérifié | — |

Les scripts d'import ne font aucun appel réseau : le CSV est produit et relu par un humain.

## Règles structurantes du moteur

- `src/engine/` est pur (aucun import React ni DOM) et piloté par les JSON de `data/rules/`.
- Zéro faux négatif : un produit sans code NC n'est jamais `out_of_scope` ; une entrée
  `partial: true` (préfixe « ex ») n'est jamais `in_scope` ; toute ambiguïté devient
  `to_verify`.
- Dates (art. 38) : 30/12/2026 par défaut ; report au 30/06/2027 réservé aux opérateurs
  personnes physiques ou micro/petites entreprises établies comme telles au 31/12/2024,
  hors produits EUTR ; 30/12/2027 pour les produits ajoutés par le règlement délégué
  (UE) 2026/2102. Opérateurs en aval et négociants : 30/12/2026 quelle que soit la taille.
- Chaque résultat embarque `rulePackVersion`, `computedAt`, `legalRefs` et `decisionTrace`.

## Confidentialité

Aucun appel réseau avec des données utilisateur, pas de cookie, pas de traceur, pas
d'analytics. La CSP est posée en `<meta>` dans `index.html` (GitHub Pages) et en en-tête
dans `netlify.toml`. Les CSV sont lus localement, dans un Web Worker.

## Tests

État au 6 décembre 2026 : `typecheck`, `lint`, `validate-data`, `build` verts ; **79 tests
Vitest** et **5 tests Playwright** passent.

- `src/engine/__tests__/qualification.test.ts` : scénarios T1-T18 du PRD §7.6 + dates §7.2.
- `src/engine/__tests__/classification.test.ts` : règles 1-9 du PRD §6.3.
- `src/engine/__tests__/post.test.ts` : chaque étape de post-traitement.
- `src/db/__tests__/audit.test.ts` : vecteurs SHA-256 et chaîne d'audit (altération détectée).
- `src/data/__tests__/data.test.ts` : schémas, invariants, entrées partielles jamais `in_scope`.
- `src/i18n/__tests__/i18n.test.ts` : parité FR/EN, aucune formulation de conformité.
- `src/utils/__tests__/download.test.ts` : BOM, séparateur, échappement, ligne d'avertissement, schéma de sauvegarde.
- `src/components/__tests__/ui.test.tsx` : composants de base (jsdom).
- `e2e/` : parcours de qualification, import CSV, filtre, export, persistance.

## Écarts assumés par rapport au PRD

- **XLSX** : remplacé par du CSV à BOM UTF-8 (compatible Excel) pour éviter la dépendance
  ExcelJS + Vite. Les exports de produits et de sauvegarde sont en CSV/JSON.
- **PWA hors-ligne** : non livrée (M5 optionnel). L'application fonctionne hors-ligne après
  chargement, sans service worker.
- **axe-core** : les tests d'accessibilité automatiques ne sont pas branchés ; l'accessibilité
  repose sur les rôles ARIA, le focus visible et les contrastes Tailwind.
- **Rapport de maturité** : présenté sous forme d'indicateurs dans le tableau de bord, sans
  génération de document séparé.

## Actions humaines restantes

1. Faire relire `rules/qualification.json`, `rules/obligations.json`, `legal/signals.json` et
   `legal/sme-thresholds.json` par un juriste, puis passer `verified: true`.
2. Importer l'annexe I consolidée depuis EUR-Lex (`npm run import-annex-i`) et le classement
   des pays (`npm run import-country-risk`).
3. Créer le dépôt Git, pousser sur `main`, activer GitHub Pages (Settings → Pages → GitHub
   Actions) et, si besoin, lier le dépôt à Netlify.
4. Installer les navigateurs Playwright en local et en CI : `npx playwright install chromium`.
5. Vérifier la CSP en production (les `ws://localhost:*` du `<meta>` ne servent qu'au HMR).
