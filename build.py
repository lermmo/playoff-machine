"""Assemble src/ into the single deployable index.html. Run: python3 build.py"""
import pathlib
S = pathlib.Path(__file__).parent / "src"
r = lambda n: (S / n).read_text()
html = r("template.html")
for ph, f in [("__ENGINE__", "engine.js"), ("__PAST__", "past.json"), ("__FUT__", "future.json"), ("__DATA__", "data.js"), ("__LEAGUE__", "league.js")]:
    assert ph in html, ph
    html = html.replace(ph, r(f))
i = html.index("<script")
html = html[:i] + "<script>" + r("shim.js") + "</script>\n" + html[i:]
html = html.replace('href="thumb.png"', 'href="/thumb.png"')
html = html.replace("<head>", '<head>\n<meta property="og:title" content="Playoff Machine, priced">\n<meta property="og:description" content="Call every NFL game left, play out the bracket, see where your season says to bet, and compare with the group.">\n<meta property="og:image" content="/thumb.png">\n<meta name="twitter:card" content="summary_large_image">', 1)
(S.parent / "index.html").write_text(html)
print("wrote index.html", len(html), "bytes")
