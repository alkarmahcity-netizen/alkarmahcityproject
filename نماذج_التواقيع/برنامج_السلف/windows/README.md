# بناء نسخة ويندوز

غلاف Electron لبرنامج السلف. ملفات الواجهة (index.html و templates.js و lib و fonts) تُنسخ إلى مجلد `app` بجانب main.js قبل البناء:

```
mkdir app && cp -r ../index.html ../templates.js ../lib ../fonts app/
npm install
npm run build:win     # dist/AnbarSalaf-<ver>-Windows-x64.exe
```

البيانات تُحفظ داخل البرنامج، ونسخة احتياطية تلقائية في: المستندات\برنامج السلف\نسخ احتياطية
