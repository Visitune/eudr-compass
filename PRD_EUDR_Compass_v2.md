# PRD v2 — EUDR Compass (RDUE)

Outil web d'aide à la qualification, au périmètre produits et au suivi des références de diligence raisonnée.

- **Version** : 2.1 — 6 décembre 2026
- **Statut** : prêt pour développement par agent de code (OpenCode ou équivalent)
- **Cadre juridique** : règlement (UE) 2023/1115 modifié par le règlement (UE) 2025/2650 ; règlement d'exécution (UE) 2026/1565 (système d'information, modifiant le règlement d'exécution (UE) 2024/3084) ; règlement délégué (UE) 2026/2102 (annexe I, en vigueur depuis le 18/09/2026) ; règlement d'exécution (UE) 2025/1093 (classification des pays au titre de l'article 29) ; directive 2013/34/UE (seuils PME) ; communication C/2026/3896 du 20/07/2026 (document d'orientation et FAQ de la Commission).
- **Langue du produit** : FR et EN. **Langue du code** : anglais (identifiants, commentaires, commits).
- **Révision 2.1 (6 décembre 2026)** : vérification des références sur EUR-Lex et corrections — date d'application de l'article 38(3) (réservée aux opérateurs), transition EUTR, catalogue d'obligations (art. 4(5), 4a, 5(1), 5(5)-(7), 12(3), 13), gestion des codes « ex » de l'annexe I, sources juridiques complétées.

> **Avertissement produit (à afficher partout où un résultat est présenté)** : « Aide à la décision, ne constitue pas un conseil juridique. La responsabilité de la conformité incombe à l'opérateur. »

---

## 0. Comment utiliser ce document (consignes à l'agent de code)

1. Lire ce PRD en entier avant de coder. Le suivre milestone par milestone (§13). Ne pas passer au milestone suivant tant que les critères d'acceptation du courant ne sont pas verts.
2. **Ne jamais inventer de données juridiques** (codes NC, seuils, listes de pays, numéros d'articles). Toute donnée juridique vit dans `/data/legal/*.json` avec les champs `source`, `retrievedAt`, `verified` (booléen). Si une donnée n'est pas fournie ici ou vérifiable, mettre `verified: false` et un champ `todo`.
3. La logique juridique est dans des fichiers de règles versionnés (§7), pas dans les composants React.
4. En cas de doute dans un calcul de périmètre ou de rôle, le résultat est **« à vérifier »**, jamais « non concerné » (zéro faux négatif).
5. Aucune donnée utilisateur ne quitte le navigateur dans le MVP (§9).
6. Écrire les tests en même temps que le code. Les scénarios du §7.5 sont des tests obligatoires.

---

## 1. Contexte et problème

Les industriels agroalimentaires, importateurs et négociants ne savent pas toujours : (1) s'ils sont concernés par le RDUE et avec quel rôle, (2) quels de leurs produits sont couverts (codes NC), (3) quelles preuves et références collecter.

**Évolution juridique clé qui structure le produit** : depuis le règlement 2025/2650, la diligence raisonnée complète (collecte, risque, atténuation, DDS) pèse sur l'opérateur qui met le produit sur le marché de l'UE ou l'exporte. Les opérateurs en aval (« downstream operators », c'est-à-dire ceux qui mettent sur le marché ou exportent des produits fabriqués à partir de produits déjà couverts par une DDS ou une déclaration simplifiée) et les négociants ne déposent plus de DDS. Ils collectent et conservent des informations (5 ans) ; seul le **premier** aval conserve les numéros de référence reçus, et cette obligation est passive. Les opérateurs s'enregistrent dans le système d'information ; les opérateurs en aval et les négociants ne s'y enregistrent que s'ils ne sont pas des PME (art. 5(2)). Les **micro ou petits opérateurs primaires** (personne physique ou micro/petite entreprise établie dans un pays classé à faible risque, qui produit elle-même) déposent une déclaration simplifiée unique et reçoivent un identifiant de déclaration (art. 2(15a) et 4a).

**Conséquence** : la grande majorité des industriels agroalimentaires sont des acteurs en aval avec des obligations légères mais à documenter. Le produit doit d'abord leur servir à se qualifier et à tenir un registre propre. La diligence complète est un second temps, pour les importateurs.

## 2. Objectifs et indicateurs

| Objectif | Indicateur | Cible |
|---|---|---|
| Qualification rapide | Temps pour obtenir un rôle, une date et une liste d'obligations | < 10 min |
| Fiabilité du périmètre | Part de produits correctement classés sur le jeu de test de l'annexe B | ≥ 90 %, **0 faux négatif** |
| Registre | Part de lots avec référence DDS renseignée (quand applicable) | suivi dans le tableau de bord |
| Traçabilité | Décisions horodatées avec version des règles utilisée | 100 % |

## 3. Utilisateurs

- **Responsable qualité / achats / conformité** d'un industriel agroalimentaire (cas principal).
- **Importateur / négociant**.
- **Consultant / auditeur food safety** en mode multi-clients (différenciateur du produit).

## 4. Périmètre

### 4.1 MVP (statique, sans backend)

- **A. Qualification** de l'entité par flux.
- **B. Périmètre produits** : recherche NC, import CSV, analyse de nomenclature (BOM).
- **C-lite. Registre aval** : fournisseurs, clients, références DDS et identifiants de déclaration simplifiée, liés aux lots.
- **D. Pilotage** : tableau de bord, exports, journal d'audit à chaînage de hachage.
- **Mode consultant** : espaces de travail multiples, stockés localement, export/import JSON.

### 4.2 V1 (nécessite un backend)

Portail fournisseur par lien sécurisé, collecte de géolocalisation et de preuves, scoring de risque, plan d'actions d'atténuation. Backend envisagé : Supabase (Postgres + PostGIS + auth) et fonctions Netlify. Spécifié en annexe C, **hors MVP**.

### 4.3 Exclu pour l'instant

Dépôt automatisé de DDS via l'API du système d'information, analyse satellitaire propriétaire, intégrations ERP. À réévaluer en V2. Une vérification en lecture seule des références reçues via l'API de vérification de déclaration de la Commission (opérateurs en aval et négociants) est une piste V1 : vérifier d'abord ses conditions d'accès et d'authentification.

