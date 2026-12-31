// 2.40.3: يضع أيقونة البرنامج ومعلومات الإصدار داخل AnbarEngineering.exe بعد التحزيم.
// السبب: signAndEditExecutable=false (لا wine على حاسبة البناء) فكان الملف الداخلي يحمل أيقونة Electron الافتراضية (الذرّة)
// فتظهر في شريط المهام بدل شعار المحافظة. resedit مكتبة JS خالصة (تأتي مع electron-builder) فلا تحتاج wine.
const fs = require('fs'), path = require('path');
module.exports = async function (ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const R = require('resedit'), app = ctx.packager.appInfo;
  const exe = path.join(ctx.appOutDir, app.productFilename + '.exe');
  const ico = path.join(ctx.packager.projectDir, 'build', 'icon.ico');
  const e = R.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true }), res = R.NtExecutableResource.from(e);
  const icons = R.Data.IconFile.from(fs.readFileSync(ico)).icons.map(i => i.data);
  const ids = R.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = ids.length ? ids[0].id : 1, lang = ids.length ? ids[0].lang : 1033;
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, icons);
  const vi = R.Resource.VersionInfo.fromEntries(res.entries)[0];
  if (vi) {
    const v = String(app.version).split('.').map(n => +n || 0);
    vi.setFileVersion(v[0], v[1], v[2], 0, 1033); vi.setProductVersion(v[0], v[1], v[2], 0, 1033);
    vi.setStringValues({ lang: 1033, codepage: 1200 }, { FileDescription: 'نظام الشؤون الهندسية الموحد', ProductName: 'نظام الشؤون الهندسية الموحد',
      CompanyName: 'محافظة الأنبار — الشؤون الهندسية', InternalName: app.productFilename, OriginalFilename: app.productFilename + '.exe', FileVersion: app.version, ProductVersion: app.version, LegalCopyright: '' });
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(e); fs.writeFileSync(exe, Buffer.from(e.generate()));
  console.log('  • afterPack: أيقونة المحافظة ومعلومات الإصدار داخل ' + path.basename(exe));
};
