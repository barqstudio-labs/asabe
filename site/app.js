/* أصابع — محرّك تدريب الطباعة العربية
   مبني على نموذج الدروس والقياس في quickqwerty (MIT، Susam Pal) مع إعادة بناء كاملة
   للواجهة العربية ولوحة المفاتيح العربية 101 ومنهج عربي جديد. التفاصيل في NOTICE.txt */
(function () {
  'use strict';

  var STORE_KEY = 'asabe.progress.v1';
  var state = {
    view: 'learn',
    unit: 0,
    lesson: 0,
    text: '',
    index: 0,
    correct: 0,
    errors: 0,
    startedAt: 0,
    timer: null,
    running: false,
    finished: false,
    testMode: false,
    testEndsAt: 0,
    practiceWords: []
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function ar(n) { return Number(n).toLocaleString('ar-EG', { maximumFractionDigits: 1 }); }

  /* ---------- التخزين ---------- */
  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { lessons: {}, sessions: 0, minutes: 0, days: {} }; }
    catch (e) { return { lessons: {}, sessions: 0, minutes: 0, days: {} }; }
  }
  function saveProgress(p) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch (e) {}
  }
  var progress = loadProgress();

  function lessonKey(u, l) { return 'u' + (u + 1) + 'l' + (l + 1); }
  function lessonDone(u, l) {
    var r = progress.lessons[lessonKey(u, l)];
    return !!(r && r.acc >= 95);
  }
  function unitUnlocked(u) {
    if (u === 0) return true;
    var prev = CURRICULUM[u - 1];
    for (var i = 0; i < prev.lessons.length; i++) if (!lessonDone(u - 1, i)) return false;
    return true;
  }
  function lessonUnlocked(u, l) {
    if (!unitUnlocked(u)) return false;
    if (l === 0) return true;
    return lessonDone(u, l - 1);
  }

  var MARK = '<svg viewBox="0 0 32 32" width="46" height="46" aria-hidden="true"><defs><linearGradient id="mk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#429082"/><stop offset="1" stop-color="#003029"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#mk)"/><rect x="9.2" y="14" width="13.6" height="10.6" rx="3.2" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="16" cy="13.4" r="3" fill="#fff"/><rect x="14.4" y="17.6" width="3.2" height="3.6" rx="1.4" fill="#fff"/></svg>';
  var ICO = {
    lock: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>',
    check: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.6 4.6L19 7.6"/></svg>',
    go: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 6.5L9 12l5.5 5.5"/></svg>'
  };

  /* ---------- بناء الواجهة ---------- */
  function buildShell() {
    document.body.innerHTML = '';
    var app = el('div', 'app');
    var header = el('header', 'top');
    var brand = el('div', 'brand');
    var lg = el('span', 'logo');
    lg.innerHTML = MARK;
    brand.appendChild(lg);
    var t = el('div', 'brandtxt');
    t.appendChild(el('h1', null, 'أصابع'));
    t.appendChild(el('p', null, 'تعلّم الطباعة بالعربية بلمس المفاتيح'));
    brand.appendChild(t);
    header.appendChild(brand);

    var nav = el('nav', 'nav');
    [['learn', 'الدروس'], ['test', 'اختبار سريع'], ['custom', 'نصّك'], ['stats', 'تقدّمي']].forEach(function (item) {
      var b = el('button', 'navbtn' + (state.view === item[0] ? ' on' : ''), item[1]);
      b.setAttribute('data-view', item[0]);
      b.addEventListener('click', function () { setView(item[0]); });
      nav.appendChild(b);
    });
    header.appendChild(nav);
    app.appendChild(header);

    var main = el('main', 'main');
    main.id = 'main';
    app.appendChild(main);
    document.body.appendChild(app); var foot = el('footer'); foot.innerHTML = '<a href="LICENSE">الترخيص</a> · <a href="NOTICE.txt">إشعار المصادر</a>'; foot.style.cssText = 'text-align:center;font-size:12px;padding:18px 12px;opacity:.8'; document.body.appendChild(foot);
  }

  function setView(v) {
    stopEngine();
    state.view = v;
    Array.prototype.forEach.call(document.querySelectorAll('.navbtn'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-view') === v);
    });
    if (v === 'learn') renderLearn();
    else if (v === 'test') renderTestIntro();
    else if (v === 'custom') renderCustom();
    else renderStats();
  }

  /* ---------- قائمة الدروس ---------- */
  function renderLearn() {
    var main = $('#main');
    main.innerHTML = '';
    var wrap = el('div', 'learn');

    CURRICULUM.forEach(function (unit, ui) {
      var card = el('section', 'unit' + (unitUnlocked(ui) ? '' : ' locked'));
      var head = el('div', 'unithead');
      var h = el('div');
      h.appendChild(el('h2', null, 'الوحدة ' + ar(ui + 1) + ' — ' + unit.title));
      h.appendChild(el('p', 'sub', unit.subtitle));
      head.appendChild(h);
      if (!unitUnlocked(ui)) { var lk = el('span', 'lock'); lk.innerHTML = ICO.lock + 'مغلقة'; head.appendChild(lk); }
      card.appendChild(head);

      var list = el('div', 'lessons');
      unit.lessons.forEach(function (ls, li) {
        var open = lessonUnlocked(ui, li);
        var row = el('button', 'lesson' + (open ? '' : ' locked') + (lessonDone(ui, li) ? ' done' : ''));
        var nm = el('span', 'lname');
        nm.innerHTML = (lessonDone(ui, li) ? ICO.check : '') + '<span>' + ls.title + '</span>';
        row.appendChild(nm);
        var rec = progress.lessons[lessonKey(ui, li)];
        var meta = el('span', 'lmeta');
        if (rec) meta.textContent = ar(Math.round(rec.wpm)) + ' كلمة/د · ' + ar(rec.acc) + '٪';
        else if (open) meta.innerHTML = 'ابدأ' + ICO.go;
        else meta.innerHTML = ICO.lock;
        row.appendChild(meta);
        if (open) {
          row.addEventListener('click', function () { startLesson(ui, li); });
        }
        list.appendChild(row);
      });
      card.appendChild(list);
      wrap.appendChild(card);
    });
    main.appendChild(wrap);
  }

  /* ---------- شاشة التمرين ---------- */
  function startLesson(ui, li) {
    if (!lessonUnlocked(ui, li)) return;
    var unit = CURRICULUM[ui];
    state.unit = ui;
    state.lesson = li;
    state.testMode = false;
    state.mode = 'lesson';
    state.text = unit.lessons[li].text.replace(/\s+/g, ' ').trim();
    state.title = 'الوحدة ' + ar(ui + 1) + ' · ' + unit.lessons[li].title;
    openRunner();
  }

  function renderTestIntro() {
    var main = $('#main');
    main.innerHTML = '';
    var box = el('div', 'intro');
    box.appendChild(el('h2', null, 'اختبار سريع'));
    box.appendChild(el('p', null, 'دقيقة واحدة، كلمات من كل الدروس المفتوحة. يقيس سرعتك ودقّتك الحقيقية.'));
    var b = el('button', 'primary', 'ابدأ الاختبار');
    b.addEventListener('click', function () { startTest(); });
    box.appendChild(b);

    var gt = el('h2', null, 'أو تدرّب على كلمات مولّدة');
    gt.style.marginTop = '28px';
    box.appendChild(gt);
    box.appendChild(el('p', null, 'كلمات عربية حقيقية متدرجة الصعوبة، من الحروف اللي خلّصت دروسها بس، وكل كلمة بتظهر مرة واحدة في التمرين.'));
    var genMsg = el('p', null, '');
    genMsg.hidden = true;
    genMsg.style.color = '#a33';
    [['easy', 'سهل'], ['medium', 'متوسط'], ['hard', 'متقدّم']].forEach(function (lv) {
      var gb = el('button', 'primary', lv[1]);
      gb.addEventListener('click', function () {
        var ok = startGenerated(lv[0]);
        genMsg.hidden = !!ok;
        if (!ok) genMsg.textContent = 'لسه محتاج تخلّص دروس أكتر. التمرين المولّد بيستخدم الحروف اللي خلّصت دروسها بس — ابدأ من تبويب «الدروس».';
      });
      box.appendChild(gb);
    });
    box.appendChild(genMsg);

    main.appendChild(box);
  }

  function addChars(set, str) {
    for (var i = 0; i < (str || '').length; i++) {
      var ch = str.charAt(i);
      if (ch.trim()) set[ch] = true;
    }
    return set;
  }

  // الحروف المتعلمة = حروف الوحدات اللي فيها درس مكتمل + حروف عناوين الدروس المكتملة.
  // مش نصوص التمارين، عشان كلمة عابرة متوسّعش الحروف المدرسة.
  // الحروف المتعلمة = حروف subtitle الوحدة (الحروف المدرَّسة بالظبط) لوحدها،
  // وبس للوحدات اللي فيها درس مكتمل. مفيش أي نص حر تاني (عناوين أو نصوص تمارين).
  function learnedChars() {
    var set = {};
    for (var u = 0; u < CURRICULUM.length; u++) {
      for (var l = 0; l < CURRICULUM[u].lessons.length; l++) {
        if (!lessonDone(u, l)) { continue; }
        addChars(set, CURRICULUM[u].subtitle);
        break;
      }
    }
    return set;
  }

  function startGenerated(level) {
    var pool = (window.GENERATED_WORDS && window.GENERATED_WORDS[level]) || [];
    var learned = learnedChars();
    var allowed = pool.filter(function (w) {
      for (var i = 0; i < w.length; i++) {
        var ch = w.charAt(i);
        if (ch === ' ') continue;
        if (!learned[ch]) return false;
      }
      return true;
    });
    if (allowed.length < 6) return false;
    var shuffled = allowed.slice();
    for (var k = shuffled.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var tmp = shuffled[k]; shuffled[k] = shuffled[j]; shuffled[j] = tmp;
    }
    var out = shuffled.slice(0, 40);
    state.testMode = false;
    state.mode = 'generated';
    state.text = out.join(' ');
    state.title = 'تمرين مولّد · ' + ({ easy: 'سهل', medium: 'متوسط', hard: 'متقدّم' }[level] || '') + ' · ' + ar(out.length) + ' كلمة';
    openRunner();
    return true;
  }

  function allWords() {
    var words = {};
    CURRICULUM.forEach(function (u, ui) {
      u.lessons.forEach(function (ls, li) {
        if (!lessonUnlocked(ui, li)) return;
        ls.text.split(/\s+/).forEach(function (w) {
          w = w.replace(/[،؛؟:.]/g, '');
          if (w.length >= 3) words[w] = 1;
        });
      });
    });
    return Object.keys(words);
  }

  function startTest() {
    var pool = allWords();
    if (!pool.length) pool = ['بيت', 'كتاب', 'شمس', 'قلم'];
    var out = [];
    for (var i = 0; i < 90; i++) out.push(pool[Math.floor(Math.random() * pool.length)]);
    state.testMode = true;
    state.mode = 'test';
    state.text = out.join(' ');
    state.title = 'اختبار سريع · ٦٠ ثانية';
    openRunner();
  }

  function renderCustom() {
    var main = $('#main');
    main.innerHTML = '';
    var box = el('div', 'intro');
    box.appendChild(el('h2', null, 'تدرّب على نصّك'));
    box.appendChild(el('p', null, 'الصق أي نص عربي (مقال، درس، قصيدة) وتدرّب عليه. النص لا يخرج من جهازك.'));
    var ta = el('textarea');
    ta.placeholder = 'الصق النص هنا…';
    ta.rows = 6;
    box.appendChild(ta);
    var b = el('button', 'primary', 'ابدأ التدريب');
    b.addEventListener('click', function () {
      var txt = ta.value.replace(/\s+/g, ' ').trim();
      if (txt.length < 10) { ta.focus(); return; }
      state.testMode = false;
      state.mode = 'custom';
      state.text = txt;
      state.title = 'نصّك';
      openRunner();
    });
    box.appendChild(b);

    var gt = el('h2', null, 'أو تدرّب على كلمات مولّدة');
    gt.style.marginTop = '28px';
    box.appendChild(gt);
    box.appendChild(el('p', null, 'كلمات عربية حقيقية متدرجة الصعوبة، من الحروف اللي خلّصت دروسها بس، وكل كلمة بتظهر مرة واحدة في التمرين.'));
    var genMsg = el('p', null, '');
    genMsg.hidden = true;
    genMsg.style.color = '#a33';
    [['easy', 'سهل'], ['medium', 'متوسط'], ['hard', 'متقدّم']].forEach(function (lv) {
      var gb = el('button', 'primary', lv[1]);
      gb.addEventListener('click', function () {
        var ok = startGenerated(lv[0]);
        genMsg.hidden = !!ok;
        if (!ok) genMsg.textContent = 'لسه محتاج تخلّص دروس أكتر. التمرين المولّد بيستخدم الحروف اللي خلّصت دروسها بس — ابدأ من تبويب «الدروس».';
      });
      box.appendChild(gb);
    });
    box.appendChild(genMsg);

    main.appendChild(box);
  }

  function addChars(set, str) {
    for (var i = 0; i < (str || '').length; i++) {
      var ch = str.charAt(i);
      if (ch.trim()) set[ch] = true;
    }
    return set;
  }

  // الحروف المتعلمة = حروف الوحدات اللي فيها درس مكتمل + حروف عناوين الدروس المكتملة.
  // مش نصوص التمارين، عشان كلمة عابرة متوسّعش الحروف المدرسة.
  // الحروف المتعلمة = حروف subtitle الوحدة (الحروف المدرَّسة بالظبط) لوحدها،
  // وبس للوحدات اللي فيها درس مكتمل. مفيش أي نص حر تاني (عناوين أو نصوص تمارين).
  function learnedChars() {
    var set = {};
    for (var u = 0; u < CURRICULUM.length; u++) {
      for (var l = 0; l < CURRICULUM[u].lessons.length; l++) {
        if (!lessonDone(u, l)) { continue; }
        addChars(set, CURRICULUM[u].subtitle);
        break;
      }
    }
    return set;
  }

  function startGenerated(level) {
    var pool = (window.GENERATED_WORDS && window.GENERATED_WORDS[level]) || [];
    var learned = learnedChars();
    var allowed = pool.filter(function (w) {
      for (var i = 0; i < w.length; i++) {
        var ch = w.charAt(i);
        if (ch === ' ') continue;
        if (!learned[ch]) return false;
      }
      return true;
    });
    if (allowed.length < 6) return false;
    var shuffled = allowed.slice();
    for (var k = shuffled.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var tmp = shuffled[k]; shuffled[k] = shuffled[j]; shuffled[j] = tmp;
    }
    var out = shuffled.slice(0, 40);
    state.testMode = false;
    state.mode = 'generated';
    state.text = out.join(' ');
    state.title = 'تمرين مولّد · ' + ({ easy: 'سهل', medium: 'متوسط', hard: 'متقدّم' }[level] || '') + ' · ' + ar(out.length) + ' كلمة';
    openRunner();
    return true;
  }

  function openRunner() {
    var main = $('#main');
    main.innerHTML = '';
    state.index = 0; state.correct = 0; state.errors = 0;
    state.startedAt = 0; state.running = false; state.finished = false;

    var runner = el('div', 'runner');
    var bar = el('div', 'runbar');
    var title = el('div', 'runtitle', state.title);
    bar.appendChild(title);
    var live = el('div', 'live');
    live.innerHTML = '<span class="stat"><b id="vWpm">٠</b><i>كلمة/دقيقة</i></span>' +
      '<span class="stat"><b id="vAcc">١٠٠٪</b><i>الدقة</i></span>' +
      '<span class="stat"><b id="vTime">٠</b><i>ثانية</i></span>';
    bar.appendChild(live);
    var exit = el('button', 'ghost', 'خروج (Esc)');
    exit.addEventListener('click', function () { setView('learn'); });
    bar.appendChild(exit);
    runner.appendChild(bar);

    var prog = el('div', 'progress');
    var fill = el('div', 'fill');
    prog.appendChild(fill);
    runner.appendChild(prog);

    var textBox = el('div', 'textbox');
    textBox.id = 'textbox';
    textBox.setAttribute('dir', 'rtl');
    var textEl = el('div', 'targettext');
    textEl.id = 'targettext';
    textBox.appendChild(textEl);
    runner.appendChild(textBox);

    var hint = el('div', 'hint');
    hint.id = 'hint';
    hint.innerHTML = 'اكتب أول حرف لتبدأ. <kbd>Backspace</kbd> للتراجع، <kbd>Esc</kbd> للخروج.';
    runner.appendChild(hint);

    var kb = el('div', 'keyboard');
    kb.id = 'keyboard';
    runner.appendChild(kb);

    main.appendChild(runner);
    buildKeyboard();
    renderText();
    positionCaret();
  }

  /* ---------- عرض النص والمؤشر ---------- */
  function renderText() {
    var textEl = $('#targettext');
    textEl.innerHTML = '';
    var text = state.text;
    var i = 0;
    while (i < text.length) {
      if (text[i] === ' ') { i++; continue; }
      var j = i;
      while (j < text.length && text[j] !== ' ') j++;
      var word = text.substr(i, j - i);
      var span = el('span', 'word');
      span.textContent = word;
      span.setAttribute('data-start', String(i));
      span.setAttribute('data-end', String(j));
      textEl.appendChild(span);
      textEl.appendChild(document.createTextNode(' '));
      i = j;
    }
  }

  function currentWordSpan() {
    var words = document.querySelectorAll('.targettext .word');
    for (var k = 0; k < words.length; k++) {
      var s = +words[k].getAttribute('data-start');
      var e = +words[k].getAttribute('data-end');
      if (state.index >= s && state.index <= e) return { node: words[k], start: s, end: e };
    }
    return null;
  }

  function positionCaret() {
    var caret = $('.caret');
    if (!caret) {
      caret = el('span', 'caret');
      $('#textbox').appendChild(caret);
    }
    var found = currentWordSpan();
    if (!found) { caret.style.opacity = '0'; return; }
    caret.style.opacity = '1';
    var node = found.node.firstChild;
    if (!node) { caret.style.opacity = '0'; return; }
    var offset = Math.min(state.index - found.start, node.length);
    var range = document.createRange();
    range.setStart(node, offset);
    range.setEnd(node, offset);
    var rect = range.getBoundingClientRect();
    var boxRect = $('#textbox').getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)) { caret.style.opacity = '0'; return; }
    var rtl = true;
    caret.style.top = (rect.top - boxRect.top) + 'px';
    caret.style.height = rect.height + 'px';
    var x = rect.left - boxRect.left;
    caret.style.left = (x - 1) + 'px';
    caret.setAttribute('data-rtl', rtl ? '1' : '0');
  }

  function markWords() {
    Array.prototype.forEach.call(document.querySelectorAll('.targettext .word'), function (w) {
      var e = +w.getAttribute('data-end');
      w.classList.toggle('done', state.index >= e);
      w.classList.toggle('current', state.index >= +w.getAttribute('data-start') && state.index < e);
    });
  }

  /* ---------- لوحة المفاتيح ---------- */
  var ROWS = [
    ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='],
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'"],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/']
  ];
  var LABELS = { '`': '`', '-': '-', '=': '=', '[': '[', ']': ']', ';': '؛', "'": "'", ',': '،', '.': '.', '/': '/' };

  function buildKeyboard() {
    var kb = $('#keyboard');
    kb.innerHTML = '';
    ROWS.forEach(function (row) {
      var r = el('div', 'kbrow');
      row.forEach(function (key) {
        var map = KEYMAP[key];
        if (!map) return;
        var k = el('div', 'key');
        k.setAttribute('data-key', key);
        k.setAttribute('data-finger', map[2]);
        var base = el('span', 'kbase', map[0]);
        k.appendChild(base);
        if (map[1]) k.appendChild(el('span', 'kshift', map[1]));
        r.appendChild(k);
      });
      kb.appendChild(r);
    });
    var spaceRow = el('div', 'kbrow');
    var space = el('div', 'key space');
    space.setAttribute('data-key', ' ');
    space.setAttribute('data-finger', 'th');
    space.appendChild(el('span', 'kbase', 'مسافة'));
    spaceRow.appendChild(space);
    kb.appendChild(spaceRow);
  }

  function charToKey(ch) {
    if (ch === ' ') return { key: ' ', shift: false };
    for (var key in KEYMAP) {
      if (!Object.prototype.hasOwnProperty.call(KEYMAP, key)) continue;
      if (KEYMAP[key][0] === ch) return { key: key, shift: false };
      if (KEYMAP[key][1] === ch) return { key: key, shift: true };
    }
    return null;
  }

  function highlightKey() {
    Array.prototype.forEach.call(document.querySelectorAll('.key'), function (k) {
      k.classList.remove('next');
    });
    var target = state.text[state.index];
    if (!target) return;
    var m = charToKey(target);
    if (!m) return;
    var sel = '.key[data-key="' + (m.key === '"' ? '\\"' : m.key) + '"]';
    var node = document.querySelector(sel);
    if (node) {
      node.classList.add('next');
      node.classList.toggle('shift', !!m.shift);
    }
    var hint = $('#hint');
    if (hint && m.key !== ' ') {
      var f = KEYMAP[m.key] ? KEYMAP[m.key][2] : null;
      var finger = f && FINGER_NAMES[f] ? FINGER_NAMES[f] : '';
      hint.innerHTML = 'الحرف التالي: <b>' + target + '</b>' + (finger ? ' — ' + finger : '') +
        (m.shift ? ' (مع Shift)' : '');
    } else if (hint) {
      hint.innerHTML = 'مسافة';
    }
  }

  /* ---------- المحرّك ---------- */
  function normalize(ch) {
    var map = { '1': '١', '2': '٢', '3': '٣', '4': '٤', '5': '٥', '6': '٦', '7': '٧', '8': '٨', '9': '٩', '0': '٠' };
    return map[ch] || ch;
  }
  var DIACRITICS = 'ًٌٍَُِّْـ';

  function tick() {
    if (!state.running) return;
    var elapsed = (Date.now() - state.startedAt) / 1000;
    if (state.testMode) {
      var left = Math.max(0, Math.round((state.testEndsAt - Date.now()) / 1000));
      $('#vTime').textContent = ar(left);
      if (left <= 0) { finish(true); return; }
    } else {
      $('#vTime').textContent = ar(Math.round(elapsed));
    }
    var minutes = Math.max(elapsed / 60, 1 / 600);
    var wpm = (state.correct / 5) / minutes;
    $('#vWpm').textContent = ar(Math.round(wpm));
    var total = state.correct + state.errors;
    var acc = total ? (100 * state.correct / total) : 100;
    $('#vAcc').textContent = ar(Math.round(acc)) + '٪';
    var fill = $('.progress .fill');
    if (fill) fill.style.width = Math.min(100, 100 * state.index / state.text.length) + '%';
  }

  function startClock() {
    if (state.running) return;
    state.running = true;
    state.startedAt = Date.now();
    if (state.testMode) state.testEndsAt = Date.now() + 60000;
    state.timer = setInterval(tick, 200);
  }
  function stopEngine() {
    if (state.timer) clearInterval(state.timer);
    state.timer = null;
    state.running = false;
  }

  function handleKey(e) {
    if (state.finished) return;
    if (!document.querySelector('.runner')) return;
    if (e.key === 'Escape') { setView('learn'); return; }
    if (e.key === 'Tab') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (state.index > 0) { state.index--; markWords(); positionCaret(); highlightKey(); }
      return;
    }
    var ch = e.key;
    // مفتاح "لا" وأخواتها (لأ لإ لآ) تُنتج حرفين في نقرة واحدة
    if (ch.length > 2) return;
    if (ch.length === 2 && ch.charAt(0) !== 'ل') return;
    e.preventDefault();
    startClock();

    if (ch.length === 1 && DIACRITICS.indexOf(ch) !== -1 && DIACRITICS.indexOf(state.text[state.index]) === -1) {
      return; // حركة غير مطلوبة في الدرس: لا تُحسب خطأ
    }

    var ok = false;
    if (ch.length > 1) ok = state.text.substr(state.index, ch.length) === ch;
    else if (normalize(ch) === state.text[state.index]) ok = true;
    else if (state.text[state.index] === ' ' && ch === ' ') ok = true;

    if (ok) {
      var step = ch.length;
      state.correct += step;
      state.index += step;
      if (state.testMode && state.text.length - state.index < 60) {
        // أضف كلمات إضافية للاختبار المستمر
        var pool = allWords();
        var extra = [];
        for (var i = 0; i < 30; i++) extra.push(pool[Math.floor(Math.random() * pool.length)]);
        state.text += ' ' + extra.join(' ');
        renderText();
      }
      markWords();
      positionCaret();
      highlightKey();
      var caret = $('.caret');
      if (caret) caret.classList.remove('err');
      if (state.index >= state.text.length) finish(false);
    } else {
      state.errors++;
      var c2 = $('.caret');
      if (c2) { c2.classList.add('err'); setTimeout(function () { c2.classList.remove('err'); }, 220); }
      var cur = currentWordSpan();
      if (cur) {
        cur.node.classList.add('shake');
        setTimeout(function () { cur.node.classList.remove('shake'); }, 220);
      }
    }
    tick();
  }

  function finish(byTime) {
    stopEngine();
    state.finished = true;
    var rawElapsed = (Date.now() - state.startedAt) / 1000;
    var elapsed = Math.max(1, rawElapsed);
    // أقل من ٥ ثواني مش قياس سرعة حقيقي: نستخدم ٥ ثواني كحد أدنى للحساب
    var minutes = Math.max(rawElapsed, 5) / 60;
    var wpm = (state.correct / 5) / minutes;
    var total = state.correct + state.errors;
    var acc = total ? Math.round(100 * state.correct / total) : 0;

    if (state.mode === 'lesson' && !state.testMode) {
      var key = lessonKey(state.unit, state.lesson);
      var prev = progress.lessons[key];
      // الإتمام بيتسجّل دايمًا مهما كان زمن الدرس — الزمن بيأثر على أفضل سرعة بس
      var bestWpm = prev && prev.wpm ? Math.max(prev.wpm, Math.round(wpm * 10) / 10) : Math.round(wpm * 10) / 10;
      var bestAcc = prev && prev.acc ? Math.max(prev.acc, acc) : acc;
      progress.lessons[key] = { wpm: bestWpm, acc: bestAcc };
    }
    if (!state.testMode) {
      progress.sessions = (progress.sessions || 0) + 1;
      progress.minutes = (progress.minutes || 0) + elapsed / 60;
      var day = new Date().toISOString().slice(0, 10);
      progress.days = progress.days || {};
      progress.days[day] = (progress.days[day] || 0) + elapsed / 60;
      saveProgress(progress);
    }

    var main = $('#main');
    var box = el('div', 'result');
    box.appendChild(el('h2', null, byTime ? 'انتهى الوقت' : 'أحسنت'));
    var grid = el('div', 'rgrid');
    [['السرعة', ar(Math.round(wpm)) + ' كلمة/د'], ['الدقة', ar(acc) + '٪'], ['الأخطاء', ar(state.errors)], ['الزمن', ar(Math.round(elapsed)) + ' ث']].forEach(function (p) {
      var cell = el('div', 'rcell');
      cell.appendChild(el('b', null, p[1]));
      cell.appendChild(el('i', null, p[0]));
      grid.appendChild(cell);
    });
    box.appendChild(grid);
    var note = el('p', 'note');
    var openedNext = false;
    if (state.mode === 'lesson' && !state.testMode && acc >= 95) {
      var nextInUnit = state.lesson + 1 < CURRICULUM[state.unit].lessons.length;
      openedNext = nextInUnit ? lessonUnlocked(state.unit, state.lesson + 1)
        : (state.unit + 1 < CURRICULUM.length && unitUnlocked(state.unit + 1));
    }
    if (state.mode === 'lesson' && acc >= 95 && openedNext) note.textContent = 'دقة ممتازة. الدرس التالي فُتح.';
    else if (state.mode === 'lesson' && acc >= 95) note.textContent = 'دقة ممتازة. خلّصت دروس الوحدة دي.';
    else if (state.mode === 'lesson') note.textContent = 'الدقة تحت ٩٥٪. أعد الدرس بهدوء أكثر لفتح الدرس التالي.';
    else if (state.mode === 'test') note.textContent = 'الاختبار لا يفتح دروسًا. السرعة تُحسب على الحروف الصحيحة.';
    else note.textContent = 'تمرين جانبي — مش بيفتح دروس ولا بيغيّر تقدّمك في المنهج.';
    box.appendChild(note);

    var acts = el('div', 'acts');
    var again = el('button', 'primary', 'إعادة');
    again.addEventListener('click', function () { state.finished = false; openRunner(); });
    acts.appendChild(again);
    var next = el('button', 'ghost', 'الرجوع للدروس');
    next.addEventListener('click', function () { state.finished = false; setView('learn'); });
    acts.appendChild(next);
    if (state.mode === 'lesson' && acc >= 95) {
      var nx = el('button', 'ghost', 'الدرس التالي');
      nx.addEventListener('click', function () {
        state.finished = false;
        var unit = CURRICULUM[state.unit];
        if (state.lesson + 1 < unit.lessons.length) startLesson(state.unit, state.lesson + 1);
        else if (state.unit + 1 < CURRICULUM.length) startLesson(state.unit + 1, 0);
        else setView('learn');
      });
      acts.appendChild(nx);
    }
    box.appendChild(acts);

    main.innerHTML = '';
    main.appendChild(box);
  }

  /* ---------- التقدّم ---------- */
  function renderStats() {
    var main = $('#main');
    main.innerHTML = '';
    var box = el('div', 'intro');
    box.appendChild(el('h2', null, 'تقدّمي'));
    var doneCount = 0, totalLessons = 0;
    CURRICULUM.forEach(function (u, ui) {
      u.lessons.forEach(function (l, li) { totalLessons++; if (lessonDone(ui, li)) doneCount++; });
    });
    var grid = el('div', 'rgrid');
    [['الدروس المكتملة', ar(doneCount) + ' / ' + ar(totalLessons)],
     ['الجلسات', ar(progress.sessions || 0)],
     ['دقائق التدريب', ar(Math.round(progress.minutes || 0))]].forEach(function (p) {
      var c = el('div', 'rcell');
      c.appendChild(el('b', null, p[1]));
      c.appendChild(el('i', null, p[0]));
      grid.appendChild(c);
    });
    box.appendChild(grid);

    var table = el('table', 'stat-table');
    var thead = el('thead');
    var hr = el('tr');
    ['الدرس', 'أفضل سرعة', 'الدقة'].forEach(function (h) { hr.appendChild(el('th', null, h)); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    CURRICULUM.forEach(function (u, ui) {
      u.lessons.forEach(function (ls, li) {
        var rec = progress.lessons[lessonKey(ui, li)];
        var tr = el('tr');
        tr.appendChild(el('td', null, 'و' + ar(ui + 1) + ' · ' + ls.title));
        tr.appendChild(el('td', null, rec ? ar(Math.round(rec.wpm)) : '—'));
        tr.appendChild(el('td', null, rec ? ar(rec.acc) + '٪' : '—'));
        tbody.appendChild(tr);
      });
    });
    table.appendChild(tbody);
    box.appendChild(table);
    main.appendChild(box);
  }

  /* ---------- بدء ---------- */
  function init() {
    buildShell();
    setView('learn');
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', function () { if (document.querySelector('.runner')) positionCaret(); });
    if ('serviceWorker' in navigator) {
      var hadCtl = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        if (hadCtl) {
          navigator.serviceWorker.addEventListener('controllerchange', function () {
            window.location.reload();
          });
        }
        setInterval(function () { reg.update().catch(function () {}); }, 60 * 60 * 1000);
      }).catch(function () {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
