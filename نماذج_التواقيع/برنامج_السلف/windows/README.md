# بناء نسخة ويندوز

غلاف Electron لبرنامج السلف. ملفات الواجهة (index.html و templates.js و lib و fonts) تُنسخ إلى مجلد `app` بجانب main.js قبل البناء:

```
mkdir app && cp -r ../index.html ../templates.js ../lib ../fonts app/ && cp icon.png app/
npm install
npm run build:win     # dist/AnbarSalaf-<ver>-Windows-x64.exe
```

البيانات تُحفظ داخل البرنامج، ونسخة احتياطية تلقائية في: المستندات\برنامج السلف\نسخ احتياطية


الأيقونة: شعار محافظة الأنبار المربع `build/icon.ico` (للملف) و`icon.png` (للنافذة). `build/seticon.js` يكتبها في AnbarSalaf.exe بعد التجميع (يلزم عند البناء على Linux).
