// يضع أيقونة محافظة الأنبار في AnbarSalaf.exe (electron-builder لا يفعل ذلك على Linux مع signAndEditExecutable=false)
const fs = require('fs'), path = require('path');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const R = ResEdit.default || ResEdit;
  const exe = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.exe');
  const file = fs.existsSync(exe) ? exe : path.join(ctx.appOutDir, (ctx.packager.config.executableName || 'app') + '.exe');
  const data = fs.readFileSync(file);
  const ex = R.NtExecutable.from(data, { ignoreCert: true });
  const res = R.NtExecutableResource.from(ex);
  const ico = R.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const groups = R.Resource.IconGroupEntry.fromEntries(res.entries);
  const id = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, id, lang, ico.icons.map(i => i.data));
  res.outputResource(ex);
  fs.writeFileSync(file, Buffer.from(ex.generate()));
  console.log('  • icon set', path.basename(file));
};
