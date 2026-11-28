// تعيين كلمة مرور الموقع (أو إزالتها) ثم نشر التغيير.
// الاستخدام:
//   node tools/set-password.mjs           ← يطلب كلمة المرور (مخفية) مرتين، ويحفظ بصمتها في js/gate.js، ثم ينشر
//   node tools/set-password.mjs --remove  ← يزيل كلمة المرور
//   أضف --no-push لعدم النشر تلقائياً
// كلمة المرور نفسها لا تُكتب في أي ملف — تُحفظ بصمتها SHA-256 فقط.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const SALT = 'bosala-gate-v1:';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gatePath = join(root, 'js', 'gate.js');
const args = process.argv.slice(2);
const remove = args.includes('--remove');
const push = !args.includes('--no-push');

function askHidden(prompt) {
  return new Promise(resolve => {
    const stdin = process.stdin;
    process.stdout.write(prompt);
    let value = '';
    if (!stdin.isTTY) { // إدخال من أنبوب
      stdin.once('data', d => resolve(String(d).replace(/\r?\n$/, '')));
      return;
    }
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = ch => {
      if (ch === '\r' || ch === '\n' || ch === '\u0004') {
        stdin.setRawMode(false); stdin.pause(); stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(value);
      } else if (ch === '\u0003') { process.stdout.write('\n'); process.exit(1); }
      else if (ch === '\u007f' || ch === '\b') { if (value.length) { value = value.slice(0, -1); process.stdout.write('\b \b'); } }
      else { value += ch; process.stdout.write('*'.repeat([...ch].length)); }
    };
    stdin.on('data', onData);
  });
}

let hash = '';
if (!remove) {
  const p1 = await askHidden('اكتب كلمة المرور الجديدة: ');
  if (p1.length < 4) { console.error('كلمة المرور قصيرة جداً (4 أحرف على الأقل).'); process.exit(1); }
  const p2 = await askHidden('أعد كتابتها للتأكيد: ');
  if (p1 !== p2) { console.error('كلمتا المرور غير متطابقتين — لم يتغير شيء.'); process.exit(1); }
  hash = createHash('sha256').update(SALT + p1, 'utf8').digest('hex');
}

const src = readFileSync(gatePath, 'utf8');
const re = /const PASSWORD_HASH = '[0-9a-f]*';/;
if (!re.test(src)) { console.error('لم أجد سطر PASSWORD_HASH في js/gate.js'); process.exit(1); }
writeFileSync(gatePath, src.replace(re, `const PASSWORD_HASH = '${hash}';`));
console.log(remove ? '✔ أُزيلت كلمة المرور.' : '✔ حُفظت بصمة كلمة المرور في js/gate.js.');

if (push) {
  try {
    execSync('git add js/gate.js', { cwd: root, stdio: 'inherit' });
    execSync(`git commit -m "${remove ? 'إزالة كلمة مرور الموقع' : 'تحديث كلمة مرور الموقع'}"`, { cwd: root, stdio: 'inherit' });
    execSync('git push', { cwd: root, stdio: 'inherit' });
    console.log('✔ نُشر التغيير — يصل للموقع خلال دقيقة تقريباً.');
  } catch (e) {
    console.error('تعذّر النشر تلقائياً. نفّذ يدوياً: git add js/gate.js && git commit -m "password" && git push');
  }
}