---

## 5. Module A — Qualification de l'entité (par flux)

### 5.1 Principe

L'**entité** (l'entreprise) peut avoir plusieurs **flux**. Un flux = une activité × un produit de base × des pays d'origine. La qualification se fait par flux. Le rapport final agrège les flux.

### 5.2 Questionnaire (une question par écran, aide contextuelle sur chaque question)

**Niveau entité** :
1. Établissement : `eu` | `non_eu`. Si `non_eu` : mandataire dans l'UE (`hasEuRepresentative`). Rappel : le mandat est **facultatif** (art. 6) ; et en vertu de l'art. 7, lorsqu'une personne établie hors Union place des produits sur le marché, la **première personne établie dans l'Union** qui les met à disposition est réputée opérateur.
2. Taille : `micro` | `small` | `medium` | `large`. Aide : critères de la directive comptable 2013/34/UE (seuils en config, `verified: false`, §7.4), « quelle que soit la forme juridique ». Option : calculateur à partir de effectif / CA / bilan.

**Niveau flux** :
3. Activité (un seul choix par flux) :
   - `first_placing` : première mise sur le marché de l'UE (import ou production dans l'UE).
   - `export_first` : exportation directe d'un produit pertinent.
   - `downstream_processing` : transformation de produits déjà mis sur le marché, y compris l'export de produits fabriqués à partir de produits déjà couverts par une DDS ou une déclaration simplifiée.
   - `trading` : négoce sans transformation.
   - `primary_production` : producteur (opérateur primaire).
4. Produit de base : `cattle` | `cocoa` | `coffee` | `oil_palm` | `rubber` | `soy` | `wood`. Lien vers le module B pour vérifier le produit exact.
5. Pays d'origine : liste d'ISO2. Le niveau de risque est dérivé de `data/legal/country-risk.json` (classement par pays **ou par partie de pays**, art. 29). Résultat dérivé : `all_low` | `mixed_or_standard` | `has_high`.
6. Fournisseur direct = opérateur amont (reçoit-on des références DDS ?) : `yes` | `no` | `unknown`. Question **informative** : la présomption de bonne foi (« aucune référence reçue ⇒ le fournisseur n'est pas un opérateur ») découle de la **communication C/2026/3896 et de la FAQ 3.4/3.5 de la Commission**, pas du texte du règlement.
7. Statut du produit (issu du module B) : `in_scope` | `out_of_scope` | `to_verify`.

**Questions additionnelles nécessaires aux règles (v2.1)** :
- **Q8** — Produisez-vous vous-même la matière première sur vos parcelles (ou, pour les bovins, dans vos établissements) ? `yes` | `no` | `unknown`. Condition de la définition « micro or small primary operator » (art. 2(15a)).
- **Q9** — Êtes-vous une personne physique ? `true` | `false`. Condition de la date différée de l'art. 38(3).
- **Q10** — Votre entreprise était-elle déjà une micro ou petite entreprise (ou une personne physique) **au 31 décembre 2024** ? `yes` | `no` | `unknown`. Seconde condition de l'art. 38(3).
- **Q11** — Savez-vous que votre fournisseur est un opérateur amont qui ne vous transmet **pas** de numéro de référence ? `yes` | `no` | `unknown`. Si `yes` : **avertissement bloquant**, ne pas mettre le produit sur le marché (art. 5(1)).
- **Q12** — Le produit exporté est-il **déjà couvert** par une DDS ou un identifiant de déclaration ? `yes` | `no` | `unknown`. Si `yes` : l'exportateur est un opérateur en aval, pas un opérateur (déf. art. 2(15b)).

### 5.3 Sortie : `QualificationResult`

```ts
type Role =
  | "operator"             // diligence complète + DDS
  | "operator_simplified"  // micro/petit primaire, pays à faible risque
  | "downstream_operator"
  | "trader"
  | "out_of_scope"
  | "to_verify";

interface QualificationResult {
  flowId: string;
  role: Role;
  applicationDate: string;          // ISO date
  obligations: string[];            // ids du catalogue §7.3
  mustRegisterInInformationSystem: boolean;
  warnings: string[];               // ids de messages i18n
  legalRefs: { label: string; ref: string; verified: boolean }[];
  decisionTrace: { ruleId: string; matched: boolean }[];
  rulePackVersion: string;
  computedAt: string;
}
```

### 5.4 Règles de gestion

- Date d'application selon le rôle, la taille, la qualité de personne physique, la date d'établissement et le produit : voir §7.2.
- Chaque résultat affiche les références juridiques (`legalRefs`), l'avertissement produit et la version du jeu de règles.
- Un résultat `to_verify` est un état normal : il liste ce qu'il faut clarifier (pas d'erreur).
- Export du rapport : voir module D.

---

## 6. Module B — Périmètre produits

### 6.1 Données

`data/legal/annex-i.json` : une entrée par code NC (8 chiffres quand disponible, sinon sous-position ou position), construite à partir de l'annexe I du règlement 2023/1115 **telle que modifiée par le règlement délégué 2026/2102**. Le contenu exact des codes n'est pas fourni dans ce PRD : l'agent doit créer le schéma, un jeu d'amorce clairement marqué `verified: false`, et un script `scripts/import-annex-i.ts` qui lit un CSV préparé par l'humain depuis la **version consolidée EUR-Lex** (CELEX 02023R1115, à jour après le 18/09/2026). **Ne pas inventer de codes.**

```ts
interface AnnexIEntry {
  cn: string;                       // "1806" | "1806 31 00" ...
  level: "chapter" | "heading" | "subheading" | "cn8";
  partial?: boolean;                // entrée « ex » : ne couvre qu'une partie de la position → jamais in_scope
  commodity: Commodity;
  label: { fr: string; en: string };
  status: "in_scope" | "removed" | "added";
  effectiveFrom: string;            // ISO ; ajouts 2026/2102 : 2027-12-30 ; retraits 2026/2102 : 2026-09-18
  effectiveTo?: string;
  exemptionHints?: ExemptionKind[]; // "waste" | "second_hand" | "packaging" | "samples" | "medicinal"
  source: string;                   // ex. "Reg. 2026/2102, annexe"
  verified: boolean;
}
```

