# CHANGELOG — règles juridiques

Historique des modifications de `data/rules/`, `data/legal/` et du moteur de qualification/classification.
Convention : toute modification de règle est accompagnée d'un test (Vitest) et d'une entrée ici.
Format inspiré de Keep a Changelog ; versions sémantiques.

## [2.1.6] — 2026-12-06

### Ajouté (textes fournis dans `sources-legales/`)
- **Règlement délégué (UE) 2026/2102**, **règlements d'exécution (UE) 2024/3084 et 2026/1565**, **version consolidée FR du 18.09.2026** du règlement (UE) 2023/1115. Nouvelles citations `REG_2026_2102` (toujours affichée avec l'annexe I), `IMPL_3084` (art. 4 et 7 : présentation des DDS, numéros de référence) et `IMPL_1565` (art. 1er points 3 à 5 : définitions, essences de bois, déclarations simplifiées), rattachées à `OBL_DDS_SUBMIT`, `OBL_PASS_REF` et `OBL_SIMPLIFIED_DECL`. Les trois sources passent à `verified: true`.
- `scripts/apply-fr-annex-labels.py` : les 99 libellés de `annex-i.json` sont désormais en français, repris du texte consolidé FR du 18.09.2026 (les lignes retirées par 2026/2102 reprennent le texte de la consolidation du 26.12.2025). Aucune entrée n'a changé de statut ni de code ; le classement des produits est inchangé.

### Modifié
- La citation `ANNEXE_I` (texte introductif et notes 1 à 5) est extraite du texte consolidé français et non plus de l'anglais.

## [2.1.5] — 2026-12-06

### Ajouté (sources légales récupérées sur EUR-Lex, copies dans `sources-legales/`)
- **Règlement d'exécution (UE) 2025/1093** (`CELEX_32025R1093_FR_TXT.pdf`) : `country-risk.json` n'est plus vide. 139 pays à risque faible et 4 à risque élevé (BY, KP, MM, RU), générés par `scripts/build-country-risk.py` depuis l'annexe ; `verified: true`. Les pays absents (dont BR, ID, CI, CO) restent au niveau standard. Conséquence moteur : l'origine « tous pays à faible risque » (`all_low`) et la règle R20 (opérateur primaire simplifié, établissement à faible risque) deviennent opérantes ; tests `size-deliverables.test.ts` et `data.test.ts`.
- **Directive déléguée (UE) 2023/2775** (`CELEX_32023L2775_FR_TXT.pdf`) : seuils de l'art. 3 de la directive 2013/34/UE (micro 450 k€/900 k€, petite 5 M€/10 M€, moyenne 25 M€/50 M€) désormais `verified: true`, citation `DIR_2775` affichée avec `DIR_ART3` sur chaque résultat. Les États membres peuvent relever les seuils des petites entreprises jusqu'à 7,5 M€/15 M€ : mention dans `todo`.

### Modifié
- `DIR_ART3` n'est plus « non vérifié » : il indique que ses montants (2013) sont remplacés par `DIR_2775`. `REG_2025_1093` contient désormais l'art. 1er et l'annexe en extrait littéral.

## [2.1.4] — 2026-12-06

### Ajouté
- **Livrables par obligation** : champ `deliverables` (FR/EN) dans `obligations.json` pour 10 obligations (art. 4, 4 bis, 5, 9, 10-12, annexe III), repris des extraits littéraux de `citations.json`. Affichés dans la vérification rapide (« À produire ou préparer »). Le contenu de l'annexe II (DDS) n'est pas encore dans `sources-legales/` : la mention renvoie à l'art. 4(2).
- **Aide au calcul de la taille** (`src/engine/size.ts`) : catégorie la plus petite respectée sur deux critères sur trois.
- **Nature du produit** (matière première / ingrédient / produit fini) : information de préparation (art. 9(1)(a) et (d)), sans effet sur la qualification.

### Modifié
- `sme-thresholds.json` : seuils relevés par la directive (UE) 2023/2775 (micro 450 k€ / 900 k€, petite 5 M€ / 10 M€, moyenne 25 M€ / 50 M€). **`verified: false`** : texte à fournir dans `sources-legales/`. Aucun effet sur le moteur de rôle (la taille reste déclarée).

## [2.1.3] — 2026-12-06

