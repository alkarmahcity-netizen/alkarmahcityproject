// ينشئ برنامج التثبيت (Setup) من dist/win-unpacked بـ NSIS مباشرة (بلا wine): npm run build:setup
// 1) يضع الأيقونة ومعلومات الإصدار والناشر داخل ProgressSchedule.exe (resedit)
// 2) يوقّعه إن وُجدت PS_SIGN_PFX و PS_SIGN_PASS (tools/sign-file.js)، وكذلك Uninstall.exe والـ Setup
// 3) يكتب سكربت NSIS ويشغّل makensis ← dist/EngineeringHandTools-ProgressSchedule-<ver>-Setup.exe
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const pkg = require(path.join(ROOT, 'package.json'));
const signer = require('./sign-file.js');
const DIR = path.join(ROOT, 'dist', 'win-unpacked');
const EXE = path.join(DIR, 'ProgressSchedule.exe');
const ICO = path.join(ROOT, 'build', 'icon.ico');
const NAME = pkg.productName, VER = pkg.version, PUB = pkg.author;
const OUT = path.join(ROOT, 'dist', `EngineeringHandTools-ProgressSchedule-${VER}-Setup.exe`);

async function stamp() {
  const { NtExecutable, NtExecutableResource, Resource, Data } = await import('resedit');
  const exe = NtExecutable.from(fs.readFileSync(EXE));
  const res = NtExecutableResource.from(exe);
  const ico = Data.IconFile.from(fs.readFileSync(ICO));
  const groups = Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
  Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, ico.icons.map(i => i.data));
  const vis = Resource.VersionInfo.fromEntries(res.entries);
  const vi = vis[0] || Resource.VersionInfo.createEmpty();
  const [a, b, c] = VER.split('.').map(Number);
  vi.setFileVersion(a, b, c, 0, 1033); vi.setProductVersion(a, b, c, 0, 1033);
  const L = vi.getAllLanguagesForStringValues()[0] || { lang: 1033, codepage: 1200 };
  vi.setStringValues(L, {
    CompanyName: PUB, FileDescription: NAME, ProductName: NAME, InternalName: 'ProgressSchedule',
    OriginalFilename: 'ProgressSchedule.exe', LegalCopyright: `Copyright © ${new Date().getFullYear()} ${PUB}`,
    FileVersion: VER, ProductVersion: VER,
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(EXE, Buffer.from(exe.generate()));
}

function nsi() {
  const q = s => s.replace(/"/g, '$\\"');
  const KEY = 'Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\EngineeringHandTools-ProgressSchedule';
  return `Unicode true
ManifestDPIAware true
SetCompressor /SOLID lzma
!include "MUI2.nsh"
${signer.enabled() ? `!finalize 'node "${path.join(__dirname, 'sign-file.js')}" "%1"'
!uninstfinalize 'node "${path.join(__dirname, 'sign-file.js')}" "%1"'
` : ''}Name "${q(NAME)}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\\Programs\\EngineeringHandTools-ProgressSchedule"
InstallDirRegKey HKCU "${KEY}" "InstallLocation"
RequestExecutionLevel user
BrandingText "${q(NAME)} ${VER}"
VIProductVersion "${VER}.0"
VIAddVersionKey /LANG=1033 "ProductName" "${q(NAME)}"
VIAddVersionKey /LANG=1033 "CompanyName" "${q(PUB)}"
VIAddVersionKey /LANG=1033 "FileDescription" "${q(NAME)} Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "${VER}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${VER}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "${q(PUB)}"
!define MUI_ICON "${ICO}"
!define MUI_UNICON "${ICO}"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_ALLLANGUAGES
!define MUI_FINISHPAGE_RUN "$INSTDIR\\ProgressSchedule.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Arabic"
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd
Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
FunctionEnd

Section "Install"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  ; البرنامج مفتوح؟ نطلب إغلاقه قبل استبدال الملفات
  retry:
  ClearErrors
  FileOpen $0 "$INSTDIR\\ProgressSchedule.exe" a
  IfErrors 0 +3
    IfFileExists "$INSTDIR\\ProgressSchedule.exe" 0 +2
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "أغلق البرنامج ثم اضغط إعادة المحاولة.$\\nClose the program, then press Retry." IDRETRY retry IDCANCEL abort
  FileClose $0
  Goto go
  abort:
  Abort
  go:
  RMDir /r "$INSTDIR\\resources"
  RMDir /r "$INSTDIR\\locales"
  File /r "${DIR}\\*.*"
  File "/oname=icon.ico" "${ICO}"
  WriteUninstaller "$INSTDIR\\Uninstall.exe"
  CreateShortCut "$DESKTOP\\${q(NAME)}.lnk" "$INSTDIR\\ProgressSchedule.exe" "" "$INSTDIR\\icon.ico"
  CreateDirectory "$SMPROGRAMS\\${q(NAME)}"
  CreateShortCut "$SMPROGRAMS\\${q(NAME)}\\${q(NAME)}.lnk" "$INSTDIR\\ProgressSchedule.exe" "" "$INSTDIR\\icon.ico"
  CreateShortCut "$SMPROGRAMS\\${q(NAME)}\\Uninstall.lnk" "$INSTDIR\\Uninstall.exe"
  ; ربط ملفات المشاريع .psj بالبرنامج
  WriteRegStr HKCU "Software\\Classes\\.psj" "" "ProgressSchedule.Project"
  WriteRegStr HKCU "Software\\Classes\\ProgressSchedule.Project" "" "Progress schedule project"
  WriteRegStr HKCU "Software\\Classes\\ProgressSchedule.Project\\DefaultIcon" "" "$INSTDIR\\icon.ico"
  WriteRegStr HKCU "Software\\Classes\\ProgressSchedule.Project\\shell\\open\\command" "" '"$INSTDIR\\ProgressSchedule.exe" "%1"'
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  WriteRegStr HKCU "${KEY}" "DisplayName" "${q(NAME)}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${KEY}" "Publisher" "${q(PUB)}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\\icon.ico"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${Math.round(dirSize(DIR) / 1024)}
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "$DESKTOP\\${q(NAME)}.lnk"
  RMDir /r "$SMPROGRAMS\\${q(NAME)}"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\\Classes\\ProgressSchedule.Project"
  ReadRegStr $0 HKCU "Software\\Classes\\.psj" ""
  StrCmp $0 "ProgressSchedule.Project" 0 +2
    DeleteRegKey HKCU "Software\\Classes\\.psj"
  DeleteRegKey HKCU "${KEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ; حسابات المستخدمين والإعدادات (AppData) تبقى ولا تُحذف
SectionEnd
`;
}

function dirSize(d) {
  return fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => {
    const p = path.join(d, e.name);
    return s + (e.isDirectory() ? dirSize(p) : fs.statSync(p).size);
  }, 0);
}

(async () => {
  if (!fs.existsSync(EXE)) throw new Error('شغّل أولاً: electron-builder --win dir --x64');
  await stamp();
  if (signer.sign(EXE)) console.log('✔ signed ProgressSchedule.exe');
  const f = path.join(ROOT, 'dist', 'setup.nsi');
  fs.writeFileSync(f, '﻿' + nsi());
  execFileSync('makensis', ['-V2', f], { stdio: 'inherit' });
  console.log('✔', OUT, (fs.statSync(OUT).size / 1048576).toFixed(1) + ' MB');
})().catch(e => { console.error(e); process.exit(1); });