Changements de l'annexe (vérifiés sur EUR-Lex le 06/12/2026) :
- **Retirés** (effet au 18/09/2026) : cuirs et peaux de bovins (4101, 4104, 4107), pneus rechapés, semences de soja pour semis, certains articles en caoutchouc vulcanisé (4010, 4016), sièges d'avions et de véhicules.
- **Ajoutés** (applicables à partir du **30/12/2027**) : café soluble (2101 11), certains dérivés d'huile de palme (ex 1516 20, ex 1518 00, glycérol, acides et alcools gras, savons), langues de bœuf congelées (ex 0206 21 00).
- **Exemptions ciblées** : déchets, produits d'occasion, matériaux d'emballage, échantillons et produits d'analyse, produits utilisés dans les médicaments. Traiter comme `to_verify` tant que la règle exacte n'est pas validée.
- Imprimés (chapitre 49) sortis de l'annexe depuis 2025/2650.

> **Statut vérifié** : le règlement délégué 2026/2102 a été adopté le 13/07/2026, publié au JOUE le 17/09/2026 et est **en vigueur depuis le 18/09/2026** (aucune objection du Parlement ni du Conseil). Les retraits et clarifications s'appliquent depuis cette date ; les ajouts au 30/12/2027. Le champ `effectiveFrom` porte l'information et le moteur évalue le statut **à une date de référence** choisie par l'utilisateur (par défaut : aujourd'hui).

### 6.2 Fonctionnalités

1. **Recherche** par code NC/SH (préfixe accepté) ou par libellé (Fuse.js, FR/EN, tolérance aux accents). Exemples à couvrir en test : chocolat, margarine, café, huile de palme, soja, bœuf, bois.
2. **Classification d'un produit** : `in_scope` | `out_of_scope` | `to_verify` + justification textuelle + référence de l'entrée d'annexe.
3. **Import CSV** (colonnes minimales : `sku`, `label`, `cn?`) : tableau de résultats, filtres, export CSV/XLSX.
4. **Analyse de nomenclature (BOM)** : import CSV (`product_sku`, `ingredient`, `percent?`) ; détection par dictionnaire de signaux (§6.4).
5. **Date de référence** : sélecteur pour voir l'effet du 30/12/2027.
6. Historique daté des décisions de classification (voir §8, journal d'audit).

### 6.3 Règles de classification (déterministes, testables)

Évaluer dans cet ordre, premier match gagnant :

1. Code NC fourni et invalide (format) → `to_verify` ("code illisible").
2. Code NC fourni, correspond à une entrée `status: removed` valide à la date de référence → `out_of_scope` avec justification « retiré de l'annexe I par … ».
3. Code NC fourni, correspond exactement à une entrée en vigueur à la date de référence **et non partielle** (`partial` absent ou faux) → `in_scope`. Si l'entrée a `exemptionHints` → `to_verify` avec les pistes d'exemption. Si l'entrée est `partial: true` (préfixe « ex ») → `to_verify` (« position partielle : sous-position à confirmer »).
4. Code NC fourni, correspond à une entrée `added` pas encore en vigueur à la date de référence → `out_of_scope` **avec avertissement daté** (« concerné à partir du 30/12/2027 »).
5. Code NC fourni, sa position (4 chiffres) ou son chapitre contient des entrées de l'annexe mais pas ce code exact → `to_verify` (sous-position à contrôler).
6. Code NC fourni, aucune entrée sur la position ni le chapitre, et aucun signal de libellé (§6.4) → `out_of_scope`.
7. Code NC fourni, aucune entrée, mais signal de libellé → `to_verify`.
8. Pas de code NC, signal de libellé → `to_verify`.
9. Pas de code NC, aucun signal → `to_verify` avec message « code NC requis pour conclure ». **Ne jamais conclure `out_of_scope` sans code NC.**

**Correspondance des codes** : un code à 10 chiffres est ramené à 8, puis 6, puis 4 chiffres (préfixe) avant comparaison ; une entrée `partial: true` ne produit **jamais** `in_scope` : elle est traitée par la règle 5 (position partielle → `to_verify`). Normaliser les formats (suppression des espaces et points : `18063100` ≡ `1806 31 00`).

### 6.4 Dictionnaire de signaux (BOM et libellés)

`data/legal/signals.json`, FR + EN, avec un champ `commodity` et un champ `note`. Un signal **déclenche une vérification**, il ne conclut pas que le produit est couvert : la décision finale repose sur le code NC du produit ou de l'ingrédient.

Amorce (`verified: false`) :
- **Palme** : huile de palme, palmiste, palm kernel, stéarine/oléine de palme, glycérine ou glycérol, mono- et diglycérides (E471), esters d'acides gras (E472), polysorbates (E432-E436), E476. Note : l'origine végétale peut être palme, colza, soja ou autre.
- **Cacao** : cacao, beurre de cacao, pâte de cacao, chocolat, masse de cacao.
- **Soja** : soja, tourteau de soja, huile de soja, protéine de soja. Note pour « lécithine de soja » (E322) : signal soja, mais **ne pas supposer qu'elle est dans l'annexe**, trancher par le code NC.
- **Café** : café, café soluble (ajouté à partir de 2027).
- **Bœuf et bovins** : bœuf, veau, viande bovine, gélatine bovine (à vérifier), langue de bœuf.
- **Caoutchouc**, **bois** (bois, carton, papier, charbon de bois, palette).

Chaque ligne de BOM résulte en : `signal_detected` (avec liste des signaux et du produit de base) ou `no_signal_detected`. L'interface affiche toujours : « Absence de signal ≠ non concerné. La liste n'est pas exhaustive. »

---

## 7. Moteur de règles juridiques

### 7.1 Principe

- Code TypeScript pur, **sans dépendance à React**, dans `src/engine/`. Fonctions pures `qualify(flow, entity, ctx) → QualificationResult` et `classifyProduct(input, ctx) → ProductResult`.
- Paramètres juridiques et règles dans `data/rules/` (JSON validé par zod au chargement).
- Chaque jeu de règles a `version` (semver) et `effectiveFrom`. Le résultat stocke la version utilisée.
- Mise à jour du droit = modification des JSON + test + `CHANGELOG-rules.md`, **sans toucher aux composants**.

### 7.2 Dates d'application (`data/rules/dates.json`)

Base juridique : article 38 du règlement 2023/1115 **tel que remplacé par le règlement (UE) 2025/2650**.

| Condition | Date |
|---|---|
| Opérateur (`first_placing`, `export_first`, `primary_production`) `large` ou `medium` | 2026-12-30 |
| Opérateur `micro`/`small` **ou personne physique**, **établi(e) comme tel(le) au plus tard le 31/12/2024**, hors produits de l'annexe du règlement 995/2010 (EUTR) | 2027-06-30 |
| Opérateur `micro`/`small` **non établi au 31/12/2024** | 2026-12-30 |
| `downstream_operator` et `trader`, **quelle que soit la taille** | 2026-12-30 |
| Produits de l'annexe du règlement (UE) 995/2010 (EUTR), tous rôles et toutes tailles | 2026-12-30 |
| Produit ajouté à l'annexe I par 2026/2102 | 2027-12-30 (surcharge, s'applique à tous) |

