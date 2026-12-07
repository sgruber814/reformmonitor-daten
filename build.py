import json, re, subprocess, sys, pathlib
B = pathlib.Path("C:/Code/rfm-redesign/v7")
SITE = pathlib.Path("C:/Code/rfm-redesign/site/nachher-reformmonitor")
OUT = B / "out"; OUT.mkdir(exist_ok=True)

def prefix_css(src):
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    res, i, n = [], 0, len(src)
    def block(s, pos):
        depth = 0
        for j in range(pos, len(s)):
            if s[j] == "{": depth += 1
            elif s[j] == "}":
                depth -= 1
                if depth == 0: return j
        raise ValueError("unbalanced")
    def rule_list(s):
        out, i = [], 0
        while i < len(s):
            m = re.compile(r"\s*([^{}]+?)\s*\{").match(s, i)
            if not m: break
            sel = m.group(1); end = block(s, m.end() - 1); body = s[m.end():end]
            if sel.startswith("@media") or sel.startswith("@supports"):
                out.append(sel + "{" + rule_list(body) + "}")
            elif sel.startswith("@"):
                out.append(sel + "{" + body + "}")
            else:
                parts = []
                for p in sel.split(","):
                    p = p.strip()
                    if p.startswith(":root"): p = "#rfm-app" + p[5:]
                    elif p.startswith("#rfm-app"): pass
                    else: p = "#rfm-app " + p
                    parts.append(p)
                out.append(",".join(parts) + "{" + body.strip() + "}")
            i = end + 1
        return "\n".join(out)
    return rule_list(src) + "\n"

css = prefix_css((B / "src/embed.src.css").read_text(encoding="utf-8"))
(OUT / "reformmonitor-embed-v7.css").write_text(css, encoding="utf-8")
(OUT / "reformmonitor-embed-v7.html").write_text((B / "src/embed.html").read_text(encoding="utf-8"), encoding="utf-8")

live = json.loads((B / "work/live.json").read_text(encoding="utf-8"))
achsen = json.loads((SITE / "data/achsen.json").read_text(encoding="utf-8"))
v6 = (SITE / "bestand/embed.js").read_text(encoding="utf-8").split("\n")
chron = next(l for l in v6 if l.startswith("const CHRONIK = ")).split("=", 1)[1].strip().rstrip(";")
json.loads(chron)
def dump(o): return json.dumps(o, ensure_ascii=False, separators=(",", ":"))
js = (B / "src/embed.template.js").read_text(encoding="utf-8")
js = js.replace("/*@SCHNAPPSCHUSS@*/null", dump(live)).replace("/*@ACHSEN@*/null", dump(achsen)).replace("/*@BASIS_CHRONIK@*/null", chron)
(OUT / "reformmonitor-embed-v7.js").write_text(js, encoding="utf-8")
r = subprocess.run(["node", "--check", str(OUT / "reformmonitor-embed-v7.js")], capture_output=True, text=True)
print("node --check:", r.returncode, r.stderr[:500])
for f in OUT.iterdir(): print(f.name, f.stat().st_size)
