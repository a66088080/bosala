"""تحويل مجموعة ArabicMMLU إلى بنك أسئلة للعبة "بوصلة المعرفة".

المصدر: https://huggingface.co/datasets/MBZUAI/ArabicMMLU  (رخصة CC BY-NC 4.0)
أسئلة اختيار من متعدد من اختبارات مدرسية وجامعية حقيقية في عدة دول عربية.

الاستخدام:
    python -I tools/build_arabicmmlu.py path/to/All/test.csv path/to/All/dev.csv > js/bank-arabicmmlu.js

ما يفعله السكربت:
- يختار المواد المناسبة ويربطها بفئات اللعبة (كبار) ومواد الصغار (المرحلة الابتدائية).
- يقبل الأسئلة ذات 3 أو 4 خيارات (و5 بحذف خيار خاطئ)، ويستبعد الأسئلة المعتمدة على نص أو شكل،
  والخيارات من نوع "جميع ما سبق" لأن اللعبة تخلط ترتيب الخيارات.
- لا توجد درجة صعوبة في المصدر، فتُوزَّع النقاط حسب المرحلة الدراسية (للكبار) وبشكل متوازن (للصغار).
"""
import csv
import json
import re
import sys
import zlib

BIO_WORDS = [
    'نبات', 'حيوان', 'جسم', 'خلية', 'خلايا', 'غذاء', 'غذائي', 'الإنسان', 'عظم', 'أسنان', 'سن ', 'القلب', 'الدم',
    'رئة', 'رئتين', 'تنفس', 'جذر', 'أوراق', 'ورقة', 'زهرة', 'أزهار', 'بذور', 'بذرة', 'حشر', 'طيور', 'طائر',
    'أسماك', 'سمك', 'ثدي', 'بيئة', 'كائن', 'فطر', 'بكتيريا', 'هضم', 'عضل', 'الجلد', 'حواس', 'حاسة', 'العين',
    'الأذن', 'صحة', 'مرض', 'أمراض', 'فيتامين', 'بيض', 'يرقة', 'فراش', 'زواحف', 'برمائي', 'لاحم', 'عاشب',
    'تكاثر', 'تلقيح', 'نمو', 'ينمو', 'الدماغ', 'الهيكل', 'المعدة', 'جراثيم', 'لقاح', 'تغذية',
]

# يستبعد الأسئلة التي تعتمد على شكل أو نص أو جدول غير موجود
BAD_Q = re.compile(r'الشكل|الصورة|الرسم|المجاور|الجدول|المخطط|الخريطة|النص السابق|الفقرة|القطعة|الآتية؟?$|\\|\$|http')
# يستبعد الخيارات المرتبطة بترتيب الخيارات (تفسد عند الخلط)
BAD_OPT = re.compile(r'سبق|ما ?ذكر|ذُكر|جميعها|كلها|^جميع ما|جميع ال(إ|ا)جابات|كل ما|الإجابات|كلاهما|كلا الإجابتين|(^|\s)[أبجد]\s*(و|\+|،)\s*[أبجد](\s|$)|\([أبجد]\)|لا شيء مما')

# أسئلة محلية جداً (رموز وطنية ومحافظات) لا تناسب جمهوراً من بلدان مختلفة
BAD_LOCAL = re.compile(r'الأردن|أردني|الهاشمي|جلالة|سمو |ولي العهد|محافظ|لواء|بلدي|وطني|وطننا|منهاج|الوحدة الدراسية|الدرس')
# كتابة عامية متكررة في بعض المصادر: "ف" بدل "في"
BAD_TYPO = re.compile(r'(^|\s)ف(\s|$)')

SUBJ_AR = {
    'Islamic Studies': 'تربية إسلامية', 'Geography': 'جغرافيا', 'General Knowledge': 'معلومات عامة',
    'History': 'تاريخ', 'Biology': 'أحياء', 'Physics': 'فيزياء', 'Natural Science': 'علوم', 'Math': 'رياضيات',
}
LEVEL_AR = {'Primary': 'ابتدائي', 'Middle': 'إعدادي/متوسط', 'High': 'ثانوي', '': 'عام'}
COUNTRY_AR = {
    'Jordan': 'الأردن', 'Egypt': 'مصر', 'Palestine': 'فلسطين', 'Morocco': 'المغرب', 'Lebanon': 'لبنان',
    'UAE': 'الإمارات', 'Kuwait': 'الكويت', 'KSA': 'السعودية', '': '',
}


