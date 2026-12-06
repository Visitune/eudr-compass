"""
Builds data/legal/citations.json from the official texts kept in sources-legales/.

Every extract is cut programmatically from the PDF / HTML so that it is verbatim: only line wrapping,
soft hyphens, page footers and amendment markers (▼B, ▼M2…) are removed. Needs `pdftotext` (poppler).

Usage:  python scripts/build-citations.py
"""
import html
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sources-legales"
OUT = ROOT / "data" / "legal" / "citations.json"
RETRIEVED = "2026-12-06"

F_CONSOL_FR = "CELEX_02023R1115-20251226_FR_TXT.pdf"
F_CONSOL_EN_2026 = "Consolidated TEXT_ 32023R1115 — EN — 18.09.2026.html"
F_EUTR = "CELEX_32010R0995_FR_TXT.pdf"
F_NOTICE = "OJ_C_202603896_FR_TXT.pdf"
F_DIR = "CELEX_32013L0034_FR_TXT.pdf"
F_AMEND = "OJ_L_202502650_EN_TXT.pdf"

URL_CONSOL = "https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:02023R1115-20260918"
URL_AMEND = "https://eur-lex.europa.eu/eli/reg/2025/2650/oj"
URL_EUTR = "https://eur-lex.europa.eu/eli/reg/2010/995/oj"
URL_NOTICE = "http://data.europa.eu/eli/C/2026/3896/oj"
URL_DIR = "https://eur-lex.europa.eu/eli/dir/2013/34/oj"
F_D2775 = "CELEX_32023L2775_FR_TXT.pdf"
F_R1093 = "CELEX_32025R1093_FR_TXT.pdf"


def pdf_lines(name: str):
    text = subprocess.run(
        ["pdftotext", "-enc", "UTF-8", str(SRC / name), "-"],
        check=True, capture_output=True, text=True, encoding="utf-8",
    ).stdout.replace("\x0c", "\n")
    text = re.sub(r"[▼►◄]\s*[BM]?\d?\s*", "", text)  # amendment markers
    # "15)\n\n«opérateur»…" -> "15) «opérateur»…" (definitions split over two lines by the PDF)
    text = re.sub(r"(?m)^(\d+(?: (?:bis|ter))?\))\s*\n\s*\n\s*«", r"\1 «", text)
    return text.split("\n")


NOISE = re.compile(r"^(\s*$|02023R1115 — |OJ L, |OJ C, |ELI: |JO C du|JO L du|FR JO C|\d+/\d+ ELI|EN OJ L|FR \d|_+$|\d+/\d+$|EN$|FR$)")
FOOTNOTE = re.compile(r"^\(\s?\d+\s?\)\s")


def clean(lines):
    out = []
    for raw in lines:
        s = raw.strip()
        if NOISE.match(s) or FOOTNOTE.match(s):
            continue
        s = s.replace("­ ", "").replace("­", "")
        s = re.sub(r"\bno (\d+/\d+)", "n° \\1", s)
        s = re.sub(r"\( (\d) \)", r"(\1)", s)
        out.append(re.sub(r"[ \t]+", " ", s).strip())
    return "\n".join(x for x in out if x)


def between(lines, start_re, end_re=None, start_after=0, nth=1):
    start, seen = None, 0
    for i in range(start_after, len(lines)):
        if re.search(start_re, lines[i]):
            seen += 1
            if seen == nth:
                start = i
                break
    if start is None:
        raise SystemExit(f"start not found: {start_re}")
    end = len(lines)
    if end_re:
        for j in range(start + 1, len(lines)):
            if re.search(end_re, lines[j]):
                end = j
                break
    return lines[start:end]


consol = pdf_lines(F_CONSOL_FR)
eutr = pdf_lines(F_EUTR)
notice = pdf_lines(F_NOTICE)
direc = pdf_lines(F_DIR)

POINT = r"^\d+(?: (?:bis|ter))?\)\s*«"


def art(n, nxt):
    a = str(n).replace(" ", r"\s+")
    b = str(nxt).replace(" ", r"\s+")
    return clean(between(consol, rf"^Article {a}(\s|$)", rf"^(Article {b}(\s|$)|CHAPITRE)", start_after=30))


def point(n):
    return clean(between(consol, rf"^{n}\)\s*«", POINT, start_after=30))


CITES = []


def add(cid, instrument, article_fr, article_en, extract, lang, url, local, via=None, verified=True, todo=None):
    assert extract.strip(), cid
    first = extract.split("\n")
    if len(first) > 1 and first[1].startswith(first[0]):
        extract = "\n".join(first[1:])  # heading printed twice by the source
    c = {
        "id": cid,
        "instrument": instrument,
        "article": {"fr": article_fr, "en": article_en},
        "extract": extract,
        "extractLang": lang,
        "url": url,
        "localFile": local,
        "retrievedAt": RETRIEVED,
        "verified": verified,
    }
    if via:
        c["via"] = via
    if todo:
        c["todo"] = todo
    CITES.append(c)


