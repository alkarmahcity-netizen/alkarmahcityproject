// توقيع ملف exe بشهادة توقيع البرامج (osslsigncode).
// المتغيرات: PS_SIGN_PFX (مسار ملف .pfx) و PS_SIGN_PASS (كلمة سره) واختياري PS_SIGN_TS (خادم ختم زمني).
// الاستعمال: node tools/sign-file.js <file.exe>   — بلا PS_SIGN_PFX لا يفعل شيئاً.
// المفتاح الخاص لا يوضع في المستودع أبداً.
const fs = require('fs'), { execFileSync } = require('child_process');
const NAME = 'Engineering Hand Tools Tracking & Progress Schedule';

function enabled() { return !!process.env.PS_SIGN_PFX; }

function sign(file) {
  if (!enabled()) return false;
  const tmp = file + '.signed';
  const args = ['sign', '-pkcs12', process.env.PS_SIGN_PFX, '-pass', process.env.PS_SIGN_PASS || '',
    '-n', NAME, '-h', 'sha256', '-in', file, '-out', tmp];
  if (process.env.PS_SIGN_TS) args.push('-t', process.env.PS_SIGN_TS);
  execFileSync('osslsigncode', args, { stdio: ['ignore', 'ignore', 'inherit'] });
  fs.renameSync(tmp, file);
  return true;
}

module.exports = { sign, enabled };
if (require.main === module) {
  const f = process.argv[2];
  if (!f) { console.error('usage: node tools/sign-file.js <file.exe>'); process.exit(1); }
  console.log(sign(f) ? '✔ signed ' + f : '(no PS_SIGN_PFX — not signed)');
}
