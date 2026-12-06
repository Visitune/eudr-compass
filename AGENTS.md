# AGENTS.md — EUDR Compass

Outil web statique (React + TypeScript + Vite) d'aide à la qualification au règlement UE sur la déforestation (RDUE/EUDR). La spécification complète est dans `PRD_EUDR_Compass_v2.md` : la lire avant toute modification.

## Règles impératives

- **Pas de données juridiques inventées** : codes NC, seuils, listes de pays, numéros d'articles. Elles vivent dans `data/legal/` et `data/rules/` avec `source`, `retrievedAt`, `verified`. Inconnu ou non vérifié : `verified: false` + `todo`.
- **Zéro faux négatif** : en cas de doute, le statut est `to_verify`. Jamais `out_of_scope` sans code NC valide. Une entrée d'annexe I préfixée « ex » (`partial: true`) ne conclut jamais `in_scope`.
- **Dates** : l'opérateur en aval et le négociant appliquent le 30/12/2026 **quelle que soit leur taille** ; le report au 30/06/2027 est réservé aux opérateurs (personnes physiques ou micro/petites entreprises établies au 31/12/2024), hors produits EUTR (PRD §7.2).
- **Moteur pur** : `src/engine/` n'importe rien de React ni du DOM. La logique juridique est pilotée par les JSON de `data/rules/`.
- **Aucune donnée utilisateur ne sort du navigateur** : pas d'appel réseau, pas d'analytics, pas de cookies.
- **Aucun texte en dur** dans les composants : tout passe par `src/i18n/{fr,en}.json`.
- **Avertissement** « Aide à la décision, ne constitue pas un conseil juridique » présent sur tout écran de résultat et dans les exports. Ne jamais écrire « conforme » ou « prêt à déclarer ».

## Commandes

```
npm run dev            # serveur de développement
npm run build          # build de production (dist/)
npm test -- --run      # tests unitaires (Vitest)
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint
npm run validate-data  # valide les JSON de data/ avec zod
npm run e2e            # Playwright
```

## Conventions

- TypeScript strict, pas de `any` sans commentaire justificatif.
- Routage `HashRouter` (compatibilité GitHub Pages). Base de build via `VITE_BASE`.
- Une branche et une pull request par milestone du PRD (§13). Commits en anglais, style `type(scope): message`.
- Chaque règle de classification ou de qualification modifiée : ajouter/mettre à jour un test **et** `CHANGELOG-rules.md`.
- Accessibilité : WCAG 2.1 AA, navigation clavier, labels explicites, test axe sur chaque écran principal.

## Workflow

1. Travailler un seul milestone à la fois.
2. Avant de déclarer un milestone terminé : lint, typecheck, tests, build, validate-data verts, et critères d'acceptation du PRD vérifiés un par un.
3. Lister en fin de travail ce qui nécessite une action humaine (vérification juridique, activation de Pages, liaison Netlify).
