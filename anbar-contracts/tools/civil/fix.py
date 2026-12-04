import sys, io, pypdf
from fontTools.ttLib import TTFont
from pypdf.generic import NameObject, StreamObject, DecodedStreamObject
src, out = sys.argv[1], sys.argv[2]
r = pypdf.PdfReader(src); w = pypdf.PdfWriter(clone_from=r)
f = w.get_object(5) if False else None
font = r.get_object(5); d = font['/DescendantFonts'][0].get_object()
ff = d['/FontDescriptor'].get_object()['/FontFile2'].get_object().get_data()
t = TTFont(io.BytesIO(ff)); order = t.getGlyphOrder(); gid = {n: i for i, n in enumerate(order)}
uni = {}  # gid -> str
for cp, name in t.getBestCmap().items():
    g = gid[name]
    if g not in uni or cp < 0xFB00: uni[g] = chr(cp)
gsub = t['GSUB'].table
changed = True
while changed:
    changed = False
    for L in gsub.LookupList.Lookup:
        for st in L.SubTable:
            typ = L.LookupType
            if typ == 7: st = st.ExtSubTable; typ = st.LookupType
            if typ == 1:
                for a, b in st.mapping.items():
                    ga, gb = gid[a], gid[b]
                    if ga in uni and gb not in uni: uni[gb] = uni[ga]; changed = True
            elif typ == 4:
                for first, ligs in st.ligatures.items():
                    for lg in ligs:
                        comps = [first] + list(lg.Component)
                        if all(gid[c] in uni for c in comps) and gid[lg.LigGlyph] not in uni:
                            uni[gid[lg.LigGlyph]] = ''.join(uni[gid[c]] for c in comps); changed = True
            elif typ == 3:
                for a, alts in st.alternates.items():
                    for b in alts:
                        if gid[a] in uni and gid[b] not in uni: uni[gid[b]] = uni[gid[a]]; changed = True
print('mapped', len(uni), 'of', len(order))
# CMap
lines = []
for g in sorted(uni):
    import unicodedata
    s = unicodedata.normalize('NFKC', uni[g])
    if len(s) > 1 and len(uni[g]) == 1: s = uni[g]   # ligature: keep the presentation form, normalized after extraction
    lines.append('<%04X> <%s>' % (g, ''.join('%04X' % ord(ch) for ch in s)))
body = ''
for i in range(0, len(lines), 100):
    ch = lines[i:i+100]; body += '%d beginbfchar\n%s\nendbfchar\n' % (len(ch), '\n'.join(ch))
cm = ('/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n' + body + 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n')
wf = None
for pg in w.pages:
    for k, v in pg['/Resources'].get('/Font', {}).items():
        o = v.get_object()
        if o.get('/BaseFont', '').endswith('TimesNewRoman') or o.get('/Subtype') == '/Type0': wf = o
s = DecodedStreamObject(); s.set_data(cm.encode('latin1'))
wf[NameObject('/ToUnicode')] = w._add_object(s)
w.write(out)
