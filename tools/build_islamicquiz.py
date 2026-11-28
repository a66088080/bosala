"""تحويل قاعدة IslamicQuizAPI إلى بنك أسئلة للعبة "بوصلة المعرفة".

المصدر: https://github.com/rn0x/IslamicQuizAPI  (رخصة MIT) — الإجابات مصدرها موقع الدرر السنية dorar.net
لكل سؤال 3 خيارات وثلاثة مستويات صعوبة.

الاستخدام:
    python -I tools/build_islamicquiz.py path/to/IslamicQuizAPI-main/database > js/bank-islamicquiz.js

الربط بنقاط اللعبة: المستوى 1 ← 100، المستوى 2 ← 200 أو 300، المستوى 3 ← 500.
"""
import glob
import json
import os
import re
import sys
import zlib

CATEGORIES = ['akida', 'figh', 'hadith', 'history', 'tafseer']  # نستبعد arabia (اللغة العربية)
CAP_PER_LEVEL = {'tafseer': 200}  # حتى لا يطغى التفسير على بقية الأقسام
# لعبة عائلية للمجالس: نتجنب أقسام البدع ونواقض الإيمان والأسئلة التي تسمّي الفرق، لأنها مثار خلاف
SKIP_SECTIONS = {'bida', 'e-nawagid'}
SECTS = re.compile(r'شيع|رافض|صوفي|معتزل|خوارج|خارج[يي]|أشاعر|أشعري|جهمي|ماتريدي|مرجئ|قدري|إمامي|باطني|إسماعيلي|نصيري|الفرق الضالة|أهل البدع|المبتدعة')
_HARAKAT = re.compile(r'[ً-ْٰـ]')


def h(s):
    return zlib.crc32(s.encode('utf-8'))


def clean(s):
    return re.sub(r'\s+', ' ', str(s or '').strip())


def main(root):
    out = []
    stats = {}
    for cat in CATEGORIES:
        meta = json.load(open(os.path.join(root, cat + '.json'), encoding='utf-8'))
        cat_ar = meta.get('category', '')
        sections = {d['englishName']: d['arabicName'] for d in meta.get('DataArray', [])}
        by_level = {1: [], 2: [], 3: []}
        for f in sorted(glob.glob(os.path.join(root, cat, '*', 'level-*.json'))):
            for q in json.load(open(f, encoding='utf-8')):
                text = clean(q.get('q'))
                answers = q.get('answers') or []
                opts = [clean(a.get('answer')) for a in answers]
                correct = [i for i, a in enumerate(answers) if a.get('t') == 1]
                if not text or len(text) > 220 or len(opts) != 3 or len(set(opts)) != 3 or len(correct) != 1:
                    continue
                if any(not o or len(o) > 110 for o in opts):
                    continue
                if q.get('section') in SKIP_SECTIONS:
                    continue
                if SECTS.search(_HARAKAT.sub('', text + ' ' + ' '.join(opts))):
                    continue
                # خيارات مرتبطة بترتيب الخيارات تفسد عند الخلط
                if any(re.search(r'ما سبق|جميع ما|كل ما|كلاهما|لا شيء', _HARAKAT.sub('', o)) for o in opts):
                    continue
                lvl = int(q.get('level') or 1)
                by_level.setdefault(lvl, []).append((q, text, opts, correct[0]))
        for lvl, items in by_level.items():
            items.sort(key=lambda it: h(str(it[0].get('id'))))
            cap = CAP_PER_LEVEL.get(cat)
            if cap:
                items = items[:cap]
            for q, text, opts, ans in items:
                points = 100 if lvl == 1 else 500 if lvl >= 3 else (200 if h(text) % 2 == 0 else 300)
                src = f"الدرر السنية • {cat_ar} — {sections.get(q.get('section'), '')}".rstrip(' —')
                out.append(['d' + str(q.get('id')), 'islamic', points, text, opts, ans, src])
                stats[(cat, points)] = stats.get((cat, points), 0) + 1

    sys.stdout.reconfigure(encoding='utf-8')
    print('/* بنك أسئلة شرعية مستخرج آلياً من IslamicQuizAPI — https://github.com/rn0x/IslamicQuizAPI')
    print(' * رخصة MIT. الإجابات مصدرها موقع الدرر السنية (dorar.net).')
    print(' * يُولَّد بالسكربت tools/build_islamicquiz.py — لا تعدّله يدوياً.')
    print(' * الصيغة: [id, cat, level, q, options[3], answer, source] */')
    print('window.ISLAMICQUIZ_QUESTIONS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';')
    for k in sorted(stats):
        print(f'{k}: {stats[k]}', file=sys.stderr)
    print(f'total: {len(out)}', file=sys.stderr)


if __name__ == '__main__':
    main(sys.argv[1])
