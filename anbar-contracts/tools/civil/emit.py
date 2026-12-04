import json, sys, re
fix = lambda x: re.sub(r'(?<=[\u0621-\u064A])(\d)', r' \1', re.sub(r'(\d)(?=[\u0621-\u064A])', r'\1 ', x))
D = json.load(open(sys.argv[1], encoding='utf8'))
heads, hix, arts = [], {}, []
for a in D['arts']:
    h = ' ‹ '.join([x for x in (a['h']['book'], a['h']['part'], a['h']['chap'], a['h']['sec']) if x])
    if h not in hix: hix[h] = len(heads); heads.append(h)
    arts.append([a['n'], 1 if a['bis'] else 0, hix[h], fix(a['x'])])
data = {'name': 'القانون المدني العراقي رقم (40) لسنة 1951', 'pub': 'الوقائع العراقية العدد 3015 في 8/9/1951', 'source': 'نسخة «مجموعة القوانين والأنظمة» بتعديلاتها — مستخرجة من ملف PDF زوّد به القسم', 'heads': heads, 'arts': arts, 'notes': D['notes']}
js = "'use strict';\n/* نص القانون المدني العراقي رقم (40) لسنة 1951 بتعديلاته، مستخرج من ملف PDF (tools/civil/). لا يُعدَّل يدوياً.\n   arts: [رقم المادة، مكررة، فهرس العنوان في heads، النص] */\n(function (root, factory) {\n  if (typeof module === 'object' && module.exports) module.exports = factory();\n  else root.CivilCode = factory();\n})(typeof self !== 'undefined' ? self : this, function () {\n  return " + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ";\n});\n"
open(sys.argv[2], 'w', encoding='utf8').write(js)
print(len(js))