### Corrigé
- **Annexe I réelle** : `annex-i.json` (29 lignes d'amorce) est remplacé par les 99 entrées de l'annexe I de la **version consolidée du 18/09/2026** (incluant le règlement délégué (UE) 2026/2102), générées par `scripts/build-annex-from-consolidated.py`. Presque toutes les lignes bois, palmier, caoutchouc et bovins sont des lignes « ex » (partielles) : elles ne concluent jamais « dans le champ ». Les lignes « à compter du 30/12/2027 » sont `added`. Les retraits 4101/4104/4107 sont conservés. Libellés français : reprise du texte anglais, en attendant la version FR consolidée.
- **Sources exactes dans l'application** : `data/legal/citations.json` (31 extraits littéraux générés par `scripts/build-citations.py` depuis `sources-legales/`), `src/engine/citations.ts` et le composant `SourcesPanel` affichés sur chaque résultat et dans le rapport, quel que soit le parcours (rôle, hors champ, à vérifier). Chaque obligation et chaque avertissement renvoie à ses dispositions ; les dispositions sans texte source (règlement 2025/1093, directive 2023/2775) sont affichées « non vérifié ».
- `OBL_COOPERATE_AUTH` ne cite plus l'article 14 (autorités des États membres) mais les art. 4(6), 5(4) et 5(7).
- Tests : `citations.test.ts` ; e2e : le résultat affiche les sources (ART38, ANNEXE_I).

## [2.1.2] — 2026-12-06

### Corrigé
- **Transition EUTR** (art. 37(2) et (3) du règlement (UE) 2023/1115 tel que remplacé par le règlement (UE) 2025/2650, texte lu dans `sources-legales/`) : `W_EUTR_TRANSITION` ne se déclenche plus pour tout bois mais selon deux conditions — produit **avant le 29/06/2023** ET mis sur le marché **à partir du 30/12/2026**. Une date inconnue conserve l'avertissement (zéro faux négatif). Nouvelles questions « produit avant le 29/06/2023 ? » et « période de mise sur le marché ? » (bois uniquement).
- Nouveau `W_EUTR_ART3_FROM_2029` : bois produit avant le 29/06/2023 et mis sur le marché à partir du 31/12/2029 → article 3 du règlement 2023/1115.
- Nouveau `W_EUTR_PROXY` + `dates.json › eutrProxy` (`verified: false`, `todo`) : « bois » reste une approximation des produits de l'annexe du 995/2010.
- Aucun champ « forme juridique » : l'art. 38(3) précise « irrespective of their legal form ».
- Tests : `post.test.ts` (6 combinaisons de dates).
- **Annexe du règlement 995/2010** lue dans `sources-legales/` : `dates.json › eutrAnnex` (`verified: true`) liste les codes NC de l'annexe. Le moteur apparie désormais le code NC du produit (`eutrAnnexMatch`) au lieu de « bois = EUTR ». Les positions 4402, 4404, 4405, 4417, 4419, 4420, 4421, ex 9401, 9403 91 et 9406 10 de l'annexe I du RDUE n'y figurent **pas**. Sans code NC exploitable, hypothèse prudente (`W_EUTR_PROXY`).
- **R20 (micro/petit opérateur primaire)** : exige aussi un établissement dans un pays à faible risque (art. 2(15a)) et accepte une personne physique quelle que soit sa taille. Sans liste `country-risk` renseignée, la règle ne s'applique jamais (voir todo).
- **Obligations** : `operator_simplified` reçoit le système de diligence (art. 12), la collecte (art. 9), l'allègement (art. 13) et l'information des autorités (art. 4(5)) — l'art. 4a(1) ne dispense que de la DDS ; `OBL_ASSIST_CHECKS` s'applique aussi aux opérateurs (art. 4(6)) ; références d'articles corrigées (4(7), 5(3), 5(4)).
- Nouveau `W_TRANSITION_STOCK` (négociants / opérateurs en aval) : produits mis sur le marché pendant la période transitoire, d'après la communication C/2026/3896 §3.
- Tests : `eutr-annex.test.ts`.

## [2.1.1] — 2026-12-06

### Corrigé
- **Ajouts de l'annexe (règlement délégué (UE) 2026/2102)** : `addedProduct` est désormais exposé au moteur de règles et la règle **R00** (`productScope = out_of_scope → out_of_scope`) ne s'applique plus à un produit ajouté non encore en vigueur. Un opérateur en aval qui traite un produit ajouté obtient donc son rôle et la date **30/12/2027**, au lieu d'un rôle `out_of_scope` contradictoire.
- **Retraits d'annexe** : un retrait est définitif. Le classifieur ignore une éventuelle `effectiveTo` sur une entrée `removed` (protection contre une donnée erronée) et `validate-data` refuse désormais cette combinaison. Les entrées 4101, 4104 et 4107 ne portent plus de date de fin.
- **Avertissement de données non vérifiées** : `W_ANNEX_DATA_UNVERIFIED` n'est plus masqué dès qu'**une** entrée est vérifiée ; toutes les entrées de l'annexe doivent l'être (`every` au lieu de `some`), conformément à la règle « zéro faux négatif ».

### Modifié
- Accessibilité : le champ « nom du flux » est associé à un libellé (`Field` + `hideLabel`) au lieu d'un simple placeholder.

## [2.1.0] — 2026-12-06

### Corrigé
- **Dates d'application** (art. 38 du règlement (UE) 2023/1115 tel que remplacé par le règlement (UE) 2025/2650) : le report au **30/06/2027 ne vise que les opérateurs** — personnes physiques, micro et petites entreprises **établies comme telles au 31/12/2024** — et hors produits de l'annexe du règlement (UE) 995/2010 (EUTR). Les **opérateurs en aval et les négociants, quelle que soit leur taille, appliquent le 30/12/2026**. Tests T8, T14, T15, T16.
- **Transition EUTR** : le règlement 995/2010 continue de s'appliquer jusqu'au **31/12/2029** aux produits en bois **produits avant le 29/06/2023 et mis sur le marché à partir du 30/12/2026** (la formulation du PRD était inversée).
- **`OBL_SIMPLIFIED_DD`** (art. 13, « simplified due diligence ») réaffectée à `operator` ; le rôle `operator_simplified` relève de l'**art. 4a** (déclaration simplifiée unique, informations de l'annexe III, identifiant).
- **Annexe I / codes « ex »** : nouveau champ `partial` dans `AnnexIEntry` ; une entrée partielle ne conclut **jamais** `in_scope` (règle 3) ; correspondance par préfixe CN10 → CN8 → position → chapitre.

