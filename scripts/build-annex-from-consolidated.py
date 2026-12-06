# One-off generator of data/legal/annex-i.json entries from the English consolidated text (sources-legales/). Reads CONSOL_20260918_EN.txt (HTML converted to text) - see CHANGELOG-rules.md 2.1.3.
import re,json,sys
S=sys.argv[1]
t=open(S+"/CONSOL_20260918_EN.txt",encoding="utf-8").read().split("\n")
# locate Annex I table
start=next(i for i,l in enumerate(t) if l.strip()=="Relevant commodity")
end=next(i for i,l in enumerate(t) if i>start and l.strip().startswith("(1)") )
lines=[l.strip() for l in t[start:end]]
comm_map={"Cattle":"cattle","Cocoa":"cocoa","Coffee":"coffee","Oil palm":"oil_palm","Rubber":"rubber","Soya":"soy","Wood":"wood"}
cur=None; entries=[]; last=None
SRC="Règlement (UE) 2023/1115, annexe I, version consolidée du 18.09.2026 (texte M3 = règlement délégué (UE) 2026/2102)"
code_re=re.compile(r"^(ex\s+)?(\d{2,4}(?:\s\d{2}){0,2})\s+(\S.*)$")
def clean(s): return re.sub(r"[►◄]|M\d","",s).replace("’;","").strip(" |")
def level(d): return {2:"chapter",4:"heading",6:"subheading",8:"cn8"}[len(d)]
def add(ex,code,desc):
    global last
    d=re.sub(r"\D","",code)
    e={"cn":(("ex " if ex else "")+code),"level":level(d),"commodity":cur,"label":{"fr":desc,"en":desc},
       "status":"in_scope","effectiveFrom":"2023-06-29","source":SRC,"verified":True}
    if ex: e["partial"]=True
    entries.append(e); last=[e]
    return e
i=0
for raw in lines:
    l=clean(raw)
    if not l or l in("Relevant products (5)","Relevant commodity"): continue
    m=re.match(r"^(Cattle|Cocoa|Coffee|Oil palm|Rubber|Soya|Wood)\b",l)
    if m and not code_re.match(l): cur=comm_map[m.group(1)]; last=None; continue
    if l.startswith("("):
        if not last: continue
        low=l.lower()
        for e in last:
            h=e.setdefault("exemptionHints",[])
            def put(x):
                if x not in h: h.append(x)
            if "waste" in low and "directive 2008/98" in low: put("waste")
            if "used products" in low or "second-hand" in low: put("second_hand")
            if "packing" in low or "packaging" in low: put("packaging")
            if "medicinal" in low: put("medicinal")
            if re.search(r"apply from\s*30 December 2027",l):
                e["status"]="added"; e["effectiveFrom"]="2027-12-30"
            if "recovered (waste" in low: put("waste")
        continue
    # multi-code line
    if re.match(r"^ex 9403 30 ,",l):
        desc="Wooden furniture, and parts thereof"
        last=[]
        grp=[]
        for c in ("9403 30","9403 40","9403 50","9403 60","9403 91"):
            add(True,c,desc); grp.append(entries[-1])
        last=grp
        continue
    m=code_re.match(l)
    if m and cur:
        add(bool(m.group(1)),m.group(2),m.group(3).strip()); continue
# drop empty hints
for e in entries:
    if not e.get("exemptionHints"): e.pop("exemptionHints",None)
# footnote hints (annex footnotes)
for e in entries:
    if e["cn"].startswith("ex 0102"): e["label"]["en"]+=" (only cattle of genus Bos: 0102 21 and 0102 29 — Annex I note 1)"; e["label"]["fr"]=e["label"]["en"]
json.dump(entries,open(S+"/annex_new.json","w",encoding="utf-8"),ensure_ascii=False,indent=1)
from collections import Counter
print(len(entries),Counter(e["commodity"] for e in entries),Counter(e["status"] for e in entries))
for e in entries: print(e["cn"],"|",e["commodity"],e["status"],e.get("partial",""),e.get("exemptionHints",""),"|",e["label"]["en"][:50])
