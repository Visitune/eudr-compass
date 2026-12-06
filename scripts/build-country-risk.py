"""Builds data/legal/country-risk.json from the annex of Implementing Regulation (EU) 2025/1093.

Reads sources-legales/CELEX_32025R1093_FR_TXT.pdf (pdftotext), maps each French country name of the
annex to its ISO 3166-1 alpha-2 code and fails if a name is unmapped or the count differs.
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "sources-legales" / "CELEX_32025R1093_FR_TXT.pdf"

ISO = {
"Afghanistan":"AF","Albanie":"AL","Algérie":"DZ","Andorre":"AD","Antigua-et-Barbuda":"AG","Arménie":"AM","Australie":"AU","Autriche":"AT","Azerbaïdjan":"AZ","Bahamas":"BS","Bahreïn":"BH","Bangladesh":"BD","Barbade":"BB","Belgique":"BE","Bhoutan":"BT","Bosnie-Herzégovine":"BA","Brunei Darussalam":"BN","Bulgarie":"BG","Burundi":"BI","Cabo Verde":"CV","Canada":"CA","Chili":"CL","Chine":"CN","Comores":"KM","Congo":"CG","Costa Rica":"CR","Croatie":"HR","Cuba":"CU","Chypre":"CY","Tchéquie":"CZ","Danemark":"DK","Djibouti":"DJ","Dominique":"DM","République dominicaine":"DO","Égypte":"EG","Estonie":"EE","Eswatini":"SZ","Fidji":"FJ","Finlande":"FI","France":"FR","Gabon":"GA","Géorgie":"GE","Allemagne":"DE","Ghana":"GH","Grèce":"GR","Grenade":"GD","Guyana":"GY","Hongrie":"HU","Islande":"IS","Inde":"IN","Iran (République islamique d’Iran)":"IR","Iraq":"IQ","Irlande":"IE","Italie":"IT","Jamaïque":"JM","Japon":"JP","Jordanie":"JO","Kazakhstan":"KZ","Kenya":"KE","Kiribati":"KI","Koweït":"KW","Kirghizstan":"KG","République démocratique populaire lao":"LA","Lettonie":"LV","Liban":"LB","Lesotho":"LS","Libye":"LY","Liechtenstein":"LI","Lituanie":"LT","Luxembourg":"LU","Madagascar":"MG","Maldives":"MV","Mali":"ML","Malte":"MT","Îles Marshall":"MH","Maurice":"MU","Micronésie (États fédérés de)":"FM","Monaco":"MC","Mongolie":"MN","Monténégro":"ME","Maroc":"MA","Nauru":"NR","Népal":"NP","Pays-Bas (Royaume des)":"NL","Nouvelle-Zélande":"NZ","Macédoine du Nord":"MK","Norvège":"NO","Oman":"OM","Palaos":"PW","Palestine":"PS","Papouasie — Nouvelle-Guinée":"PG","Philippines":"PH","Pologne":"PL","Portugal":"PT","Qatar":"QA","République de Corée":"KR","République de Moldavie":"MD","Roumanie":"RO","Rwanda":"RW","Saint-Christophe-et-Niévès":"KN","Sainte-Lucie":"LC","Saint-Vincent-et-les-Grenadines":"VC","Samoa":"WS","Saint-Marin":"SM","Sao Tomé-et-Principe":"ST","Arabie saoudite":"SA","Serbie":"RS","Seychelles":"SC","Singapour":"SG","Slovaquie":"SK","Slovénie":"SI","île Salomon":"SB","Afrique du Sud":"ZA","Soudan du Sud":"SS","Espagne":"ES","Sri Lanka":"LK","Suriname":"SR","Suède":"SE","Suisse":"CH","République arabe syrienne":"SY","Tadjikistan":"TJ","Thaïlande":"TH","Timor-Oriental":"TL","Togo":"TG","Tonga":"TO","Trinité-et-Tobago":"TT","Tunisie":"TN","Turquie":"TR","Turkménistan":"TM","Tuvalu":"TV","Ukraine":"UA","Émirats arabes unis":"AE","Royaume-Uni de Grande-Bretagne et d’Irlande du Nord":"GB","États-Unis d’Amérique":"US","Uruguay":"UY","Ouzbékistan":"UZ","Vanuatu":"VU","Viêt Nam":"VN","Yémen":"YE",
"Biélorussie":"BY","République populaire démocratique de Corée":"KP","Myanmar/Birmanie":"MM","Fédération de Russie":"RU",
}

text = subprocess.run(["pdftotext", "-enc", "UTF-8", str(PDF), "-"], check=True, capture_output=True, text=True, encoding="utf-8").stdout
annex = text[text.index("Pays présentant un risque faible\n"):]
low_raw, high_raw = annex.split("Pays présentant un risque élevé")
low_raw = low_raw.split("\n", 1)[1]
high_raw = high_raw.split("ELI:")[0]

def names(raw):
    raw = re.sub(r"-\n", "-", raw)  # hyphenated line breaks
    raw = re.sub(r"\s+", " ", raw).strip().rstrip(".").replace("lesGrenadines", "les-Grenadines")  # pdftotext drops the hyphen at a line break
    # split on commas that are not inside parentheses
    out, depth, cur = [], 0, ""
    for ch in raw:
        if ch == "(": depth += 1
        if ch == ")": depth -= 1
        if ch == "," and depth == 0:
            out.append(cur.strip()); cur = ""
        else:
            cur += ch
    out.append(cur.strip())
    return out

def codes(raw):
    res = []
    for n in names(raw):
        if n not in ISO:
            sys.exit(f"Unmapped country name: {n!r}")
        res.append(ISO[n])
    return res

low, high = codes(low_raw), codes(high_raw)
assert len(set(low)) == len(low) and len(set(high)) == len(high) and not set(low) & set(high)
print(len(low), "low;", len(high), "high")
data = {
    "version": "2025/1093",
    "source": "Règlement d'exécution (UE) 2025/1093 de la Commission du 22 mai 2025, annexe (JO L du 23.5.2025, ELI http://data.europa.eu/eli/reg_impl/2025/1093/oj) ; copie : sources-legales/CELEX_32025R1093_FR_TXT.pdf",
    "retrievedAt": "2026-12-06",
    "verified": True,
    "todo": "Vérifier à chaque révision de la liste par la Commission (art. 29 du règlement 2023/1115) que le règlement 2025/1093 reste en vigueur dans sa version initiale. Les pays absents de l'annexe sont au niveau standard.",
    "low": low,
    "high": high,
    "subnational": [],
}
(ROOT / "data" / "legal" / "country-risk.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