R = "Règlement (UE) 2023/1115"
L = F_CONSOL_FR

add("ART1", R, "Article 1er, paragraphes 1 et 2", "Article 1(1)-(2)",
    clean(between(consol, r"^Article premier", r"^Article 2(\s|$)")), "fr", URL_CONSOL, L)
add("DEF_15", R, "Article 2, point 15 (opérateur)", "Article 2(15) (operator)", point(15), "fr", URL_CONSOL, L,
    via="remplacé par le règlement (UE) 2025/2650, art. 1, point 1) a)")
add("DEF_15BIS", R, "Article 2, point 15 bis (micro ou petit opérateur primaire)",
    "Article 2(15a) (micro or small primary operator)", point("15 bis"), "fr", URL_CONSOL, L,
    via="inséré par le règlement (UE) 2025/2650, art. 1, point 1) b)")
add("DEF_15TER", R, "Article 2, point 15 ter (opérateur en aval)", "Article 2(15b) (downstream operator)",
    point("15 ter"), "fr", URL_CONSOL, L, via="inséré par le règlement (UE) 2025/2650, art. 1, point 1) b)")
add("DEF_16_18", R, "Article 2, points 16 et 18 (mise sur le marché, mise à disposition)", "Article 2(16) and (18)",
    point(16) + "\n" + point(18), "fr", URL_CONSOL, L)
add("DEF_17", R, "Article 2, points 17 et 19 (commerçant, activité commerciale)", "Article 2(17) and (19)",
    point(17) + "\n" + point(19), "fr", URL_CONSOL, L,
    via="remplacés par le règlement (UE) 2025/2650, art. 1, point 1) c) et d)")
add("DEF_30", R, "Article 2, point 30 (PME)", "Article 2(30) (SMEs)", point(30), "fr", URL_CONSOL, L,
    via="remplacé par le règlement (UE) 2025/2650, art. 1, point 1) f)")

add("ART3", R, "Article 3 (interdiction)", "Article 3", art(3, 4), "fr", URL_CONSOL, L,
    via="point c) remplacé par le règlement (UE) 2025/2650, art. 1, point 2)")
add("ART4", R, "Article 4 (obligations des opérateurs)", "Article 4", art(4, "4 bis"), "fr", URL_CONSOL, L,
    via="modifié par le règlement (UE) 2025/2650, art. 1, point 4)")
add("ART4A", R, "Article 4 bis (régime simplifié des micro ou petits opérateurs primaires)", "Article 4a",
    art("4 bis", 5), "fr", URL_CONSOL, L, via="inséré par le règlement (UE) 2025/2650, art. 1, point 5)")
add("ART5", R, "Article 5 (obligations des opérateurs en aval et des commerçants)", "Article 5", art(5, 6),
    "fr", URL_CONSOL, L, via="remplacé par le règlement (UE) 2025/2650, art. 1, point 6)")
add("ART6", R, "Article 6 (mandataires)", "Article 6", art(6, 7), "fr", URL_CONSOL, L,
    via="remplacé par le règlement (UE) 2025/2650, art. 1, point 6)")
add("ART7", R, "Article 7 (opérateurs établis dans des pays tiers)", "Article 7", art(7, 8), "fr", URL_CONSOL, L)
add("ART8", R, "Article 8 (diligence raisonnée)", "Article 8", art(8, 9), "fr", URL_CONSOL, L,
    via="paragraphe 1 remplacé par le règlement (UE) 2025/2650, art. 1, point 7)")
add("ART9", R, "Article 9 (exigences en matière d'informations)", "Article 9", art(9, 10), "fr", URL_CONSOL, L,
    via="modifié par le règlement (UE) 2025/2650, art. 1, point 8)")
add("ART10", R, "Article 10 (évaluation des risques)", "Article 10", art(10, 11), "fr", URL_CONSOL, L)
add("ART11", R, "Article 11 (atténuation des risques)", "Article 11", art(11, 12), "fr", URL_CONSOL, L)
add("ART12", R, "Article 12 (système de diligence raisonnée, rapports, registres)", "Article 12", art(12, 13),
    "fr", URL_CONSOL, L)