def h(s):
    return zlib.crc32(s.encode('utf-8'))


def two_levels(key, low, high):
    return low if h(key) % 2 == 0 else high


def classify(subject, level, question, key):
    """يعيد (الفئة، النقاط) أو None إن كان السؤال لا يُستخدم."""
    if level == 'Primary':
        if subject == 'Math':
            return 'k_math', [100, 200, 300, 500][h(key) % 4]
        if subject == 'Islamic Studies':
            return 'k_sharia', [100, 200, 300, 500][h(key) % 4]
        if subject == 'Natural Science':
            cat = 'k_bio' if any(w in question for w in BIO_WORDS) else 'k_physics'
            return cat, [100, 200, 300, 500][h(key) % 4]
        return None
    if subject == 'Islamic Studies':
        return 'islamic', (two_levels(key, 100, 200) if level in ('', 'Middle') else two_levels(key, 300, 500))
    if subject == 'Geography':
        return 'geo', (two_levels(key, 100, 200) if level == 'Middle' else two_levels(key, 300, 500))
    if subject == 'General Knowledge':
        if level == 'Middle':  # أسئلة تربية مهنية في الغالب
            return None
        return 'general', two_levels(key, 100, 200)
    if subject == 'History':
        return 'general', (200 if level == 'Middle' else 300)
    if subject == 'Natural Science' and level == 'Middle':
        return 'general', two_levels(key, 200, 300)
    if subject in ('Biology', 'Physics') and level == 'High':
        return 'general', 500
    return None


def clean(s):
    return re.sub(r'\s+', ' ', (s or '').strip())


def main(paths):
    out, seen_q = [], set()
    stats = {}
    for path in paths:
        with open(path, encoding='utf-8') as fh:
            for r in csv.DictReader(fh):
                if clean(r.get('Context')):
                    continue
                q = clean(r['Question'])
                if not (8 <= len(q) <= 220) or BAD_Q.search(q):
                    continue
                opts = [clean(r.get(f'Option {i}')) for i in range(1, 6)]
                opts = [o for o in opts if o]
                key_letter = (r.get('Answer Key') or '').strip().upper()
                if key_letter not in 'ABCDE' or not key_letter:
                    continue
                ans = 'ABCDE'.index(key_letter)
                if ans >= len(opts):
                    continue
                if len(opts) == 5:  # نحذف خياراً خاطئاً بشكل ثابت
                    drop = [i for i in range(5) if i != ans][h(q) % 4]
                    opts.pop(drop)
                    if drop < ans:
                        ans -= 1
                if len(opts) not in (3, 4) or len(set(opts)) != len(opts):
                    continue
                if any(len(o) > 110 or BAD_OPT.search(o) for o in opts):
                    continue
                if any(o.count('(') != o.count(')') for o in opts + [q]):  # تنسيق رياضي مكسور
                    continue
                full = q + ' ' + ' '.join(opts)
                if BAD_LOCAL.search(full) or BAD_TYPO.search(full):
                    continue
                norm = re.sub(r'[^\w]', '', q)
                if norm in seen_q:
                    continue
                cls = classify(r['Subject'], r.get('Level') or '', q, r['ID'] + q)
                if not cls:
                    continue
                seen_q.add(norm)
                cat, level = cls
                src = ' • '.join(x for x in [SUBJ_AR.get(r['Subject'], r['Subject']),
                                             LEVEL_AR.get(r.get('Level') or '', ''),
                                             COUNTRY_AR.get(r.get('Country') or '', '')] if x)
                out.append(['m' + r['ID'], cat, level, q, opts, ans, src])
                stats[(cat, level)] = stats.get((cat, level), 0) + 1

    sys.stdout.reconfigure(encoding='utf-8')
    print('/* بنك أسئلة مستخرج آلياً من ArabicMMLU — https://huggingface.co/datasets/MBZUAI/ArabicMMLU')
    print(' * Koto et al., 2024. رخصة CC BY-NC 4.0 (استخدام غير تجاري مع نسبة المصدر).')
    print(' * يُولَّد بالسكربت tools/build_arabicmmlu.py — لا تعدّله يدوياً.')
    print(' * الصيغة: [id, cat, level, q, options[3|4], answer, source] */')
    print('window.MMLU_QUESTIONS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';')
    for k in sorted(stats):
        print(f'{k}: {stats[k]}', file=sys.stderr)
    print(f'total: {len(out)}', file=sys.stderr)


if __name__ == '__main__':
    main(sys.argv[1:])
