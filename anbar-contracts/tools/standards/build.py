#!/usr/bin/env python3
"""يبني app/standards.js من ملفات JSON المستخرجة من الوثائق القياسية (tools/standards/json).
كل ملف: id, title, scope, structure, itb, bds, evaluation, gcc, scc, forms, timeline, notes (وحقول إضافية لبعض الوثائق).
النسخة العربية من وثيقة التصميم والتنفيذ (design_build_ar.json) تُقدَّم إن وُجدت.
التشغيل: python3 -I tools/standards/build.py"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'json')
OUT = os.path.join(HERE, '..', '..', 'app', 'standards.js')
ORDER = ['works_public', 'works_medium', 'works_small', 'design_build', 'goods', 'services', 'consult_eval']
DROP = {'title_verbatim_lines', 'title_lines_verbatim', 'source'}

def load(name):
    for f in (name + '_ar.json', name + '.json'):
        p = os.path.join(SRC, f)
        if os.path.exists(p):
            with open(p, encoding='utf-8') as fh:
                return json.load(fh), f
    sys.exit('missing ' + name)

docs = {}
for n in ORDER:
    d, f = load(n)
    d = {k: v for k, v in d.items() if k not in DROP}
    d['id'] = n
    docs[n] = d
    print(n, '<-', f, {k: len(v) for k, v in d.items() if isinstance(v, list)})

body = json.dumps(docs, ensure_ascii=False, separators=(',', ':'))
js = ("'use strict';\n/* نصوص الوثائق القياسية (مولَّد من tools/standards/build.py — لا يُعدَّل يدوياً).\n"
      "   الأقسام: البنية، التعليمات لمقدمي العطاء، ورقة البيانات، التقييم، الشروط العامة، الشروط الخاصة، النماذج، التوقيتات، الملاحظات. */\n"
      "(function (root, factory) {\n  if (typeof module === 'object' && module.exports) module.exports = factory();\n  else root.Standards = factory();\n"
      "})(typeof self !== 'undefined' ? self : this, function () {\n  const DOCS = " + body + ";\n  return { DOCS };\n});\n")
with open(OUT, 'w', encoding='utf-8') as fh:
    fh.write(js)
print('wrote', OUT, len(js.encode('utf-8')), 'bytes')