add("ART13", R, "Article 13 (diligence raisonnée simplifiée)", "Article 13", art(13, 14), "fr", URL_CONSOL, L)
add("ART29", R, "Article 29 (évaluation des pays)", "Article 29", art(29, 30), "fr", URL_CONSOL, L)
add("ART33_2", R, "Article 33, paragraphe 2, points a) à c) (système d'information : enregistrements)",
    "Article 33(2)(a)-(c)",
    clean(between(consol, r"^2\. Sans préjudice du respect", r"^d\) dans la mesure")),
    "fr", URL_CONSOL, L, via="modifié par le règlement (UE) 2025/2650, art. 1, point 21)")
add("ART37", R, "Article 37 (abrogation du règlement (UE) n° 995/2010 et transition)", "Article 37",
    clean(between(consol, r"^Article 37(\s|$)", r"^Article 38(\s|$)", start_after=30)),
    "fr", URL_CONSOL, L, via="remplacé par le règlement (UE) 2025/2650, art. 1, point 24)")
add("ART38", R, "Article 38 (entrée en vigueur et date d'application)", "Article 38",
    clean(between(consol, r"^Article 38(\s|$)", r"^Le présent règlement est obligatoire|^\(1\) Règlement", start_after=30)),
    "fr", URL_CONSOL, L, via="remplacé par le règlement (UE) 2025/2650, art. 1, point 25)")
a3 = between(consol, r"^ANNEXE III", None, nth=1, start_after=100)
add("ANNEXE_III", R, "Annexe III (déclaration simplifiée des micro ou petits opérateurs primaires)", "Annex III",
    clean(a3), "fr", URL_CONSOL, L, via="ajoutée par le règlement (UE) 2025/2650, art. 1, point 28)")

# ---- Annex I general text + notes, from the English consolidated text of 18.09.2026 (it contains M3 = 2026/2102)
F_CONSOL_FR_2026 = "CELEX_02023R1115-20260918_FR_TXT.pdf"
c26_all = [re.sub(r"[ \t]+", " ", x.replace("­ ", "").replace("­", "")).strip() for x in pdf_lines(F_CONSOL_FR_2026)]
c26_all = [x for x in c26_all if x and not NOISE.match(x) and x not in ("◄",)]  # footnotes (1)-(5) are kept here on purpose
c26_lines = c26_all[c26_all.index("ANNEXE I"):c26_all.index("ANNEXE II")]
c26_text = "\n".join(c26_lines)
n_start = c26_text.index("(1) Le présent règlement ne s’applique qu’aux bovins")
n_end = c26_text.index("(6) Directive")
c26_notes = re.sub(r"\s*0?2023R1115 — FR — .*$", "", c26_text[n_start:n_end].strip(), flags=re.M).strip()
add("ANNEXE_I", R, "Annexe I (produits de base et produits en cause), texte introductif et notes", "Annex I and footnotes",
    "\n".join(c26_lines[1:4]) + "\n" + c26_notes, "fr", URL_CONSOL, F_CONSOL_FR_2026,
    via="version consolidée du 18.09.2026 (inclut le règlement délégué (UE) 2026/2102, JO L du 17.9.2026)")

# ---- Regulation 995/2010 annex
add("EUTR_ANNEXE", "Règlement (UE) n° 995/2010", "Annexe (bois et produits dérivés)",
    "Annex (timber and timber products)", clean(between(eutr, r"^ANNEXE")), "fr", URL_EUTR, F_EUTR)

# ---- Commission notice C/2026/3896
add("NOTICE_TRANSITION", "Communication de la Commission C/2026/3896 (document d'orientation)",
    "Point 3 (date d'entrée en vigueur et délais d'application)", "Section 3",
    clean(between(notice, r"^3\. DATE D’ENTRÉE EN VIGUEUR ET DÉLAIS D’APPLICATION$",
                  r"^Le tableau ci-dessous présente la législation applicable aux produits en cause relevant")),
    "fr", URL_NOTICE, F_NOTICE)
add("NOTICE_BOIS", "Communication de la Commission C/2026/3896 (document d'orientation)",
    "Point 3 (règles spéciales pour le bois et les produits dérivés de l'annexe du règlement « Bois »)", "Section 3 (timber)",
    clean(between(notice, r"^Pour le bois et les produits dérivés relevant de l’annexe",
                  r"^Le tableau ci-dessous présente la législation applicable aux produits du bois")),
    "fr", URL_NOTICE, F_NOTICE)

# ---- Directive 2013/34/EU, Article 3 (text supplied in sources-legales = the 2013 version)
add("DIR_ART3", "Directive 2013/34/UE", "Article 3, paragraphes 1 à 3 (catégories d'entreprises)", "Article 3(1)-(3)",
    "Article 3\n" + clean(between(direc, r"^(Article 3 )?Cat.gories d.entreprises et de groupes", r"^4\. Une grande entreprise")),
    "fr", URL_DIR, F_DIR, via="Texte de 2013 ; les montants du total du bilan et du chiffre d'affaires sont remplacés par la directive déléguée (UE) 2023/2775 (voir l'extrait suivant)")