Points de vigilance :
- Le report au 30/06/2027 de l'article 38(3) ne vise **que les opérateurs** (personnes physiques, micro ou petites entreprises **établies comme telles au 31/12/2024**). Les opérateurs en aval et les négociants, **même petits**, appliquent le **30/12/2026**.
- La ligne « bois » est un proxy pour « produits de l'annexe du règlement 995/2010 (EUTR) » (`verified: false`, à valider). Avertissement EUTR : le règlement 995/2010 est abrogé au 30/12/2026 mais **continue de s'appliquer jusqu'au 31/12/2029 aux produits en bois produits avant le 29/06/2023 et mis sur le marché à partir du 30/12/2026**.

### 7.3 Catalogue d'obligations (`data/rules/obligations.json`)

Chaque obligation a : `id`, libellé FR/EN, `description`, `legalRef` (`verified` booléen) et `appliesTo` (rôles).

| id | Libellé court | Rôles |
|---|---|---|
| `OBL_DD_SYSTEM` | Système de diligence raisonnée et revue annuelle | operator |
| `OBL_PUBLIC_REPORT` | Rapport public annuel sur le système de diligence (art. 12(3) ; non-PME, hors personne physique) | operator |
| `OBL_COLLECT_INFO` | Collecte des informations de diligence (produit, géolocalisation, légalité, date de production) | operator |
| `OBL_RISK_ASSESS` | Évaluation des risques | operator |
| `OBL_MITIGATE` | Atténuation des risques | operator |
| `OBL_SIMPLIFIED_DD` | Diligence allégée : exemption des art. 10 et 11 lorsque toutes les matières premières proviennent de pays classés à faible risque (art. 13) | operator |
| `OBL_DDS_SUBMIT` | Dépôt de la DDS avant mise sur le marché ou export | operator |
| `OBL_PASS_REF` | Transmettre le numéro de référence (ou l'identifiant de déclaration) aux opérateurs en aval et aux négociants | operator, operator_simplified |
| `OBL_SIMPLIFIED_DECL` | Déclaration simplifiée unique (informations de l'annexe III) et identifiant de déclaration ; géolocalisation remplaçable par l'adresse postale ; exemption si les données existent déjà dans une base nationale (art. 4a(4)) | operator_simplified |
| `OBL_COLLECT_PARTNERS` | Collecter et conserver les coordonnées des fournisseurs directs et des clients directs (condition préalable à la mise sur le marché, art. 5(1)) | downstream_operator, trader |
| `OBL_COLLECT_REF` | Si premier en aval : collecter et conserver les références DDS ou identifiants de déclaration reçus (obligation passive, voir ci-dessous) | downstream_operator, trader |
| `OBL_INFORM_AUTHORITY` | Informer immédiatement les autorités et les acheteurs en cas d'information nouvelle ou de préoccupation fondée | operator |
| `OBL_ACT_ON_CONCERN` | Informer les autorités et les clients en cas d'information nouvelle ou de préoccupation fondée | downstream_operator, trader |
| `OBL_VERIFY_DD_CONCERN` | Non-PME : vérifier que la diligence a été exercée et ne pas mettre sur le marché en cas de risque non négligeable | downstream_operator, trader (non-PME) |
| `OBL_ASSIST_CHECKS` | Fournir toute l'assistance nécessaire aux contrôles des autorités (art. 5(7)) | downstream_operator, trader |
| `OBL_NO_NONCOMPLIANT` | Ne pas mettre sur le marché de produit non conforme | tous |
| `OBL_REGISTER_IS` | S'enregistrer dans le système d'information | operator, operator_simplified ; downstream/trader si non-PME |
| `OBL_RETAIN_5Y` | Conserver les informations 5 ans | tous |
| `OBL_COOPERATE_AUTH` | Fournir les informations aux autorités compétentes sur demande | tous |

**Précisions juridiques à implémenter** :
- **PME = micro, petite et moyenne entreprise.** Seules les entreprises `large` sont « non-PME » (art. 5(2)).
- L'obligation de collecter les références ne vise que le **premier** opérateur ou négociant en aval, et elle est **passive** : c'est l'opérateur amont qui doit transmettre. Si aucune référence n'est reçue, l'utilisateur peut présumer de bonne foi que son fournisseur n'est pas un opérateur amont — **source : communication C/2026/3896 et FAQ 3.4/3.5**, et non le texte du règlement. Les opérateurs plus en aval conservent seulement les informations sur leurs clients directs.
- **Exception bloquante (art. 5(1))** : si le premier aval **sait** que son fournisseur est un opérateur amont et que celui-ci ne transmet pas le numéro, il ne peut pas mettre le produit sur le marché ni l'exporter. C'est l'objet de la question Q11 et de l'avertissement bloquant.
- **Ne pas confondre** : `operator_simplified` = « micro or small primary operator » (art. 2(15a) et 4a : **déclaration simplifiée unique**, pas de DDS) ; `OBL_SIMPLIFIED_DD` = « simplified due diligence » (art. 13 : dispense d'évaluation et d'atténuation des risques pour **tout opérateur** dont les matières premières viennent exclusivement de pays à faible risque, avec contrôle du risque de contournement ou de mélange).
- Les informations à collecter sont celles des données commerciales courantes (factures, etc.).

### 7.4 Données de configuration (`data/legal/*.json`, tous `verified: false` au départ)

- `sme-thresholds.json` : seuils de la directive 2013/34/UE (effectif, CA, bilan) par catégorie, « quelle que soit la forme juridique ». Prévoir l'exception de l'art. 2(15a) (entreprise dépassant les seuils mais dont la part liée aux produits concernés reste sous les seuils) → `to_verify`.
- `country-risk.json` : classification de risque par pays (faible / standard / élevé), **par pays ou par partie de pays**. Source identifiée : **règlement d'exécution (UE) 2025/1093 du 22/05/2025** (art. 29 du règlement 2023/1115) ; seuls les pays à faible risque et à risque élevé y sont listés, le standard est la catégorie résiduelle. Amorce vide + script d'import CSV + date de version affichée (classement révisable).
- `annex-i.json`, `signals.json` : voir §6.
- `legal-sources.json` : liste des textes (titre, référence, URL EUR-Lex, date de consultation). Doit contenir au minimum : règlement (UE) 2023/1115 ; règlement (UE) 2024/3234 ; règlement (UE) 2025/2650 ; règlement délégué (UE) 2026/2102 ; règlement d'exécution (UE) 2024/3084 ; règlement d'exécution (UE) 2026/1565 ; règlement d'exécution (UE) 2025/1093 ; règlement (UE) 995/2010 (EUTR) ; règlement (UE) 2016/429 (traçabilité animale) ; directive 2013/34/UE ; directive 2008/98/CE (déchets) ; directive 2001/83/CE, règlement (CE) 726/2004 et règlement (UE) 2019/6 (exemption médicament) ; communication C/2026/3896 du 20/07/2026 et FAQ de la Commission.

### 7.5 Règles de qualification (`data/rules/qualification.json`)

Format : liste ordonnée, **premier match gagnant**. Conditions : `all` / `any` de `{field, op, value}` avec `op ∈ eq, ne, in, notIn`. Champs supplémentaires utilisés par les règles v2.1 : `producesOwnCommodity`, `isNaturalPerson`, `establishedSmeBy31122024`, `exportProductAlreadyCovered`, `supplierKnownOperatorWithoutReference`.

```json
{
  "version": "2.1.0",
  "effectiveFrom": "2026-12-06",
  "rules": [
    { "id": "R00", "when": { "all": [{ "field": "productScope", "op": "eq", "value": "out_of_scope" }] },
      "then": { "role": "out_of_scope" } },

    { "id": "R10", "when": { "all": [
        { "field": "establishment", "op": "eq", "value": "non_eu" },
        { "field": "activity", "op": "in", "value": ["first_placing", "export_first"] } ] },
      "then": { "role": "to_verify", "warnings": ["W_NON_EU_ART7"] } },

    { "id": "R20", "when": { "all": [
        { "field": "activity", "op": "eq", "value": "primary_production" },
        { "field": "producesOwnCommodity", "op": "eq", "value": "yes" },
        { "field": "size", "op": "in", "value": ["micro", "small"] },
        { "field": "originRisk", "op": "eq", "value": "all_low" } ] },
      "then": { "role": "operator_simplified" } },

    { "id": "R11", "when": { "all": [
        { "field": "establishment", "op": "eq", "value": "non_eu" },
        { "field": "activity", "op": "eq", "value": "primary_production" } ] },
      "then": { "role": "to_verify", "warnings": ["W_NON_EU_PRODUCER"] } },

    { "id": "R21", "when": { "all": [{ "field": "activity", "op": "eq", "value": "primary_production" }] },
      "then": { "role": "operator", "warningsIf": { "sizeIn": ["micro", "small"], "warning": "W_SIMPLIFIED_NOT_ELIGIBLE" } } },

    { "id": "R29", "when": { "all": [
        { "field": "activity", "op": "eq", "value": "export_first" },
        { "field": "exportProductAlreadyCovered", "op": "eq", "value": "yes" } ] },
      "then": { "role": "downstream_operator", "warnings": ["W_EXPORT_COVERED"] } },

    { "id": "R30", "when": { "all": [{ "field": "activity", "op": "in", "value": ["first_placing", "export_first"] }] },
      "then": { "role": "operator" } },

    { "id": "R40", "when": { "all": [{ "field": "activity", "op": "eq", "value": "downstream_processing" }] },
      "then": { "role": "downstream_operator" } },

    { "id": "R50", "when": { "all": [{ "field": "activity", "op": "eq", "value": "trading" }] },
      "then": { "role": "trader" } }
  ],
  "postProcessing": [
    "attachObligationsByRole",
    "computeApplicationDate(rôle, taille, personne physique, établi au 31/12/2024, produits EUTR, surcharge 2027-12-30 — voir §7.2)",
    "setRegistrationFlag(size == 'large' for downstream_operator|trader; always for operator and operator_simplified)",
    "addWarningIfProductScopeToVerify",
    "addWarningIfSupplierUpstreamUnknownForFirstDownstream",
    "addBlockingWarningIfKnownOperatorWithoutReference(Q11)",
    "addEutrTransitionWarningIfWood"
  ]
}
```

Note R10 : l'art. 6 (mandataire) étant **facultatif** et l'art. 7 réputant opérateur la **première personne établie dans l'Union**, le message `W_NON_EU_ART7` doit expliquer que c'est probablement l'importateur ou le mandataire établi dans l'UE qui porte les obligations. Note R20 : la définition de l'art. 2(15a) couvre aussi les opérateurs établis **hors** Union ; un micro/petit producteur primaire de pays à faible risque est donc bien `operator_simplified`, et R11 ne vise que les cas non couverts par R20.

Les `postProcessing` sont des fonctions TypeScript nommées dans `src/engine/post/`, chacune testée à part.

### 7.6 Scénarios de test obligatoires (Vitest, `src/engine/__tests__/qualification.test.ts`)

| # | Entrée | Résultat attendu |
|---|---|---|
| T1 | EU, large, `first_placing`, cacao, origine standard | `operator`, 2026-12-30, obligations DD complètes + DDS, enregistrement oui |
| T2 | EU, medium, `downstream_processing`, soja | `downstream_operator`, 2026-12-30, **pas de DDS**, enregistrement **non** (PME) |
| T3 | EU, large, `trading`, café | `trader`, 2026-12-30, enregistrement oui, `OBL_ACT_ON_CONCERN` présent |
| T4 | EU, small, `primary_production`, produit par l'exploitant, établi comme petit depuis 2020, bovins, origine FR (faible risque) | `operator_simplified`, 2027-06-30, `OBL_SIMPLIFIED_DECL` |
| T5 | EU, small, `primary_production`, produit par l'exploitant, établi comme petit depuis 2020, bois, origine FR | `operator_simplified`, **2026-12-30**, avertissement transition EUTR |
| T6 | EU, small, `primary_production`, produit par l'exploitant, bovins, une origine à risque standard | `operator`, 2027-06-30, avertissement `W_SIMPLIFIED_NOT_ELIGIBLE` |
| T7 | `non_eu`, `first_placing` | `to_verify`, `W_NON_EU_ART7` (art. 7 : premier établi dans l'UE réputé opérateur) |
| T8 | EU, small, `trading`, cacao | `trader`, **2026-12-30** (l'art. 38(3) ne vise que les opérateurs), enregistrement non |
| T9 | produit `out_of_scope` | `out_of_scope`, justification présente, exportable |
| T10 | EU, large, `downstream_processing`, fournisseur amont `unknown` | `downstream_operator` + avertissement « présomption de bonne foi », `OBL_COLLECT_REF` marquée conditionnelle |
| T11 | EU, medium, `downstream_processing`, soja, produit ajouté par 2026/2102 | date d'application **2027-12-30** pour ce produit |
| T12 | EU, large, `export_first`, soja | `operator`, 2026-12-30 |
| T13 | produit `to_verify` | rôle calculé **et** avertissement « périmètre produit à confirmer » |
| T14 | EU, small, `downstream_processing`, cacao | `downstream_operator`, **2026-12-30** |
| T15 | EU, small, `first_placing`, cacao, **entreprise créée en 2025** (non établie au 31/12/2024) | `operator`, **2026-12-30** |
| T16 | Personne physique, micro, `first_placing`, cacao, établie avant le 31/12/2024 | `operator`, **2027-06-30** |
| T17 | EU, large, `export_first`, soja, produit **déjà couvert par une DDS** | `downstream_operator`, `W_EXPORT_COVERED` |
| T18 | EU, large, `trading`, cacao, Q11 = « je sais que mon fournisseur est un opérateur qui ne transmet pas de numéro » | `trader` + **avertissement bloquant** (art. 5(1)) |

Chaque scénario vérifie aussi que `rulePackVersion` et `decisionTrace` sont renseignés.

Tests de classification produit (§6.3) : au moins un test par règle (1 à 9), dont : code absent + libellé « chocolat » → `to_verify` ; code absent + libellé neutre → `to_verify` (jamais `out_of_scope`) ; entrée `partial: true` (préfixe « ex ») → `to_verify` ; code CN à 10 chiffres correspondant à une entrée CN8 → résolu par préfixe.

---

## 8. Module C-lite — Registre aval et journal d'audit

### 8.1 Entités

```ts
interface Workspace { id: string; name: string; createdAt: string; }
interface Entity { id: string; workspaceId: string; legalName: string; establishment: "eu"|"non_eu";
                   hasEuRepresentative?: boolean; size: Size; eori?: string; country: string;
                   isNaturalPerson?: boolean; establishedSmeBy31122024?: "yes"|"no"|"unknown"; }
interface Flow { id: string; entityId: string; activity: Activity; commodity: Commodity;
                 originCountries: string[]; productIds: string[]; supplierUpstreamOperator: "yes"|"no"|"unknown";
                 producesOwnCommodity: "yes"|"no"|"unknown";
                 exportProductAlreadyCovered?: "yes"|"no"|"unknown";
                 supplierKnownOperatorWithoutReference?: "yes"|"no"|"unknown"; }
interface Product { id: string; sku: string; label: string; cn?: string; classification?: ProductResult; }
interface Partner { id: string; kind: "supplier"|"customer"; name: string; address: string; email?: string;
                    country: string; role?: string; }
interface Lot { id: string; productId: string; supplierId?: string; customerId?: string; quantity: number;
                unit: "kg"|"t"|"pcs"; receivedAt?: string; }
interface DdsReference { id: string; lotId: string; kind: "dds_reference"|"simplified_declaration_identifier";
                         reference: string; verificationNumber?: string; receivedAt: string; source?: string;
                         note?: string; }
interface DecisionRecord { id: string; flowId?: string; type: "qualification"|"classification"; input: unknown;
                           result: unknown; rulePackVersion: string; createdAt: string; }
interface AuditEntry { id: string; ts: string; actor: string; action: string; payload: unknown;
                       prevHash: string; hash: string; }
```

Le format du numéro de référence n'est pas imposé par ce PRD : champ texte, motif de validation configurable (`data/rules/reference-format.json`, `verified: false`).

### 8.2 Fonctionnalités

1. CRUD des partenaires, produits, lots, références, avec import/export CSV.
2. Lien lot ↔ référence DDS ↔ fournisseur. Indicateur de complétude : « lots sans référence » (n'a de sens que si le flux est de type premier aval avec fournisseur amont `yes`).
3. **Journal d'audit à chaînage de hachage** : à chaque écriture, `hash = SHA-256(prevHash + canonicalJSON(entry))` via `crypto.subtle`. Fonction `verifyAuditChain()` ; l'interface montre l'état « chaîne intègre / rompue ». Le journal est **inviolable en détection** (tamper-evident), pas en prévention. Le dire dans l'aide.
4. Conservation : rappel affiché de la durée légale de 5 ans. Aucune suppression physique des entrées d'audit (suppression logique avec trace).
5. Export complet de l'espace de travail en JSON (avec le journal), import avec vérification de la chaîne.

---

## 9. Module D — Pilotage, exports, mode consultant

### 9.1 Tableau de bord (par espace de travail)

- Jours restants avant la date d'application de chaque flux (« Prêt pour le 30/12/2026 » : indicateur composé : flux qualifiés, produits classés sans `to_verify`, partenaires renseignés, références collectées).
- Liste des flux avec rôle, date et obligations ouvertes.
- Répartition des produits : `in_scope` / `out_of_scope` / `to_verify`.
- Alertes : produits `to_verify`, lots sans référence, règles juridiques non vérifiées utilisées dans une décision (`verified: false`).

### 9.2 Exports

- **Rapport de qualification** : HTML d'impression avec feuille de style `@media print` (A4), bouton « Imprimer / PDF » (`window.print()`) en MVP. Contenu : entité, flux, rôle, date, obligations, références juridiques, version des règles, avertissement, date de génération.
- **CSV / XLSX** : produits classés, BOM, registre de références.
- **JSON** : espace de travail complet.

### 9.3 Mode consultant

- Plusieurs espaces de travail isolés, sélecteur en en-tête, noms de clients.
- Rapport de maturité par client : pourcentage de complétude par domaine (qualification, produits, registre, journal).
- Export/import d'un espace pour transmission au client.

---

## 10. Exigences non fonctionnelles

- **Confidentialité** : toutes les données restent dans le navigateur (IndexedDB). Aucun appel réseau avec des données utilisateur. Pas de cookies, pas de traceur. Une page « Confidentialité » le dit clairement. Politique de sécurité de contenu stricte dans les en-têtes Netlify et via `<meta>` pour GitHub Pages.
- **Sauvegarde** : bannière rappelant que les données sont locales, avec bouton « Exporter une sauvegarde » et rappel périodique.
- **Accessibilité** : WCAG 2.1 AA (clavier, focus visible, contrastes, labels, ARIA sur le formulaire pas à pas), tests avec axe.
- **Responsive** : mobile d'abord, usage correct sur tablette (audits terrain).
- **i18n** : FR par défaut, EN complet. Clés dans `src/i18n/{fr,en}.json`. Aucun texte en dur dans les composants.
- **Performance** : import CSV de 50 000 lignes sans bloquer l'interface (Web Worker), recherche NC < 100 ms.
- **Navigateurs** : dernières versions de Chrome, Edge, Firefox, Safari.
- **Hors-ligne** : PWA optionnelle (M5).
- **Traçabilité** : chaque décision enregistre la version des règles et la date.

---

## 11. Architecture et stack (MVP statique)

- **Front** : React 18 + TypeScript + Vite. Routage `HashRouter` (compatible GitHub Pages sans règle de réécriture).
- **UI** : Tailwind CSS + composants accessibles (Radix UI ou équivalent).
- **État** : Zustand. **Persistance** : Dexie (IndexedDB).
- **Validation** : zod (formulaires, fichiers de règles, imports).
- **i18n** : react-i18next. **Recherche** : Fuse.js. **CSV** : PapaParse. **XLSX** : ExcelJS.
- **Tests** : Vitest (moteur et utilitaires), Testing Library, Playwright (parcours critiques), axe pour l'accessibilité.
- **Lint/format** : ESLint, Prettier, `tsc --noEmit` strict.
- **Pas de backend dans le MVP.**

### Arborescence cible

```
/
├─ AGENTS.md
├─ PRD_EUDR_Compass_v2.md       # ce document
├─ package.json  vite.config.ts  tsconfig.json  netlify.toml
├─ .github/workflows/ci.yml  deploy-pages.yml
├─ data/
│  ├─ legal/   annex-i.json  signals.json  country-risk.json  sme-thresholds.json  legal-sources.json
│  └─ rules/   qualification.json  dates.json  obligations.json  reference-format.json
├─ scripts/    import-annex-i.ts  import-country-risk.ts  validate-data.ts
├─ src/
│  ├─ engine/  qualify.ts  classify.ts  evaluator.ts  post/*  __tests__/*
│  ├─ db/      schema.ts  repositories.ts  audit.ts
│  ├─ features/ qualification/  products/  register/  dashboard/  workspaces/
│  ├─ components/  i18n/  routes/  workers/  utils/
│  └─ main.tsx
├─ e2e/        qualification.spec.ts  product-import.spec.ts
└─ CHANGELOG-rules.md
```

`npm run validate-data` : valide tous les JSON avec zod et signale le nombre d'entrées `verified: false`. Exécuté en CI.

---

## 12. Déploiement

### 12.1 Variables

`VITE_BASE` : chemin de base (`/` pour Netlify, `/<nom-du-repo>/` pour GitHub Pages). Dans `vite.config.ts` : `base: process.env.VITE_BASE ?? "/"`.

### 12.2 Netlify (`netlify.toml`)

```toml
[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "20"

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer"
    Permissions-Policy = "geolocation=(), camera=(), microphone=()"
    Content-Security-Policy = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; worker-src 'self' blob:"
```

### 12.3 GitHub Pages (`.github/workflows/deploy-pages.yml`)

```yaml
name: Deploy to GitHub Pages
on:
  push: { branches: [main] }
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: true }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run validate-data && npm run typecheck && npm test -- --run
      - run: npm run build
        env: { VITE_BASE: "/${{ github.event.repository.name }}/" }
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: "${{ steps.deployment.outputs.page_url }}" }
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

Activer Pages dans le dépôt : Settings → Pages → Source : GitHub Actions. Comme les en-têtes ne sont pas configurables sur Pages, ajouter la CSP en `<meta http-equiv>` dans `index.html`.

### 12.4 CI (`.github/workflows/ci.yml`)

Sur chaque pull request : `npm ci`, lint, typecheck, `validate-data`, tests unitaires, build, tests Playwright sur le build.

---

## 13. Feuille de route et critères d'acceptation

**Calendrier cible : version publique « bêta » (M0 à M2) avant le 30/12/2026.** Les autres milestones suivent.

### M0 — Squelette et déploiement (jour 1-2)
- Projet Vite + TS + Tailwind + i18n + routage, page d'accueil avec avertissement.
- CI verte, déploiement automatique Netlify **et** GitHub Pages.
- **Accepté si** : l'URL publique répond, `npm run build` et `npm test` passent en CI.

### M1 — Moteur et qualification (jours 3-8)
- Moteur §7 + JSON de règles + tests T1-T18 verts.
- Assistant de qualification (une question par écran), écran de résultat avec `legalRefs`, version des règles, avertissement.
- **Accepté si** : un parcours complet prend moins de 10 minutes ; tests T1-T18 verts ; navigation au clavier complète ; résultat identique FR/EN (hors langue).

### M2 — Rapport et sauvegarde locale (jours 9-12)
- Persistance IndexedDB (entités, flux, décisions), rapport imprimable A4, export JSON.
- **Accepté si** : rechargement de la page conserve les données ; le rapport imprimé contient tous les champs de `QualificationResult` ; import d'un export JSON restaure l'état.

### M3 — Périmètre produits (jours 13-22)
- Schéma et import de l'annexe I, recherche, classification (règles 1-9), import CSV, analyse BOM, date de référence.
- **Accepté si** : tests de classification verts ; jamais de `out_of_scope` sans code NC ; import CSV de 50 000 lignes sans gel de l'interface ; chaque résultat affiche sa justification.

### M4 — Registre aval, journal d'audit, tableau de bord (jours 23-32)
- Entités §8, CRUD, import/export CSV, chaînage de hachage et vérification, tableau de bord §9.1.
- **Accepté si** : modification manuelle d'un enregistrement d'audit en base détectée par `verifyAuditChain()` ; indicateur de complétude correct sur un jeu de test.

### M5 — Mode consultant, accessibilité, PWA (jours 33-40)
- Espaces de travail multiples, rapport de maturité, audit axe sans erreur critique, PWA hors-ligne.
- **Accepté si** : isolation des espaces vérifiée par test ; zéro violation axe « serious/critical » sur les écrans principaux.

### V1 — Backend (après la bêta, selon retours)
Voir annexe C.

---

## 14. Risques et points ouverts (à valider avec un juriste ou les textes consolidés)

| # | Point | Traitement dans le produit |
|---|---|---|
| 1 | Seuils PME (directive 2013/34/UE) et définition d'« opérateur primaire » | Config `sme-thresholds.json`, `verified:false`, taille auto-déclarée par défaut |
| 2 | Liste de risque pays de la Commission (règlement d'exécution (UE) 2025/1093 du 22/05/2025, art. 29 ; classement révisable, y compris par partie de pays) | Import CSV, date de version affichée, `verified:false` |
| 3 | Proxy « micro/petit déjà couvert par l'EUTR = bois » | `verified:false`, avertissement affiché |
| 4 | Codes NC exacts de l'annexe I (règlement 2026/2102 en vigueur depuis le 18/09/2026) | Import depuis la version consolidée EUR-Lex, `effectiveFrom`, entrées « ex » marquées `partial`, relecture humaine |
| 5 | Exemptions (emballages, déchets, usage médical) | Toujours `to_verify` tant que non spécifiées |
| 6 | Format des numéros de référence et d'identifiants de déclaration simplifiée | Champ libre, motif configurable |
| 7 | Obligations d'un non-PME en aval face à une « préoccupation fondée » | Message d'alerte et pistes d'action, sans automatisme |
| 8 | Obligations exactes à l'export | Traité par `activity` + Q12 (produit déjà couvert par une DDS → opérateur en aval), à relire |
| 9 | Évolution des guides et FAQ de la Commission | `CHANGELOG-rules.md`, bannière « règles à jour au … » |
| 10 | Responsabilité | Avertissement permanent, aucune affirmation de conformité (« prêt à déclarer » interdit dans le MVP, utiliser « dossier complet selon vos saisies ») |
| 11 | Report au 30/06/2027 réservé aux opérateurs (personnes physiques, micro/petites entreprises établies au 31/12/2024) | `computeApplicationDate` conforme au §7.2, tests T8 et T14-T16 |
| 12 | Applicabilité du régime de déclaration simplifiée aux opérateurs établis hors UE | R20 couvre aussi les opérateurs hors UE (art. 2(15a)) ; R11 ne traite que les cas restants |

---

## Annexe A — Prompt de démarrage pour OpenCode

```
Lis PRD_EUDR_Compass_v2.md et AGENTS.md en entier. Implémente le milestone M0 du PRD (§13) :
projet Vite + React + TypeScript + Tailwind + react-i18next + HashRouter,
page d'accueil FR/EN avec l'avertissement du PRD, configuration Vitest,
ESLint/Prettier, netlify.toml et les deux workflows GitHub (ci.yml, deploy-pages.yml).
Ne passe pas au milestone suivant. À la fin, liste ce qui reste à faire manuellement
(activation de GitHub Pages, liaison du dépôt à Netlify).
Puis attends ma validation avant M1.
```

Prompts suivants : « Implémente M1 » (puis M2…), un milestone à la fois, avec revue et commit entre chaque.

## Annexe B — Jeu de données de test CSV

`e2e/fixtures/products.csv` à créer par l'agent avec au moins 20 lignes couvrant : code NC valide en annexe, code retiré, code ajouté (2027), code sans correspondance, code absent + libellé « chocolat », code absent + libellé neutre, code mal formé. Les attendus sont ceux de §6.3. **Les codes utilisés dans le jeu de test doivent venir de `data/legal/annex-i.json` une fois vérifié**, pas de la mémoire de l'agent.

## Annexe C — Spécification V1 (backend, hors MVP)

- **Portail fournisseur** : liens sécurisés à usage limité, formulaires multilingues (FR, EN, ES, PT, ID), saisie des données de l'opérateur (produit, pays, géolocalisation, date de production, légalité).
- **Géolocalisation** : import GeoJSON, KML, Shapefile, CSV ; contrôles (polygone auto-intersecté, coordonnées hors pays déclaré, doublons, projections) avec Turf.js côté client pour petits fichiers, PostGIS côté serveur pour gros volumes. Règle à valider : polygone au-delà de 4 ha pour les produits autres que le bétail ; règles pour les lieux d'élevage.
- **Risque** : score composite par lot (risque pays, filière, complexité de chaîne, qualité des données ; certifications en information complémentaire seulement) ; couche de couverture forestière tierce.
- **Atténuation** : bibliothèque de mesures, plan d'actions (responsable, échéance, statut), décision finale (risque négligeable ou blocage).
- **Dossier DDS** : génération des champs prêts à saisir dans le système d'information, assistant de déclaration simplifiée.
- **Sécurité** : rôles (admin, acheteur, qualité, fournisseur, auditeur), RGPD, chiffrement, journal d'audit côté serveur.
- **Stockage de documents** : S3 compatible avec date de validité des preuves.