### Ajouté
- `OBL_PUBLIC_REPORT` (art. 12(3)), `OBL_INFORM_AUTHORITY` (art. 4(5)), `OBL_VERIFY_DD_CONCERN` (art. 5(6)), `OBL_ASSIST_CHECKS` (art. 5(7)) ; `OBL_ACT_ON_CONCERN` étendue à **tous** les opérateurs en aval et négociants (art. 5(5)).
- Règle **R29** : export d'un produit **déjà couvert par une DDS** → `downstream_operator` (déf. art. 2(15b)).
- Règle **R10** : renvoi à l'**art. 7** (premier établissement dans l'Union réputé opérateur) ; avertissement `W_NON_EU_ART7` ; le mandataire de l'art. 6 est facultatif.
- Règle **R20** : condition `producesOwnCommodity` (définition « micro or small primary operator », art. 2(15a)).
- Questionnaire : **Q8 à Q12** (production propre, personne physique, établissement au 31/12/2024, fournisseur opérateur sans numéro, produit exporté déjà couvert).
- Modèle : champs `isNaturalPerson`, `establishedSmeBy31122024`, `producesOwnCommodity`, `exportProductAlreadyCovered`, `supplierKnownOperatorWithoutReference`.
- Sources : règlement (UE) 2024/3234 ; règlement d'exécution (UE) 2024/3084 ; règlement d'exécution (UE) 2025/1093 (classification des pays, art. 29) ; règlement (UE) 2016/429 ; directive 2008/98/CE ; directive 2001/83/CE, règlement (CE) 726/2004, règlement (UE) 2019/6 ; communication C/2026/3896 (20/07/2026) et FAQ de la Commission.

### Vérifié (sans changement)
- Règlement délégué (UE) 2026/2102 : adopté le 13/07/2026, publié au JOUE le 17/09/2026, **en vigueur depuis le 18/09/2026** ; retraits (cuirs 4101/4104/4107, pneus rechapés, semences de soja, caoutchouc 4010/4016, sièges) et ajouts au 30/12/2027 (café soluble, dérivés de palme, langues de bœuf congelées).
- Règlement d'exécution (UE) 2026/1565 : règles du système d'information, déclarations simplifiées, regroupement de références, mode dégradé.

## [2.0.0] — 2026-12-06

- Version initiale du PRD v2.0 : moteur §7, règles R00-R50, catalogue d'obligations, tests T1-T13.