# ---- Delegated Directive 2023/2775: adjusted size thresholds (articles 1 and 2)
d_full = clean(pdf_lines(F_D2775))
d_end = d_full.rindex("Article 3", 0, d_full.index("Entrée en vigueur"))
d2775 = d_full[d_full.index("Modifications de la directive"):d_end].strip()
add("DIR_2775", "Directive déléguée (UE) 2023/2775", "Articles 1 et 2 (nouveaux seuils de l'article 3 de la directive 2013/34/UE ; application)",
    "Articles 1 and 2", d2775, "fr", "https://eur-lex.europa.eu/eli/dir_del/2023/2775/oj", F_D2775)

# ---- Amending regulation 2025/2650, Article 1 point 25 (English, authentic OJ text)
am = "\n".join(pdf_lines(F_AMEND))
a25 = am[am.index("(25) Article 38 is replaced") : am.index("(26) in Annex I")]
add("AMEND_ART38", "Règlement (UE) 2025/2650", "Article 1, point 25 (remplacement de l'article 38)", "Article 1(25)",
    clean(a25.split("\n")), "en", URL_AMEND, F_AMEND)

# ---- Implementing Regulation 2025/1093: Article 1 and the Annex (country classification)
r1093 = "\n".join(pdf_lines(F_R1093))
r_art1 = r1093[r1093.index("Article premier"):r1093.index("Article 2\n")]
r_annex = r1093[r1093.index("ANNEXE"):].split("ELI:")[0]
add("REG_2025_1093", "Règlement d'exécution (UE) 2025/1093", "Article 1er et annexe (liste des pays à risque faible et élevé, article 29)",
    "Article 1 and Annex (country classification, Art. 29)",
    clean(r_art1.split("\n")) + "\n" + clean(r_annex.split("\n")), "fr",
    "https://eur-lex.europa.eu/eli/reg_impl/2025/1093/oj", F_R1093)

# ---- Delegated Regulation 2026/2102 (Annex I amendment), Implementing Regulations 2024/3084 and 2026/1565
def _rx(text, pattern):
    return re.search(pattern, text).start()


F_D2102 = "OJ_L_202602102_FR_TXT.pdf"
F_I3084 = "OJ_L_202403084_FR_TXT.pdf"
F_I1565 = "OJ_L_202601565_FR_TXT.pdf"
t2102 = clean(pdf_lines(F_D2102))
add("REG_2026_2102", "Règlement délégué (UE) 2026/2102", "Articles 1er et 2 (modification de l'annexe I du règlement (UE) 2023/1115)",
    "Articles 1 and 2 (amendment of Annex I)",
    t2102[t2102.index("Article premier"):t2102.index("Fait à Bruxelles")].strip(),
    "fr", "https://eur-lex.europa.eu/eli/reg_del/2026/2102/oj", F_D2102,
    via="Le texte des lignes de l'annexe I modifiées figure dans la version consolidée du 18.09.2026")
t3084 = clean(pdf_lines(F_I3084))
add("IMPL_3084", "Règlement d'exécution (UE) 2024/3084", "Articles 4 et 7 (présentation des déclarations de diligence raisonnée ; numéros de référence)",
    "Articles 4 and 7",
    t3084[_rx(t3084, r"Article 4\s+Présentation"):_rx(t3084, r"Article 5\s+Modification")].strip() + "\n"
    + t3084[_rx(t3084, r"Article 7\s+Attribution"):_rx(t3084, r"Article 8\s+Rejet")].strip(),
    "fr", "https://eur-lex.europa.eu/eli/reg_impl/2024/3084/oj", F_I3084,
    via="Article 4, paragraphe 2, modifié par le règlement d'exécution (UE) 2026/1565 (voir IMPL_1565)")
t1565 = clean(pdf_lines(F_I1565))
add("IMPL_1565", "Règlement d'exécution (UE) 2026/1565", "Article 1er, points 3 à 5 (définitions, DDS bois, déclarations simplifiées)",
    "Article 1(3)-(5)",
    t1565[t1565.index("3) L’article 3 est modifié"):t1565.index("6) L’article 5 est modifié")].strip(),
    "fr", "https://eur-lex.europa.eu/eli/reg_impl/2026/1565/oj", F_I1565)

OUT.write_text(
    json.dumps({"version": "2026-12-06", "retrievedAt": RETRIEVED, "citations": CITES}, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8",
)
for c in CITES:
    print(f"{c['id']:<18} {len(c['extract']):>6} chars")
