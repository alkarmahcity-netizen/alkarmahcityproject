import sys, re, json, unicodedata
t = open(sys.argv[1], encoding='utf8').read()
t = re.sub('[‪-‮‎‏­]', '', t)
t = unicodedata.normalize('NFKC', t)
t = t.translate(str.maketrans({'ی': 'ي', 'ھ': 'ه', 'ک': 'ك', '٬': '،', '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9', '\f': '\n', '(': ')', ')': '('}))
L = [l.strip() for l in t.split('\n')]
L = [l for l in L if l and not set(l) <= set('-_ .')]
def clean(s):
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r' ([ًٌٍ])', r'\1', s)
    s = re.sub(r'(?:^|(?<=[\s.:؛]))– (\d+)\s*', lambda m: '\n' + m.group(1) + ' – ', s)
    s = re.sub(r'(\d+)و\s?', r'\1 و', s); s = re.sub(r'و\.(\d+)', r'و\1.', s)
    s = re.sub(r' ،', '،', s); s = re.sub(r'،(?=\S)', '، ', s)
    return s.strip()
HEAD = [('book', r'^(الكتاب (ال)?[^ ]+( –.*)?$|الباب التمهيدي$)'), ('part', r'^الباب'), ('chap', r'^الفصل'), ('sec', r'^(الفرع|المبحث|الفقرة)')]
arts, notes, head, cur = [], [], {'book': '', 'part': '', 'chap': '', 'sec': ''}, None
ART = re.compile(r'^(?:ال)?ماد[ةه]\s*(\d+)\s*(مكرر[ةه]?)?$')
for i, l in enumerate(L):
    m = ART.match(l)
    if m: cur = {'n': int(m.group(1)), 'bis': bool(m.group(2)), 'h': dict(head), 'x': []}; arts.append(cur); continue
    kind = next((k for k, rx in HEAD if re.match(rx, l) and len(l) < 100), None)
    nxt = L[i + 1] if i + 1 < len(L) else ''
    if not kind and len(l) < 45 and not re.search(r'[.:)(]$|\d', l) and (ART.match(nxt) or any(re.match(rx, nxt) for _, rx in HEAD)): kind = 'sec'
    if kind:
        if kind == 'book': head = {'book': clean(l), 'part': '', 'chap': '', 'sec': ''}
        elif kind == 'part': head.update(part=clean(l), chap='', sec='')
        elif kind == 'chap': head.update(chap=clean(l), sec='')
        else: head['sec'] = clean(l).lstrip('– ')
        continue
    if re.match(r'^(المواد|المادة|الغيت|ألغيت)', l) and re.search(r'الغ|ألغ', l):
        notes.append({'after': cur['n'] if cur else 0, 'x': l}); cur = None; continue
    if cur is not None: cur['x'].append(l)
    elif notes: notes[-1]['x'] += ' ' + l
for a in arts: a['x'] = clean(' '.join(a['x']))
for nt in notes: nt['x'] = re.sub(r'\s+', ' ', nt['x']).strip()
print(len(arts), len(notes), file=sys.stderr)
json.dump({'arts': arts, 'notes': notes}, open(sys.argv[2], 'w', encoding='utf8'), ensure_ascii=False)
