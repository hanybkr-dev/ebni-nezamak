(function(){
"use strict";
/* ================= أدوات عامة ================= */
const KEY = 'ebni.v1';
const AR_D = '٠١٢٣٤٥٦٧٨٩';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p) => (p || 'i') + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const pad2 = (n) => (n < 10 ? '0' : '') + n;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v) => { const n = parseFloat(String(v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : 0; };

function norm(s) {
  return String(s || '').toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ').trim();
}

/* ألوان: مزج بسيط */
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgb2hex(r) { return '#' + r.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); }
function shade(c, t) { return mix(c, '#000000', t); }
function tint(c, t) { return mix(c, '#ffffff', t); }

/* ================= الحالة ================= */
const ACTS = {};
let storageOk = true;
const S = {
  db: null, tab: 'sell', cart: [], q: '', invoice: null, sheet: null,
  gen: null, confirm: null, welcome: true, filter: 'all', editing: null, ready: false
};

function sys() { return S.db && S.db.current && S.db.systems[S.db.current] ? S.db.systems[S.db.current] : null; }
function currency() { const s = sys(); return (s && s.settings && s.settings.currency) || 'ج.م'; }
function arabicDigits() { const s = sys(); return !!(s && s.settings && s.settings.digits === 'ar'); }

function fmt(v) {
  const n = Math.round((Number(v) || 0) * 100) / 100;
  let s = n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (arabicDigits()) s = s.replace(/[0-9]/g, (d) => AR_D[+d]);
  return s;
}
function numHtml(v) { return '<span class="n">' + fmt(v) + '</span>'; }
function money(v) { return '<span class="n">' + fmt(v) + '</span> <span class="cur">' + esc(currency()) + '</span>'; }
function moneyTxt(v) { return fmt(v) + ' ' + currency(); }

function fmtDate(ts, withTime) {
  const d = new Date(ts);
  let s = pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
  if (withTime !== false) s += ' - ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  if (arabicDigits()) s = s.replace(/[0-9]/g, (x) => AR_D[+x]);
  return s;
}
function dayKey(ts) { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAYS_SHORT = ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];

/* ================= التخزين ================= */
function blankDB() { return { v: 1, current: null, systems: {}, seq: 0 }; }
function loadDB() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.systems && typeof p.systems === 'object') return p;
    }
  } catch (e) { storageOk = false; }
  return blankDB();
}
function saveDB() {
  try { localStorage.setItem(KEY, JSON.stringify(S.db)); }
  catch (e) { storageOk = false; }
}

/* ================= باليتة الألوان ================= */
function screenColors(pal, tab) {
  const p = pal.p, a1 = pal.a1, a2 = pal.a2;
  if (tab === 'stock') return { sc: a1 };
  if (tab === 'inv') return { sc: a2 };
  if (tab === 'report') return { sc: mix(a2, p, .45) };
  if (tab === 'more') return { sc: mix(a1, a2, .5) };
  if (tab === 'set') return { sc: '#475569' };
  return { sc: p };
}
function theme() { return (S.db && S.db.theme === 'light') ? 'light' : 'dark'; }
function applyPalette() {
  const dark = theme() === 'dark';
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  const shell = $('.shell');
  if (!shell) return;
  const s = sys();
  const pal = (s && s.palette) || { p: '#0f766e', a1: '#1d4ed8', a2: '#7c3aed' };
  shell.style.setProperty('--p', pal.p);
  shell.style.setProperty('--pd', dark ? shade(pal.p, .5) : shade(pal.p, .25));
  shell.style.setProperty('--ps', dark ? mix(pal.p, '#0b0f14', .8) : tint(pal.p, .9));
  shell.style.setProperty('--a1', pal.a1);
  shell.style.setProperty('--a2', pal.a2);
  const c = screenColors(pal, S.tab);
  const sc = dark ? shade(c.sc, .6) : c.sc;
  const scd = dark ? shade(c.sc, .8) : shade(c.sc, .22);
  const scs = dark ? mix(c.sc, '#0b0f14', .84) : tint(c.sc, .9);
  shell.style.setProperty('--sc', sc);
  shell.style.setProperty('--scd', scd);
  shell.style.setProperty('--scs', scs);
  const bar = $('.tabs');
  if (bar) { bar.style.setProperty('--tc', sc); bar.style.setProperty('--ts', scs); }
}

/* ================= رسائل ================= */
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  if (msg == null || String(msg).trim() === '') msg = 'تم';
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}


/* ================= أنواع الأنشطة (أصناف وأسعار ووحدات مصرية) ================= */
const TYPES = [
  {
    id: 'mobile', name: 'محل موبايلات', def: 'محل الموبايلات',
    pal: { p: '#1d4ed8', a1: '#0d9488', a2: '#b45309' },
    kw: ['موبايل', 'موبايلات', 'محمول', 'تليفون', 'هاتف', 'شاشه', 'شاشات', 'سلك شحن', 'شاحن', 'سماعه', 'سماعات', 'اكسسوار', 'تابلت', 'بركب شاشات', 'صيانه موبايل', 'باور بانك'],
    items: [['شاشة سامسونج A12 (قطعة)', 850, 6, 2], ['شاشة ايفون 11 (قطعة)', 1800, 3, 1], ['بطارية ايفون 11 (قطعة)', 450, 8, 2],
      ['شاحن سريع 25 وات (قطعة)', 120, 20, 5], ['سلك شحن تايب سي (قطعة)', 60, 30, 8], ['سماعة بلوتوث (قطعة)', 250, 12, 4],
      ['جراب سيليكون (قطعة)', 45, 25, 8], ['لزقة حماية زجاج (قطعة)', 35, 40, 10], ['باور بانك 10000 (قطعة)', 350, 7, 2],
      ['فلاشة 32 جيجا (قطعة)', 180, 15, 5], ['ريموت تلفزيون (قطعة)', 80, 10, 3]],
    svc: [['تركيب شاشة', 150], ['تغيير بطارية', 80], ['فورمات وتنزيل', 60], ['فك وتركيب', 50]]
  },
  {
    id: 'aluminum', name: 'ورشة ألومنيوم', def: 'ورشة الألومنيوم',
    pal: { p: '#475569', a1: '#0f766e', a2: '#b45309' },
    kw: ['الومنيوم', 'ورشه الومنيوم', 'شباك', 'شبابيك', 'باب الومنيوم', 'مطبخ الومنيوم', 'زجاج', 'سلك شبك', 'ضلفه', 'مقاوله الومنيوم'],
    items: [['شباك ألومنيوم (متر مربع)', 950, 12, 4], ['باب ألومنيوم (متر مربع)', 2200, 6, 2], ['ضلفة مطبخ (قطعة)', 450, 10, 3],
      ['سلك شبك (متر طولي)', 120, 25, 8], ['زجاج 4 مم (متر مربع)', 250, 20, 6], ['سيلكون (أنبوبة)', 45, 30, 10],
      ['مفصلة (قطعة)', 35, 40, 12], ['كالون (قطعة)', 180, 12, 4], ['متر ألومنيوم (متر طولي)', 170, 30, 8],
      ['برشام (علبة)', 60, 15, 5]],
    svc: [['تركيب شباك', 200], ['تركيب باب', 350], ['صيانة ضلفة', 120], ['رفع مقاس', 100]]
  },
  {
    id: 'pharmacy', name: 'صيدلية', def: 'صيدلية',
    pal: { p: '#047857', a1: '#0e7490', a2: '#1d4ed8' },
    kw: ['صيدليه', 'صيدليات', 'دواء', 'ادويه', 'علاج', 'روشته', 'فيتامين', 'فوار', 'كمامات', 'اسعافات'],
    items: [['بنادول 24 قرص (شريط)', 25, 40, 10], ['أوجمنتين 1 جم (علبة)', 85, 20, 6], ['فولتارين جل (أنبوبة)', 60, 18, 5],
      ['فيتامين سي فوار (أنبوبة)', 75, 22, 6], ['كمامات طبية (علبة 50)', 60, 15, 4], ['سرنجة 5 سم (علبة 100)', 90, 10, 3],
      ['لاصق جروح (علبة)', 25, 30, 8], ['محلول ملح 500 مل (زجاجة)', 20, 25, 8], ['مطهر جروح (زجاجة)', 45, 15, 5],
      ['شاش طبي (لفة)', 12, 40, 10]],
    svc: [['قياس ضغط', 10], ['قياس سكر', 15], ['حقنة', 10]]
  },
  {
    id: 'grocery', name: 'بقالة وسوبر ماركت', def: 'بقالة',
    pal: { p: '#c2410c', a1: '#15803d', a2: '#b45309' },
    kw: ['بقاله', 'سوبر ماركت', 'سوبرماركت', 'مواد غذائيه', 'معلبات', 'مشروبات', 'سكر', 'زيت', 'ارز', 'مكرونه'],
    items: [['سكر (كيلو)', 38, 30, 10], ['زيت عافية (1 لتر)', 95, 20, 6], ['أرز مصري (كيلو)', 35, 25, 8],
      ['مكرونة 400 جم (كيس)', 18, 40, 12], ['شاي العروسة 250 جم (علبة)', 55, 18, 6], ['نسكافيه 100 جم (برطمان)', 120, 10, 4],
      ['جبنة رومي (كيلو)', 380, 6, 2], ['مياه 1.5 لتر (زجاجة)', 8, 60, 20], ['مناديل (4 علب)', 40, 20, 6],
      ['بيض (طبق 30)', 165, 12, 4], ['صلصة 320 جم (علبة)', 22, 30, 10]],
    svc: [['توصيل طلب', 20]]
  },
  {
    id: 'clothes', name: 'محل ملابس', def: 'محل الملابس',
    pal: { p: '#be123c', a1: '#7c3aed', a2: '#0f766e' },
    kw: ['ملابس', 'هدوم', 'تيشرت', 'تي شيرت', 'بنطلون', 'قميص', 'فستان', 'جاكيت', 'حريمي', 'رجالي', 'اولادي', 'بوتيك'],
    items: [['تيشرت قطن (قطعة)', 250, 20, 6], ['بنطلون جينز (قطعة)', 550, 12, 4], ['قميص كلاسيك (قطعة)', 420, 15, 5],
      ['فستان صيفي (قطعة)', 650, 8, 3], ['جاكيت خفيف (قطعة)', 900, 6, 2], ['بلوزة سواريه (قطعة)', 480, 10, 3],
      ['شورت قطن (قطعة)', 220, 14, 4], ['طقم رياضي (طقم)', 700, 7, 2], ['حزام جلد (قطعة)', 150, 18, 5],
      ['طرحة قطن (قطعة)', 120, 22, 6]],
    svc: [['تعديل مقاس', 50]]
  },
  {
    id: 'salon', name: 'كوافير وحلاقة', def: 'الكوافير',
    pal: { p: '#7e22ce', a1: '#db2777', a2: '#0e7490' },
    kw: ['كوافير', 'حلاق', 'حلاقه', 'شعر', 'مكياج', 'ميك اب', 'صبغه', 'تجميل', 'سشوار', 'باديكير'],
    items: [['شامبو 400 مل (زجاجة)', 120, 15, 5], ['بلسم شعر (زجاجة)', 110, 12, 4], ['صبغة شعر (علبة)', 95, 20, 6],
      ['سبراي مثبت (زجاجة)', 85, 10, 3], ['زيت شعر (زجاجة)', 70, 14, 4], ['طقم منيكير (طقم)', 60, 10, 3],
      ['كريم فرد (علبة)', 150, 8, 2], ['أمواس حلاقة (باكو)', 40, 25, 8]],
    svc: [['قص شعر', 120], ['سشوار', 150], ['صبغة', 450], ['مكياج', 600], ['حلاقة ذقن', 60]]
  },
  {
    id: 'restaurant', name: 'مطعم وكافيه', def: 'المطعم',
    pal: { p: '#b91c1c', a1: '#d97706', a2: '#15803d' },
    kw: ['مطعم', 'كافيه', 'قهوه', 'اكل', 'سندوتش', 'سندوتشات', 'وجبات', 'مشروبات', 'بيتزا', 'شاورما', 'فطار'],
    items: [['سندوتش فلافل (قطعة)', 15, 60, 20], ['سندوتش شاورما (قطعة)', 55, 40, 12], ['بيتزا مارجريتا (وسط)', 120, 20, 6],
      ['طبق كشري (طبق)', 45, 30, 10], ['كوب شاي (كوب)', 10, 100, 30], ['قهوة تركي (كوب)', 25, 50, 15],
      ['عصير برتقال (كوب)', 35, 30, 10], ['مياه معدنية (زجاجة)', 8, 80, 25], ['حلو مشكل (طبق)', 40, 25, 8]],
    svc: [['توصيل', 15], ['خدمة طاولة', 0]]
  },
  {
    id: 'cars', name: 'ورشة سيارات', def: 'ورشة السيارات',
    pal: { p: '#1e3a8a', a1: '#b45309', a2: '#0f766e' },
    kw: ['سياره', 'سيارات', 'ميكانيكا', 'ميكانيكي', 'قطع غيار', 'كاوتش', 'اطارات', 'زيت موتور', 'صيانه سيارات', 'كهرباء سيارات'],
    items: [['زيت موتور 4 لتر (جالون)', 650, 12, 4], ['فلتر زيت (قطعة)', 120, 20, 6], ['فلتر هواء (قطعة)', 150, 15, 5],
      ['بوجيهات (طقم)', 280, 10, 3], ['تيل فرامل (طقم)', 550, 8, 3], ['بطارية سيارة (قطعة)', 1900, 5, 2],
      ['كاوتش مقاس 14 (قطعة)', 1300, 6, 2], ['لمبة فانوس (قطعة)', 90, 18, 5], ['مساحات (زوج)', 180, 12, 4]],
    svc: [['تغيير زيت', 80], ['ترصيص', 100], ['كشف كمبيوتر', 150], ['كهرباء', 200]]
  },
  {
    id: 'stationery', name: 'مكتبة وأدوات مدرسية', def: 'المكتبة',
    pal: { p: '#4338ca', a1: '#0e7490', a2: '#db2777' },
    kw: ['مكتبه', 'ادوات مدرسيه', 'كشاكيل', 'اقلام', 'قلم', 'ورق', 'طباعه', 'تصوير', 'كتب'],
    items: [['كشكول 60 ورقة (قطعة)', 25, 50, 15], ['قلم جاف (قطعة)', 8, 100, 30], ['قلم رصاص (قطعة)', 6, 80, 25],
      ['أستيكة (قطعة)', 4, 100, 30], ['مسطرة 30 سم (قطعة)', 12, 40, 12], ['حزمة ورق A4 (رزمة)', 180, 15, 5],
      ['مقص (قطعة)', 30, 20, 6], ['ألوان خشبية (علبة)', 65, 18, 6], ['كرتون مقوى (لوح)', 15, 30, 10]],
    svc: [['تصوير ورقة', 2], ['طباعة ورقة', 3], ['تغليف كتاب', 15]]
  },
  {
    id: 'hardware', name: 'محل حدايد ومواد بناء', def: 'محل الحدايد',
    pal: { p: '#92400e', a1: '#475569', a2: '#15803d' },
    kw: ['حدايد', 'حديد', 'اسمنت', 'رمل', 'طوب', 'مواد بناء', 'دهانات', 'بويه', 'سباكه', 'مواسير', 'سيراميك'],
    items: [['أسمنت (شيكارة 50 كجم)', 220, 40, 12], ['رمل (متر مكعب)', 180, 20, 6], ['طوب طفلي (1000 طوبة)', 1800, 8, 3],
      ['حديد 12 مم (طن)', 38000, 2, 1], ['مواسير بلاستيك (قطعة)', 65, 30, 10], ['دهان بلاستيك 9 لتر (بستلة)', 750, 10, 3],
      ['سلك كهرباء (لفة)', 420, 12, 4], ['محبس مياه (قطعة)', 90, 25, 8], ['سيراميك (متر مربع)', 180, 60, 20]],
    svc: [['توصيل', 150], ['تركيب', 200]]
  },
  {
    id: 'produce', name: 'خضار وفاكهة', def: 'محل الخضار',
    pal: { p: '#4d7c0f', a1: '#ca8a04', a2: '#0e7490' },
    kw: ['خضار', 'فاكهه', 'طماطم', 'بطاطس', 'بصل', 'سوق خضار'],
    items: [['طماطم (كيلو)', 15, 40, 12], ['بطاطس (كيلو)', 18, 50, 15], ['بصل (كيلو)', 12, 45, 12],
      ['خيار (كيلو)', 16, 30, 10], ['تفاح (كيلو)', 60, 20, 6], ['موز (كيلو)', 30, 25, 8],
      ['برتقال (كيلو)', 22, 30, 10], ['ليمون (كيلو)', 35, 15, 5], ['فلفل ألوان (كيلو)', 40, 12, 4]],
    svc: [['توصيل', 15]]
  },
  {
    id: 'bakery', name: 'فرن وحلواني', def: 'الفرن',
    pal: { p: '#b45309', a1: '#a16207', a2: '#b91c1c' },
    kw: ['فرن', 'حلواني', 'عيش', 'كيك', 'حلويات', 'بسكوت', 'معجنات', 'فطير'],
    items: [['عيش بلدي (5 أرغفة)', 10, 80, 25], ['عيش فينو (قطعة)', 3, 100, 30], ['كيك سادة (قطعة)', 90, 15, 5],
      ['بسكوت (كيلو)', 120, 20, 6], ['فطيرة جبنة (قطعة)', 35, 25, 8], ['كرواسون (قطعة)', 15, 40, 12],
      ['كنافة (كيلو)', 160, 10, 3], ['بسبوسة (كيلو)', 110, 12, 4]],
    svc: [['تورتة مناسبة', 350]]
  },
  {
    id: 'herbs', name: 'عطارة وأعشاب', def: 'العطارة',
    pal: { p: '#3f6212', a1: '#a16207', a2: '#0e7490' },
    kw: ['عطاره', 'اعشاب', 'عسل', 'زيوت', 'توابل', 'بهارات', 'بخور'],
    items: [['عسل نحل (كيلو)', 320, 12, 4], ['زيت زيتون (لتر)', 420, 10, 3], ['ينسون (ربع كيلو)', 45, 20, 6],
      ['كراوية (ربع كيلو)', 40, 20, 6], ['كمون (ربع كيلو)', 55, 18, 5], ['بهارات مشكلة (ربع كيلو)', 60, 15, 5],
      ['بخور (100 جم)', 90, 12, 4]],
    svc: [['خلطة أعشاب', 40]]
  },
  {
    id: 'optics', name: 'محل نظارات', def: 'محل النظارات',
    pal: { p: '#0e7490', a1: '#4338ca', a2: '#0f766e' },
    kw: ['نظارات', 'عدسات', 'نظاره', 'نظارات شمس'],
    items: [['نظارة طبية إطار (قطعة)', 850, 8, 3], ['نظارة شمس (قطعة)', 650, 10, 3], ['عدسة مضادة للضوء (زوج)', 400, 15, 5],
      ['عدسات لاصقة (علبة)', 250, 12, 4], ['علبة نظارة (قطعة)', 60, 20, 6], ['سلك نظارة (قطعة)', 40, 25, 8]],
    svc: [['قياس نظر', 50], ['تركيب عدسة', 100]]
  },
  {
    id: 'gym', name: 'جيم ومكملات', def: 'الجيم',
    pal: { p: '#65a30d', a1: '#0d9488', a2: '#b45309' },
    kw: ['جيم', 'مكملات', 'بروتين', 'رياضه', 'فتنس', 'كارديو'],
    items: [['بروتين واي 2 كجم (علبة)', 2200, 6, 2], ['كرياتين 300 جم (علبة)', 650, 10, 3], ['بري ورك أوت (علبة)', 450, 12, 4],
      ['شيكر (قطعة)', 120, 20, 6], ['قفاز تمرين (زوج)', 180, 15, 5]],
    svc: [['شهر تدريب', 500], ['حصة تدريب', 100]]
  },
  {
    id: 'electric', name: 'أدوات كهربائية', def: 'محل الكهرباء',
    pal: { p: '#1d4ed8', a1: '#ca8a04', a2: '#475569' },
    kw: ['كهرباء', 'ادوات كهربائيه', 'لمبات', 'لمبه', 'مفاتيح', 'افياش', 'كابل', 'مشترك'],
    items: [['لمبة ليد 9 وات (قطعة)', 45, 40, 12], ['لمبة ليد 18 وات (قطعة)', 75, 30, 10], ['مفتاح كهرباء (قطعة)', 35, 50, 15],
      ['فيشة (قطعة)', 25, 40, 12], ['كابل 2 مم (لفة)', 480, 8, 3], ['مشترك 4 مخرج (قطعة)', 90, 20, 6],
      ['دش ليد (قطعة)', 120, 15, 5]],
    svc: [['تركيب', 80], ['صيانة', 100]]
  },
  {
    id: 'carpentry', name: 'ورشة نجارة', def: 'ورشة النجارة',
    pal: { p: '#7c2d12', a1: '#a16207', a2: '#475569' },
    kw: ['نجاره', 'نجار', 'خشب', 'موبيليا', 'دولاب', 'سرير'],
    items: [['خشب MDF (لوح)', 950, 10, 3], ['خشب زان (متر)', 1400, 6, 2], ['مفصلات (طقم)', 120, 20, 6],
      ['مجرى درج (طقم)', 85, 25, 8], ['غراء خشب (علبة)', 60, 15, 5], ['مسامير (كيلو)', 45, 20, 6]],
    svc: [['تفصيل دولاب', 3500], ['تركيب', 400], ['صيانة باب', 200]]
  },
  {
    id: 'laundry', name: 'مغسلة', def: 'المغسلة',
    pal: { p: '#0369a1', a1: '#0d9488', a2: '#7c3aed' },
    kw: ['مغسله', 'غسيل', 'كي', 'دراي كلين', 'تنظيف ملابس'],
    items: [['مسحوق غسيل 3 كجم (عبوة)', 180, 12, 4], ['منعم أقمشة (زجاجة)', 75, 15, 5], ['مبيض (زجاجة)', 40, 18, 6],
      ['أكياس تغليف (100 كيس)', 90, 10, 3]],
    svc: [['غسيل (كيلو)', 20], ['كي (قطعة)', 10], ['دراي كلين بدلة', 120], ['تنظيف بطانية', 60]]
  },
  {
    id: 'generic', name: 'محل', def: 'محلّي',
    pal: { p: '#0f766e', a1: '#1d4ed8', a2: '#b45309' },
    kw: [],
    items: [['صنف أول (قطعة)', 50, 20, 5], ['صنف تاني (قطعة)', 75, 15, 5], ['صنف تالت (قطعة)', 100, 12, 4],
      ['صنف رابع (قطعة)', 150, 10, 3], ['صنف خامس (قطعة)', 200, 8, 2]],
    svc: []
  }
];
TYPES.forEach((t) => { t.kwN = (t.kw || []).map(norm).filter(Boolean); });

const EXAMPLES = [
  'عندي محل موبايلات ببيع وبركب شاشات',
  'ورشة ألومنيوم وشبابيك',
  'صيدلية',
  'بقالة وسوبر ماركت',
  'محل ملابس حريمي',
  'مطعم وكافيه',
  'محل حدايد ومواد بناء',
  'كوافير وحلاقة'
];

const STOP = ['عندي', 'عندنا', 'انا', 'محل', 'ورشه', 'في', 'فى', 'من', 'على', 'علي', 'ببيع', 'بشتري', 'وبركب', 'بركب', 'وكمان', 'كمان', 'اللي', 'اللى', 'ال', 'و', 'او', 'بس', 'ده', 'دي', 'هو', 'هي', 'مع', 'عن', 'كل', 'شيء', 'حاجه', 'حاجة'];


/* ================= محرّك التوليد ================= */
function scoreTypes(t) {
  const out = [];
  TYPES.forEach((ty) => {
    let sc = 0;
    ty.kwN.forEach((k) => {
      if (!k) return;
      if (t.indexOf(k) !== -1) {
        const words = k.split(' ').length;
        sc += 1 + (words - 1) * 0.7 + (k.length > 6 ? 0.5 : 0);
      }
    });
    if (sc > 0) out.push({ ty, sc });
  });
  out.sort((a, b) => b.sc - a.sc);
  return out;
}

function extractName(desc, ty) {
  const d = ' ' + String(desc).replace(/\s+/g, ' ') + ' ';
  const m = d.match(/(?:اسمه|اسمها|اسم المحل|اسم الشغل|اسم الورشه|اسم الورشة|اسم المشروع|اسم الشركه|باسم|اسمه:|اسم)\s*([^\n،,.;؛!؟]{2,40})/);
  if (m) {
    let n = m[1].trim().replace(/^(هو|هي|:)\s*/, '');
    n = n.split(/\s+(?:و|فى|في|عشان|وببيع|ببيع)\s+/)[0].trim();
    n = n.split(/\s+/).slice(0, 5).join(' ');
    if (n.length >= 2) return n;
  }
  return ty ? ty.def : 'محلّي';
}

/* أصناف مذكورة في الوصف من أنشطة تانية */
function crossItems(t, skipId) {
  const found = [];
  TYPES.forEach((ty) => {
    if (ty.id === skipId || ty.id === 'generic') return;
    ty.items.forEach((it) => {
      const words = norm(it[0]).split(' ').filter((w) => w.length > 2 && STOP.indexOf(w) === -1);
      const hit = words.some((w) => t.indexOf(w) !== -1);
      if (hit && found.length < 6) {
        const nm = it[0];
        if (!found.some((f) => norm(f[0]) === norm(nm))) found.push(it);
      }
    });
  });
  return found;
}

/* أصناف من كلام المستخدم نفسه لما النشاط مش معروف */
function freeItems(desc) {
  const raw = String(desc).replace(/\s+/g, ' ');
  const parts = raw.split(/[،,.;؛\n+]+|\s+و(?=\S)/).map((s) => s.trim()).filter(Boolean);
  const out = [];
  parts.forEach((p) => {
    let w = p.replace(/^(عندي|عندنا|انا|أنا|محل|ورشة|ورشه|ببيع|بشتري|وبركب|بركب|وكمان|كمان|فيه|فيها|بعمل)\s+/g, '').trim();
    w = w.replace(/\s+(ببيع|وبركب|بركب|بصين|بصلح|وكمان)$/g, '').trim();
    if (w.length < 2 || w.length > 26) return;
    const nw = norm(w);
    if (!nw || STOP.indexOf(nw) !== -1) return;
    if (out.some((o) => norm(o) === nw)) return;
    out.push(w);
  });
  return out.slice(0, 8);
}

function mkItem(name, price, stock, min, svc) {
  return { id: uid('it_'), name: name, price: Math.max(0, num(price)), stock: svc ? 0 : Math.max(0, Math.round(num(stock))), min: svc ? 0 : Math.max(0, Math.round(num(min))), svc: !!svc };
}

function makeSystem(desc) {
  const t = norm(desc);
  const ranked = scoreTypes(t);
  const best = ranked.length ? ranked[0].ty : TYPES[TYPES.length - 1];
  const typeName = best.name;
  const name = extractName(desc, best);

  const items = [];
  const push = (it, svc) => {
    const nm = it[0];
    if (items.some((x) => norm(x.name) === norm(nm))) return;
    items.push(mkItem(nm, it[1], it[2], it[3], svc));
  };

  if (best.id === 'generic') {
    const free = freeItems(desc);
    const base = free.length ? free : ['صنف أول', 'صنف تاني', 'صنف تالت'];
    base.forEach((nm, i) => push([nm, [60, 80, 100, 120, 150, 180, 200, 250][i] || 100, 20, 5]));
  } else {
    best.items.forEach((it) => push(it, false));
    crossItems(t, best.id).forEach((it) => push(it, false));
    (best.svc || []).forEach((sv) => push([sv[0], sv[1], 0, 0], true));
  }

  const s = {
    id: uid('sys_'),
    name: name,
    typeId: best.id,
    typeName: typeName,
    palette: Object.assign({}, best.pal),
    createdAt: Date.now(),
    items: items.slice(0, 16),
    invoices: [],
    invNo: 1,
    settings: { digits: 'latin', currency: 'ج.م' },
    welcome: true,
    desc: String(desc).slice(0, 300)
  };
  return s;
}

function createSystem(desc) {
  const s = ensureSystem(makeSystem(desc));
  S.db.systems[s.id] = s;
  S.db.current = s.id;
  saveDB();
  return s;
}


/* ================= أيقونات ================= */
function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; }
const IC = {
  cart: svg('<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.4a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L21 7H6"/>'),
  box: svg('<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="M3 8l9 5 9-5M12 13v8"/>'),
  receipt: svg('<path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2Z"/><path d="M9 7h6M9 11h6M9 15h4"/>'),
  chart: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  grid: svg('<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>'),
  back: svg('<path d="M9 18l6-6-6-6"/>'),
  edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  trash: svg('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'),
  mic: svg('<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>'),
  share: svg('<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4M12 2v13"/>'),
  print: svg('<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  users: svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>'),
  truck: svg('<path d="M1 3h13v13H1z"/><path d="M14 8h4l3 3v5h-7z"/><circle cx="5.5" cy="19" r="2"/><circle cx="17.5" cy="19" r="2"/>'),
  wallet: svg('<rect x="2" y="6" width="20" height="14" rx="3"/><path d="M2 10h20M16 15h2"/>'),
  bell: svg('<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
  down: svg('<path d="M12 3v14"/><path d="M6 12l6 6 6-6"/><path d="M4 21h16"/>'),
  lock: svg('<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
  check: svg('<path d="M20 6L9 17l-5-5"/>'),
  ret: svg('<path d="M3 10h11a5 5 0 0 1 0 10H8"/><path d="M7 6l-4 4 4 4"/>'),
  moon: svg('<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>'),
  book: svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/><path d="M9 7h7M9 11h5"/>'),
  card: svg('<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20"/>')
};

const TABS = [
  { id: 'sell', label: 'بيع', icon: IC.cart },
  { id: 'stock', label: 'المخزن', icon: IC.box },
  { id: 'inv', label: 'الفواتير', icon: IC.receipt },
  { id: 'report', label: 'التقرير', icon: IC.chart },
  { id: 'more', label: 'المزيد', icon: IC.grid }
];

/* ================= الشاشة الرئيسية ================= */
function renderHome() {
  const list = Object.keys(S.db.systems).map((k) => S.db.systems[k]).sort((a, b) => b.createdAt - a.createdAt);
  return '' +
    '<div class="home">' +
      '<div class="hero">' +
        '<div class="mark">' +
          '<div class="logo">ن</div>' +
          '<div><div class="firm">متقن سوفت</div><h1>ابني نظامك</h1></div>' +
        '</div>' +
        '<p>قول وصف محلك بصوتك.. والنظام يطلع جاهز يشتغل على طول: بيع ومخزن وفواتير وعملاء وتقارير.</p>' +
        '<button class="micbig" id="micBtn" data-act="mic">' + IC.mic + '<span>اتكلم وقول وصف شغلك</span></button>' +
        '<button class="themebtn" data-act="theme">' + (theme() === 'dark' ? IC.sun + ' وضع فاتح' : IC.moon + ' وضع داكن') + '</button>' +
        '<div class="michint" id="micHint"></div>' +
      '</div>' +
      '<div class="body">' +
        '<section class="card">' +
          '<label class="lbl" for="desc">أو اكتب الوصف بنفسك</label>' +
          '<textarea id="desc" rows="4" placeholder="مثال: عندي محل موبايلات ببيع وبركب شاشات"></textarea>' +
          '<div class="chips">' + EXAMPLES.map((e) => '<button class="chip" data-act="ex" data-v="' + esc(e) + '">' + esc(e) + '</button>').join('') + '</div>' +
          '<button class="btn primary big" data-act="gen">اعمل النظام</button>' +
          '<p class="tiny">مفيش حساب ولا إعداد. كل البيانات بتتحفظ على جهازك.</p>' +
        '</section>' +
        (list.length ?
          '<section class="card"><h2>أنظمتي</h2>' + list.map((s) =>
            '<div class="sysrow">' +
              '<button class="open" data-act="open" data-id="' + s.id + '"><b>' + esc(s.name) + '</b><small>' + esc(s.typeName) + ' · ' + numHtml((s.items || []).length) + ' صنف · ' + numHtml((s.invoices || []).length) + ' فاتورة</small></button>' +
              '<button class="icon danger" data-act="delsys" data-id="' + s.id + '" aria-label="حذف النظام">' + IC.trash + '</button>' +
            '</div>').join('') + '</section>' : '') +
        '<div class="credit"><b>متقن سوفت</b> — إعداد م. هاني بكر<span class="nums">01008219417 · 01222903071</span></div>' +
      '</div>' +
    '</div>';
}

function renderGen() {
  const steps = S.gen ? S.gen.steps : [];
  return '<div class="genwrap"><div class="genbox">' +
    '<div class="spinner"></div>' +
    '<h3>بجهز نظامك…</h3>' +
    '<ul class="gensteps">' + steps.map((s) => '<li class="' + (s.done ? 'done' : '') + '"><span class="dot"></span>' + esc(s.t) + '</li>').join('') + '</ul>' +
    '</div></div>';
}

/* ================= تسجيل الدخول ================= */
function renderLogin() {
  const s = sys();
  return '<div class="login">' +
    '<div class="hero" style="border-radius:0 0 26px 26px">' +
      '<div class="mark"><div class="logo">' + IC.lock + '</div><div><div class="firm">' + esc(s.name) + '</div><h1 style="font-size:23px">مين اللي بيفتح؟</h1></div></div>' +
      '<p>كل مستخدم ليه صلاحياته. صاحب المحل بيشوف كل حاجة، الكاشير بيبيع بس.</p>' +
    '</div>' +
    '<div class="body">' +
      (S.pinFor ? '<section class="card"><h2>كود الدخول</h2><div class="field"><input id="pin-in" inputmode="numeric" maxlength="4" dir="ltr" placeholder="••••" style="text-align:center;letter-spacing:8px;font-size:22px"></div>' +
        '<button class="btn primary" data-act="pin-go" style="width:100%">دخول</button></section>' : '') +
      '<section class="card"><h2>اختار المستخدم</h2>' +
        s.users.map((u) => '<div class="sysrow"><button class="open" data-act="pick-user" data-id="' + u.id + '"><b>' + esc(u.name) + '</b><small>' + (u.role === 'owner' ? 'صاحب المحل — كل الصلاحيات' : 'كاشير — البيع بس') + (u.pin ? ' · بكود' : '') + '</small></button></div>').join('') +
      '</section>' +
      '<div class="credit"><b>متقن سوفت</b> — إعداد م. هاني بكر<span class="nums">01008219417 · 01222903071</span></div>' +
    '</div></div>';
}

/* ================= هيكل النظام ================= */
function renderApp() {
  const s = sys();
  if (S.login) return renderLogin();
  const tabs = allowedTabs();
  const sub = S.sub ? subTitle() : null;
  return '<div class="app">' +
    '<header class="appbar">' +
      '<button class="icon" data-act="' + (S.sub ? 'back-sub' : 'home') + '" aria-label="رجوع">' + IC.back + '</button>' +
      '<div class="title"><b>' + esc(sub ? sub : s.name) + '</b><small>' + esc(sub ? s.name : (S.user ? s.typeName + ' · ' + S.user.name : s.typeName)) + '</small></div>' +
      '<button class="icon gold" data-act="theme" aria-label="الوضع">' + (theme() === 'dark' ? IC.sun : IC.moon) + '</button>' +
    '</header>' +
    '<main class="main">' + tabBody() + '</main>' +
    '<nav class="tabs">' + tabs.map((t) => '<button data-act="tab" data-tab="' + t.id + '" class="' + (S.tab === t.id ? 'on' : '') + '">' + t.icon + '<span>' + t.label + '</span></button>').join('') + '</nav>' +
    (S.invoice ? renderInvoiceModal() : '') +
    (S.sheet ? renderSheet() : '') +
  '</div>';
}

function tabBody() {
  if (S.sub) return subScreen();
  if (S.tab === 'stock') return tabStock();
  if (S.tab === 'inv') return tabInv();
  if (S.tab === 'report') return tabReport();
  if (S.tab === 'more') return tabMore();
  return tabSell();
}

/* ================= الفاتورة (عرض + طباعة) ================= */
function invNet(inv) {
  const ret = (inv.returns || []).reduce((a, r) => a + r.total, 0);
  return { ret: ret, net: inv.total - ret };
}

function invoiceDoc(inv) {
  const s = sys();
  const lines = inv.lines.map((l) =>
    '<tr><td>' + esc(l.name) + '</td>' +
    '<td class="c">' + numHtml(l.qty) + '</td>' +
    '<td class="c">' + money(l.price) + '</td>' +
    '<td class="e">' + money(l.price * l.qty) + '</td></tr>').join('');
  const n = invNet(inv);
  return '<div class="inv">' +
    '<div class="head"><div class="shop">' + esc(s.name) + '</div>' +
    '<div class="meta">فاتورة رقم <span class="n">' + fmt(inv.no) + '</span> · ' + fmtDate(inv.ts) + '</div>' +
    (inv.cust ? '<div class="meta">العميل: ' + esc(inv.cust) + (inv.custPhone ? ' · ' + esc(inv.custPhone) : '') + '</div>' : '') +
    (inv.by ? '<div class="meta">البايع: ' + esc(inv.by) + '</div>' : '') + '</div>' +
    '<table><thead><tr><th>الصنف</th><th class="c">الكمية</th><th class="c">السعر</th><th class="e">الإجمالي</th></tr></thead><tbody>' + lines + '</tbody></table>' +
    (inv.disc > 0 ? '<div class="trow"><span>خصم</span><span>' + money(inv.disc) + '</span></div>' : '') +
    '<div class="tot"><span>الإجمالي</span><span>' + money(n.net) + '</span></div>' +
    (n.ret > 0 ? '<div class="trow" style="color:#b42318"><span>مرتجع</span><span>− ' + money(n.ret) + '</span></div>' : '') +
    '<div class="meta" style="text-align:center;font-size:12px;color:#64748b;margin-top:6px">طريقة الدفع: ' + esc(methodLabel(inv.method)) +
      (inv.method === 'credit' ? ' · مدفوع ' + moneyTxt(inv.paid || 0) : '') + '</div>' +
    '<div class="thx">شكرًا لتعاملكم معنا<br>متقن سوفت — إعداد م. هاني بكر · 01008219417</div>' +
  '</div>';
}

function methodLabel(m) { return m === 'wallet' ? 'محفظة إلكترونية' : (m === 'credit' ? 'آجل / تقسيط' : 'كاش'); }

function renderInvoiceModal() {
  const s = sys();
  const inv = s.invoices.filter((x) => x.id === S.invoice)[0];
  if (!inv) return '';
  const owner = isOwner();
  return '<div class="overlay" data-act="close">' +
    '<div class="sheet">' +
      '<div class="sheethead"><h3>فاتورة رقم <span class="n">' + fmt(inv.no) + '</span></h3><button class="icon" data-act="close" aria-label="قفل">✕</button></div>' +
      invoiceDoc(inv) +
      '<div class="actions">' +
        '<button class="btn primary" data-act="print" data-id="' + inv.id + '">' + IC.print + ' طباعة</button>' +
        '<button class="btn" data-act="share" data-id="' + inv.id + '">' + IC.share + ' مشاركة</button>' +
      '</div>' +
      (owner ? '<div class="actions">' +
        '<button class="btn" data-act="ret-open" data-id="' + inv.id + '">' + IC.ret + ' مرتجع</button>' +
        '<button class="btn" data-act="rem-open" data-id="' + inv.id + '">' + IC.bell + ' تذكير</button>' +
      '</div>' +
      '<div class="actions"><button class="btn danger" data-act="delinv" data-id="' + inv.id + '">حذف الفاتورة</button>' +
      '<button class="btn ghost" data-act="close">إغلاق</button></div>' : '<div class="actions"><button class="btn ghost" data-act="close">إغلاق</button></div>') +
    '</div></div>';
}


/* ================= حسابات مساعدة ================= */
function cartCalc() {
  const sub = S.cart.reduce((a, l) => a + l.price * l.qty, 0);
  const disc = clamp(num(S.disc || 0), 0, sub);
  return { sub: sub, disc: disc, total: sub - disc };
}
function invTotalOf(inv) { return invNet(inv).net; }
function todaySales() {
  const s = sys(); const k = dayKey(Date.now());
  return s.invoices.filter((i) => dayKey(i.ts) === k).reduce((a, i) => a + invTotalOf(i), 0);
}
function instRemain(i) { return Math.max(0, i.total - i.paid); }
function isOverdue(i) {
  if (instRemain(i) <= 0) return false;
  const d = new Date(i.dueDate + 'T23:59:59');
  return d.getTime() < Date.now();
}
function custBalance(cid) {
  const s = sys();
  return s.installments.filter((i) => i.customerId === cid).reduce((a, i) => a + instRemain(i), 0);
}
function custById(id) { const s = sys(); return s.customers.filter((c) => c.id === id)[0] || null; }
function itemById(id) { const s = sys(); return s.items.filter((c) => c.id === id)[0] || null; }
function supplierById(id) { const s = sys(); return s.suppliers.filter((c) => c.id === id)[0] || null; }
function supplierBalance(id) {
  const s = sys();
  return s.purchases.filter((p) => p.supplierId === id).reduce((a, p) => a + Math.max(0, p.total - p.paid), 0);
}
function todayISO(offsetDays) {
  const d = new Date(); if (offsetDays) d.setDate(d.getDate() + offsetDays);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function dateISO(ts) { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function isoLabel(iso) { const p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }

/* ================= البيع ================= */
function tabSell() {
  const s = sys();
  const q = norm(S.q);
  const items = s.items.filter((it) => !q || norm(it.name).indexOf(q) !== -1);
  const c = cartCalc();
  const cust = S.cust ? custById(S.cust) : null;
  const credit = (S.method || 'cash') === 'credit';
  return '<div class="screenhead"><h2>البيع</h2><p>' + esc(s.name) + ' · ' + esc(s.typeName) + '</p>' +
      '<span class="pill">مبيعات النهاردة: ' + moneyTxt(todaySales()) + '</span></div>' +
    (s.welcome ? '<div class="welcome"><button class="x" data-act="welcome-x" aria-label="قفل">✕</button><b>نظامك جاهز</b><p>' + esc(s.name) + ' فيه ' + fmt(s.items.length) + ' صنف. دوس على الصنف يتحط في الفاتورة. الأسماء والأسعار تتعدل من «المخزن».</p></div>' : '') +
    '<div class="searchbar"><input id="search" placeholder="دوّر على صنف…" value="' + esc(S.q) + '"></div>' +
    '<div class="secthead"><h3>الأصناف</h3><span class="count">' + numHtml(items.length) + ' من ' + numHtml(s.items.length) + '</span></div>' +
    (items.length ? '<div class="grid">' + items.map((it) => {
      const out = !it.svc && it.stock <= 0;
      const low = !it.svc && !out && it.stock <= it.min;
      return '<button class="itemcard' + (out ? ' out' : '') + '" data-act="add" data-id="' + it.id + '">' +
        '<span class="nm">' + esc(it.name) + '</span>' +
        '<span class="pr">' + money(it.price) + '</span>' +
        '<span class="st' + (out ? ' zero' : (low ? ' low' : '')) + '">' + (it.svc ? 'خدمة' : (out ? 'خلص من المخزن' : 'المتبقي ' + fmt(it.stock))) + '</span>' +
      '</button>';
    }).join('') + '</div>' : '<div class="empty"><span class="big">🔍</span>مفيش صنف بالاسم ده<br>جرّب كلمة تانية</div>') +
    '<div style="margin-top:14px"><button class="btn ghost" data-act="new-item" style="width:100%">' + IC.plus + ' ضيف صنف جديد للمخزن</button></div>' +
    (S.cart.length ? cartHTML(c, cust, credit) : '');
}

function cartHTML(c, cust, credit) {
  return '<div class="cart" id="cart">' +
    '<h3><span>الفاتورة الحالية</span><span class="badge brand">' + numHtml(S.cart.reduce((a, l) => a + l.qty, 0)) + ' قطعة</span></h3>' +
    S.cart.map((l, i) =>
      '<div class="line">' +
        '<div class="lnm">' + esc(l.name) + '<small>' + money(l.price) + ' للقطعة</small></div>' +
        '<div class="stepper"><button data-act="dec" data-i="' + i + '" aria-label="أقل">−</button><span>' + fmt(l.qty) + '</span><button data-act="inc" data-i="' + i + '" aria-label="أكتر">+</button></div>' +
        '<input class="priceinput" inputmode="decimal" dir="ltr" value="' + l.price + '" data-act="lprice" data-i="' + i + '" aria-label="السعر">' +
        '<button class="del" data-act="ldel" data-i="' + i + '" aria-label="حذف">✕</button>' +
      '</div>').join('') +
    '<div class="totals">' +
      '<div class="trow"><span>الإجمالي قبل الخصم</span><span>' + money(c.sub) + '</span></div>' +
      '<div class="discrow"><span>خصم</span><input inputmode="decimal" dir="ltr" value="' + (S.disc || 0) + '" data-act="disc" aria-label="خصم"><span>' + esc(currency()) + '</span></div>' +
      '<div class="trow big"><span>المطلوب</span><span>' + money(c.total) + '</span></div>' +
      '<div class="payrow">' + ['cash', 'wallet', 'credit'].map((m) => '<button data-act="method" data-v="' + m + '" class="' + ((S.method || 'cash') === m ? 'on' : '') + '">' + methodLabel(m) + '</button>').join('') + '</div>' +
      (credit ?
        '<div class="creditbox">' +
          '<button class="btn ghost" data-act="pick-cust" style="width:100%;justify-content:space-between">' +
            '<span>' + (cust ? esc(cust.name) + (cust.phone ? ' · ' + esc(cust.phone) : '') : 'اختار العميل') + '</span><span class="badge ' + (cust ? 'ok' : 'warn') + '">' + (cust ? 'تمام' : 'مطلوب') + '</span></button>' +
          '<div class="twocol">' +
            '<div class="field" style="margin:8px 0 0"><label>دفع كام دلوقتي</label><input inputmode="decimal" dir="ltr" id="f-paidnow" value="' + (S.paidNow == null ? 0 : S.paidNow) + '"></div>' +
            '<div class="field" style="margin:8px 0 0"><label>ميعاد القسط</label><input type="date" id="f-due" value="' + (S.due || todayISO(30)) + '"></div>' +
          '</div>' +
          (cust ? '<p class="tiny" style="text-align:right;margin-top:6px">عليه قبل كده: ' + moneyTxt(custBalance(cust.id)) + '</p>' : '') +
        '</div>' : '') +
      '<button class="btn primary big" data-act="save-inv" style="margin-top:10px">حفظ الفاتورة</button>' +
    '</div></div>';
}

/* ================= المخزن ================= */
function tabStock() {
  const s = sys();
  const out = s.items.filter((i) => !i.svc && i.stock <= 0);
  const low = s.items.filter((i) => !i.svc && i.stock > 0 && i.stock <= i.min);
  const value = s.items.reduce((a, i) => a + (i.svc ? 0 : i.stock * (i.cost || i.price)), 0);
  return '<div class="screenhead"><h2>المخزن</h2><p>الكميات بتقل مع البيع وتزيد مع فاتورة المورد</p>' +
      '<span class="pill">قيمة المخزن: ' + moneyTxt(value) + '</span></div>' +
    (out.length ? '<div class="alert"><b>خلص من المخزن (' + fmt(out.length) + ')</b>' + out.map((i) => esc(i.name)).join(' · ') + '</div>' : '') +
    (low.length ? '<div class="alert warn"><b>قرب يخلص (' + fmt(low.length) + ')</b>' + low.map((i) => esc(i.name) + ' (' + fmt(i.stock) + ')').join(' · ') + '</div>' : '') +
    (out.length || low.length ? '' : '<div class="alert" style="background:#e7f6ee;border-color:#bfe6d0;color:#067647"><b>المخزن تمام</b>كل الأصناف كمياتها كويسة.</div>') +
    '<div class="secthead"><h3>الأصناف</h3><button class="btn" data-act="new-item" style="padding:8px 12px;font-size:13.5px">' + IC.plus + ' صنف جديد</button></div>' +
    '<div class="list">' + s.items.map((it) =>
      '<div class="row">' +
        '<button class="grow" data-act="edit-item" data-id="' + it.id + '" style="text-align:right">' +
          '<b>' + esc(it.name) + '</b>' +
          '<small>بيع ' + moneyTxt(it.price) + (it.svc ? ' · خدمة' : ' · تكلفة ' + moneyTxt(it.cost || 0) + ' · حد التنبيه ' + fmt(it.min)) + '</small>' +
        '</button>' +
        '<span class="end">' + (it.svc ? '<span class="badge brand">خدمة</span>' :
          (it.stock <= 0 ? '<span class="badge danger">خلص</span>' : (it.stock <= it.min ? '<span class="badge warn">' + fmt(it.stock) + ' باقي</span>' : '<span class="badge ok">' + fmt(it.stock) + '</span>'))) + '</span>' +
        '<button class="icon" data-act="edit-item" data-id="' + it.id + '" aria-label="تعديل">' + IC.edit + '</button>' +
      '</div>').join('') + '</div>';
}

/* ================= الفواتير ================= */
function tabInv() {
  const s = sys();
  const list = s.invoices.slice().sort((a, b) => b.ts - a.ts);
  const net = list.reduce((a, i) => a + invTotalOf(i), 0);
  return '<div class="screenhead"><h2>الفواتير</h2><p>كل فاتورة محفوظة — تطبعها أو تبعتـها أو ترجّعها</p>' +
      '<span class="pill">' + fmt(list.length) + ' فاتورة · صافي ' + moneyTxt(net) + '</span></div>' +
    (list.length ? '<div class="list">' + list.map((inv) => {
      const n = invNet(inv);
      return '<button class="row" data-act="open-inv" data-id="' + inv.id + '">' +
        '<span class="end" style="min-width:70px">' + money(n.net) + '</span>' +
        '<span class="grow" style="text-align:right"><b>فاتورة <span class="n">' + fmt(inv.no) + '</span>' + (inv.cust ? ' · ' + esc(inv.cust) : '') + '</b>' +
          '<small>' + fmtDate(inv.ts) + ' · ' + fmt(inv.lines.reduce((a, l) => a + l.qty, 0)) + ' قطعة' + (inv.by ? ' · ' + esc(inv.by) : '') + '</small></span>' +
        (n.ret > 0 ? '<span class="badge danger">مرتجع</span>' : '') +
        '<span class="badge ' + (inv.method === 'credit' ? 'warn' : 'brand') + '">' + methodLabel(inv.method) + '</span>' +
      '</button>';
    }).join('') + '</div>'
      : '<div class="empty"><span class="big">🧾</span>مفيش فواتير لسه<br>اعمل أول بيعة من شاشة «بيع»</div>');
}

/* ================= التقرير ================= */
function reportData() {
  const s = sys();
  const now = new Date();
  const today = dayKey(Date.now());
  const mk = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
  const r = { tSum: 0, mSum: 0, mCnt: 0, ret: 0, credit: 0, overdue: 0, allSum: 0, pur: 0, byUser: {} };
  const top = {};
  s.invoices.forEach((inv) => {
    const d = new Date(inv.ts);
    const n = invNet(inv);
    r.allSum += n.net;
    if (dayKey(inv.ts) === today) r.tSum += n.net;
    if (d.getFullYear() + '-' + pad2(d.getMonth() + 1) === mk) {
      r.mSum += n.net; r.mCnt++; r.ret += n.ret;
      inv.lines.forEach((l) => {
        const retQty = (inv.returns || []).reduce((a, x) => a + ((x.lines || []).filter((y) => norm(y.name) === norm(l.name)).reduce((b, y) => b + y.qty, 0)), 0);
        const qty = l.qty - retQty;
        if (qty <= 0) return;
        const k = norm(l.name);
        if (!top[k]) top[k] = { name: l.name, qty: 0, rev: 0 };
        top[k].qty += qty; top[k].rev += qty * l.price;
      });
      const u = inv.by || 'صاحب المحل';
      if (!r.byUser[u]) r.byUser[u] = 0;
      r.byUser[u] += n.net;
    }
  });
  s.installments.forEach((i) => { r.credit += instRemain(i); if (isOverdue(i)) r.overdue++; });
  s.purchases.forEach((p) => { const d = new Date(p.ts); if (d.getFullYear() + '-' + pad2(d.getMonth() + 1) === mk) r.pur += p.total; });
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = dayKey(d.getTime());
    const sum = s.invoices.filter((x) => dayKey(x.ts) === k).reduce((a, x) => a + invTotalOf(x), 0);
    days.push({ label: DAYS_SHORT[d.getDay()], sum: sum });
  }
  r.tops = Object.keys(top).map((k) => top[k]).sort((a, b) => b.rev - a.rev);
  r.days = days;
  r.avg = r.mCnt ? r.mSum / r.mCnt : 0;
  r.customers = s.customers.length;
  r.items = s.items.length;
  r.reminders = s.reminders.filter((x) => !x.done).length;
  return r;
}

function tabReport() {
  const r = reportData();
  const s = sys();
  const maxDay = Math.max.apply(null, r.days.map((d) => d.sum).concat([1]));
  const maxTop = r.tops.length ? r.tops[0].rev : 1;
  const outCount = s.items.filter((i) => !i.svc && i.stock <= 0).length;
  const users = Object.keys(r.byUser);
  return '<div class="screenhead"><h2>التقرير</h2><p>' + MONTHS_AR[new Date().getMonth()] + ' ' + fmt(new Date().getFullYear()) + ' — صافي بعد المرتجعات</p>' +
      '<span class="pill">إجمالي كل المبيعات: ' + moneyTxt(r.allSum) + '</span></div>' +
    '<div class="stats">' +
      '<div class="stat brand"><div class="k">مبيعات النهاردة</div><div class="v">' + money(r.tSum) + '</div></div>' +
      '<div class="stat"><div class="k">مبيعات الشهر</div><div class="v">' + money(r.mSum) + '</div></div>' +
      '<div class="stat"><div class="k">فواتير الشهر</div><div class="v">' + numHtml(r.mCnt) + '</div></div>' +
      '<div class="stat"><div class="k">مرتجعات الشهر</div><div class="v">' + money(r.ret) + '</div></div>' +
      '<div class="stat"><div class="k">متوسط الفاتورة</div><div class="v">' + money(r.avg) + '</div></div>' +
      '<div class="stat"><div class="k">مشتريات الشهر</div><div class="v">' + money(r.pur) + '</div></div>' +
    '</div>' +
    (r.credit > 0 ? '<div class="alert warn"><b>فيه أقساط مش متحصّلة: ' + moneyTxt(r.credit) + '</b>' + (r.overdue ? fmt(r.overdue) + ' قسط متأخر — شوف «الأقساط» في المزيد.' : 'مفيش متأخرات.') + '</div>' : '') +
    (outCount ? '<div class="alert"><b>أصناف خلصت من المخزن</b>' + fmt(outCount) + ' صنف محتاج تشتري منه.</div>' : '') +
    (r.reminders ? '<div class="alert warn" style="background:#eef2f6;border-color:#dbe3ec;color:#334155"><b>تذكيرات مفتوحة: ' + fmt(r.reminders) + '</b>شوف «التذكيرات» في المزيد.</div>' : '') +
    '<section class="card" style="margin-bottom:14px"><h2>آخر ٧ أيام</h2>' +
      '<div class="bars">' + r.days.map((d) => '<div class="barcol"><div class="bar" style="height:' + Math.max(3, Math.round((d.sum / maxDay) * 84)) + 'px"></div><div class="barlbl">' + d.label + '</div></div>').join('') + '</div>' +
    '</section>' +
    '<section class="card" style="margin-bottom:14px"><h2>أعلى الأصناف مبيعًا</h2>' +
      (r.tops.length ? '<div class="toplist">' + r.tops.slice(0, 5).map((t, i) =>
        '<div><div class="toprow"><span class="rank">' + fmt(i + 1) + '</span><span class="nm">' + esc(t.name) + '</span><span class="vl">' + moneyTxt(t.rev) + '</span></div>' +
        '<div class="progress"><i style="width:' + Math.round((t.rev / maxTop) * 100) + '%"></i></div>' +
        '<div style="font-size:11.5px;color:#64748b;margin-top:2px">اتبيع ' + fmt(t.qty) + ' قطعة</div></div>').join('') + '</div>'
        : '<div class="empty" style="padding:16px">لسه مفيش مبيعات الشهر ده</div>') +
    '</section>' +
    (users.length > 1 ? '<section class="card"><h2>مبيعات كل مستخدم</h2><div class="toplist">' +
      users.map((u) => '<div class="toprow"><span class="nm">' + esc(u) + '</span><span class="vl">' + moneyTxt(r.byUser[u]) + '</span></div>').join('') +
      '</div></section>' : '');
}

/* ================= المزيد ================= */
function tabMore() {
  const s = sys();
  const r = reportData();
  const menu = [
    { id: 'customers', t: 'العملاء', s: fmt(s.customers.length) + ' عميل · مستحق ' + moneyTxt(s.customers.reduce((a, c) => a + custBalance(c.id), 0)), ic: IC.users },
    { id: 'installments', t: 'الأقساط والمتأخرات', s: fmt(s.installments.length) + ' قسط · ' + (r.overdue ? fmt(r.overdue) + ' متأخر' : 'مفيش متأخر'), ic: IC.card },
    { id: 'suppliers', t: 'الموردين والمشتريات', s: fmt(s.suppliers.length) + ' مورد · ' + fmt(s.purchases.length) + ' فاتورة', ic: IC.truck },
    { id: 'reminders', t: 'التذكيرات', s: fmt(s.reminders.filter((x) => !x.done).length) + ' تذكير مفتوح', ic: IC.bell },
    { id: 'guide', t: 'طريقة التشغيل', s: 'دليل خطوة بخطوة — عربي وإنجليزي', ic: IC.book },
    { id: 'users', t: 'المستخدمين', s: s.users.length ? fmt(s.users.length) + ' مستخدم' : 'مستخدم واحد (إنت)', ic: IC.lock },
    { id: 'settings', t: 'الإعدادات والنسخ', s: 'اسم المحل · إكسل · نسخة احتياطية', ic: IC.gear }
  ];
  return '<div class="screenhead"><h2>المزيد</h2><p>كل أدوات المحل في مكان واحد</p></div>' +
    '<button class="lpopen" data-act="share-system"><span class="lpoic">' + IC.share + '</span><span><b>لينك البرنامج</b><small>تبعت اللينك للمحل — يفتح النظام جاهز باسمه وأصنافه على طول</small></span></button>' +
    '<button class="lpopen ghostline" data-act="lp-open"><span class="lpoic">' + IC.receipt + '</span><span><b>صفحة البيع</b><small>اختياري — صفحة تعريف بالمحل وسعر البرنامج</small></span></button>' +
    '<div class="menu">' + menu.map((m) =>
      '<button class="menucard" data-act="sub" data-sub="' + m.id + '">' +
        '<span class="mic2">' + m.ic + '</span>' +
        '<span class="mt"><b>' + m.t + '</b><small>' + m.s + '</small></span>' +
        '<span class="chev">‹</span>' +
      '</button>').join('') + '</div>' +
    '<div class="credit" style="margin-top:18px"><b>متقن سوفت</b> — إعداد م. هاني بكر<span class="nums">01008219417 · 01222903071</span></div>';
}


/* ================= صلاحيات ================= */
function isOwner() { return !S.user || S.user.role === 'owner'; }
function allowedTabs() {
  if (!isOwner()) return TABS.filter((t) => t.id === 'sell');
  return TABS;
}
function subTitle() {
  const m = {
    customers: 'العملاء', customer: 'ملف العميل', suppliers: 'الموردين', supplier: 'ملف المورد',
    installments: 'الأقساط والمتأخرات', reminders: 'التذكيرات', users: 'المستخدمين', settings: 'الإعدادات', guide: 'طريقة التشغيل'
  };
  return m[S.sub] || '';
}
function subScreen() {
  if (S.sub === 'customers') return screenCustomers();
  if (S.sub === 'customer') return screenCustomer();
  if (S.sub === 'suppliers') return screenSuppliers();
  if (S.sub === 'supplier') return screenSupplier();
  if (S.sub === 'installments') return screenInstallments();
  if (S.sub === 'reminders') return screenReminders();
  if (S.sub === 'users') return screenUsers();
  if (S.sub === 'settings') return screenSettings();
  if (S.sub === 'guide') return screenGuide();
  return '';
}

/* ================= العملاء ================= */
function screenCustomers() {
  const s = sys();
  const list = s.customers.slice().sort((a, b) => custBalance(b.id) - custBalance(a.id));
  const totalDue = list.reduce((a, c) => a + custBalance(c.id), 0);
  return '<div class="screenhead"><h2>العملاء</h2><p>ملف كل عميل وتاريخ مشترياته وحسابه</p>' +
      '<span class="pill">' + fmt(list.length) + ' عميل · مستحق ' + moneyTxt(totalDue) + '</span></div>' +
    '<button class="btn primary" data-act="cust-new" style="width:100%;margin-bottom:14px">' + IC.plus + ' عميل جديد</button>' +
    (list.length ? '<div class="list">' + list.map((c) => {
      const invs = s.invoices.filter((i) => i.custId === c.id);
      const spent = invs.reduce((a, i) => a + invTotalOf(i), 0);
      const due = custBalance(c.id);
      return '<button class="row" data-act="open-cust" data-id="' + c.id + '">' +
        '<span class="end" style="min-width:70px">' + (due > 0 ? '<span style="color:#b45309">' + money(due) + '</span>' : '<span class="badge ok">مسدد</span>') + '</span>' +
        '<span class="grow" style="text-align:right"><b>' + esc(c.name) + '</b><small>' + esc(c.phone || 'بدون رقم') + ' · ' + fmt(invs.length) + ' فاتورة · ' + moneyTxt(spent) + '</small></span>' +
      '</button>';
    }).join('') + '</div>' : '<div class="empty"><span class="big">👥</span>مفيش عملاء لسه<br>ضيف عميل أو اعمل بيعة آجل</div>');
}

function screenCustomer() {
  const s = sys();
  const c = custById(S.custView);
  if (!c) return '<div class="empty">العميل مش موجود</div>';
  const invs = s.invoices.filter((i) => i.custId === c.id).sort((a, b) => b.ts - a.ts);
  const insts = s.installments.filter((i) => i.customerId === c.id);
  const spent = invs.reduce((a, i) => a + invTotalOf(i), 0);
  const due = custBalance(c.id);
  return '<section class="card" style="margin-bottom:14px">' +
      '<div class="row" style="border:0;padding:0"><div class="grow"><b style="font-size:17px">' + esc(c.name) + '</b><small>' + esc(c.phone || 'بدون رقم') + (c.note ? ' · ' + esc(c.note) : '') + '</small></div>' +
      '<button class="icon" data-act="cust-edit" data-id="' + c.id + '" aria-label="تعديل">' + IC.edit + '</button></div>' +
      '<div class="stats" style="margin:14px 0 0">' +
        '<div class="stat"><div class="k">إجمالي المشتريات</div><div class="v">' + money(spent) + '</div></div>' +
        '<div class="stat brand"><div class="k">المستحق عليه</div><div class="v">' + money(due) + '</div></div>' +
      '</div></section>' +
    (insts.length ? '<section class="card" style="margin-bottom:14px"><h2>الأقساط</h2><div class="list">' + insts.map((i) =>
      '<div class="row"><div class="grow"><b>فاتورة <span class="n">' + fmt(i.invNo) + '</span></b><small>استحقاق ' + isoLabel(i.dueDate) + ' · مدفوع ' + moneyTxt(i.paid) + '</small></div>' +
      (instRemain(i) <= 0 ? '<span class="badge ok">خلص</span>' : '<span class="badge ' + (isOverdue(i) ? 'danger' : 'warn') + '">' + money(instRemain(i)) + '</span>') +
      (instRemain(i) > 0 ? '<button class="icon" data-act="pay-open" data-id="' + i.id + '" aria-label="دفع">' + IC.wallet + '</button>' : '') +
      '</div>').join('') + '</div></section>' : '') +
    '<section class="card" style="margin-bottom:14px"><h2>فواتير العميل</h2>' +
      (invs.length ? '<div class="list">' + invs.map((inv) =>
        '<button class="row" data-act="open-inv" data-id="' + inv.id + '"><span class="end">' + money(invTotalOf(inv)) + '</span>' +
        '<span class="grow" style="text-align:right"><b>فاتورة <span class="n">' + fmt(inv.no) + '</span></b><small>' + fmtDate(inv.ts) + ' · ' + methodLabel(inv.method) + '</small></span></button>').join('') + '</div>'
        : '<div class="empty" style="padding:14px">مفيش فواتير</div>') + '</section>' +
    '<div class="actions" style="display:flex;gap:9px"><button class="btn" data-act="rem-new" data-id="' + c.id + '" style="flex:1">' + IC.bell + ' تذكير متابعة</button>' +
    '<button class="btn danger" data-act="cust-del" data-id="' + c.id + '" style="flex:1">حذف العميل</button></div>';
}

/* ================= الموردين ================= */
function screenSuppliers() {
  const s = sys();
  const totalDue = s.suppliers.reduce((a, x) => a + supplierBalance(x.id), 0);
  return '<div class="screenhead"><h2>الموردين والمشتريات</h2><p>فاتورة المورد بتزوّد المخزن وبتسجل اللي عليك</p>' +
      '<span class="pill">' + fmt(s.suppliers.length) + ' مورد · عليك ' + moneyTxt(totalDue) + '</span></div>' +
    '<button class="btn primary" data-act="sup-new" style="width:100%;margin-bottom:10px">' + IC.plus + ' مورد جديد</button>' +
    (s.suppliers.length ? '<div class="list">' + s.suppliers.map((sp) => {
      const ps = s.purchases.filter((p) => p.supplierId === sp.id);
      const bal = supplierBalance(sp.id);
      return '<button class="row" data-act="open-sup" data-id="' + sp.id + '">' +
        '<span class="end" style="min-width:70px">' + (bal > 0 ? '<span style="color:#b42318">' + money(bal) + '</span>' : '<span class="badge ok">مسدد</span>') + '</span>' +
        '<span class="grow" style="text-align:right"><b>' + esc(sp.name) + '</b><small>' + esc(sp.phone || 'بدون رقم') + ' · ' + fmt(ps.length) + ' فاتورة مورد</small></span>' +
      '</button>';
    }).join('') + '</div>' : '<div class="empty"><span class="big">🚚</span>مفيش موردين لسه<br>ضيف مورد وسجّل فاتورة بضاعة</div>');
}

function screenSupplier() {
  const s = sys();
  const sp = supplierById(S.supView);
  if (!sp) return '<div class="empty">المورد مش موجود</div>';
  const ps = s.purchases.filter((p) => p.supplierId === sp.id).sort((a, b) => b.ts - a.ts);
  const bal = supplierBalance(sp.id);
  return '<section class="card" style="margin-bottom:14px">' +
      '<div class="row" style="border:0;padding:0"><div class="grow"><b style="font-size:17px">' + esc(sp.name) + '</b><small>' + esc(sp.phone || 'بدون رقم') + '</small></div>' +
      '<button class="icon danger" data-act="sup-del" data-id="' + sp.id + '" aria-label="حذف">' + IC.trash + '</button></div>' +
      '<div class="stats" style="margin:14px 0 0"><div class="stat"><div class="k">فواتير المورد</div><div class="v">' + numHtml(ps.length) + '</div></div>' +
      '<div class="stat brand"><div class="k">عليك للمورد</div><div class="v">' + money(bal) + '</div></div></div>' +
      '<button class="btn primary" data-act="pur-new" data-id="' + sp.id + '" style="width:100%;margin-top:12px">' + IC.plus + ' فاتورة مورد جديدة</button>' +
    '</section>' +
    '<section class="card"><h2>فواتير المورد</h2>' +
      (ps.length ? '<div class="list">' + ps.map((p) =>
        '<div class="row"><div class="grow"><b>فاتورة <span class="n">' + fmt(p.no) + '</span></b><small>' + fmtDate(p.ts) + ' · ' + fmt(p.lines.length) + ' صنف · مدفوع ' + moneyTxt(p.paid) + '</small></div>' +
        '<span class="end">' + money(p.total) + '</span>' +
        (p.total - p.paid > 0 ? '<button class="icon" data-act="pay-sup" data-id="' + p.id + '" aria-label="سداد">' + IC.wallet + '</button>' : '') + '</div>').join('') + '</div>'
        : '<div class="empty" style="padding:14px">مفيش فواتير لسه</div>') + '</section>';
}

/* ================= الأقساط ================= */
function screenInstallments() {
  const s = sys();
  const list = s.installments.slice().sort((a, b) => (instRemain(b) > 0 ? 1 : 0) - (instRemain(a) > 0 ? 1 : 0) || String(a.dueDate).localeCompare(String(b.dueDate)));
  const due = list.reduce((a, i) => a + instRemain(i), 0);
  const od = list.filter(isOverdue).length;
  return '<div class="screenhead"><h2>الأقساط والمتأخرات</h2><p>كل قسط مدفوع منه كام والباقي إمتى</p>' +
      '<span class="pill">مستحق ' + moneyTxt(due) + (od ? ' · ' + fmt(od) + ' متأخر' : '') + '</span></div>' +
    (list.length ? '<div class="list">' + list.map((i) => {
      const c = custById(i.customerId);
      const rem = instRemain(i);
      return '<div class="row">' +
        '<div class="grow"><b>' + esc(c ? c.name : 'عميل محذوف') + ' · فاتورة <span class="n">' + fmt(i.invNo) + '</span></b>' +
          '<small>استحقاق ' + isoLabel(i.dueDate) + ' · مدفوع ' + moneyTxt(i.paid) + ' من ' + moneyTxt(i.total) + '</small>' +
          '<div class="progress" style="margin-top:6px"><i style="width:' + Math.round((i.paid / Math.max(1, i.total)) * 100) + '%"></i></div></div>' +
        '<span class="badge ' + (rem <= 0 ? 'ok' : (isOverdue(i) ? 'danger' : 'warn')) + '">' + (rem <= 0 ? 'خلص' : money(rem)) + '</span>' +
        (rem > 0 ? '<button class="icon" data-act="pay-open" data-id="' + i.id + '" aria-label="دفع">' + IC.wallet + '</button>' : '') +
      '</div>';
    }).join('') + '</div>' : '<div class="empty"><span class="big">💳</span>مفيش أقساط<br>لما تبيع «آجل / تقسيط» القسط يظهر هنا</div>');
}

/* ================= التذكيرات ================= */
function reminderTemplate() {
  const t = sys().typeId;
  const map = {
    cars: 'تغيير زيت وفلتر', mobile: 'استلام الجهاز بعد الصيانة', aluminum: 'موعد تركيب/استلام',
    pharmacy: 'تذكير دواء شهري', salon: 'متابعة العميلة', gym: 'تجديد اشتراك', clothes: 'استلام تعديل المقاس',
    restaurant: 'طلب/حجز متكرر', bakery: 'طلب مناسبة', optics: 'استلام النظارة', laundry: 'استلام الغسيل',
    carpentry: 'موعد تسليم', hardware: 'موعد توصيل', produce: 'طلب دوري'
  };
  return map[t] || 'متابعة العميل';
}

function screenReminders() {
  const s = sys();
  const list = s.reminders.slice().sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || String(a.dueDate).localeCompare(String(b.dueDate)));
  const open = list.filter((x) => !x.done);
  return '<div class="screenhead"><h2>التذكيرات</h2><p>صيانة، استلام، أو متابعة عميل في ميعادها</p>' +
      '<span class="pill">' + fmt(open.length) + ' تذكير مفتوح</span></div>' +
    '<button class="btn primary" data-act="rem-new" style="width:100%;margin-bottom:14px">' + IC.plus + ' تذكير جديد</button>' +
    (list.length ? '<div class="list">' + list.map((r) => {
      const late = !r.done && r.dueDate < todayISO(0);
      return '<div class="row">' +
        '<div class="grow"><b' + (r.done ? ' style="opacity:.55"' : '') + '>' + esc(r.title) + '</b>' +
          '<small>' + isoLabel(r.dueDate) + (r.custName ? ' · ' + esc(r.custName) : '') + (r.phone ? ' · ' + esc(r.phone) : '') + '</small></div>' +
        (r.done ? '<span class="badge ok">تم</span>' : (late ? '<span class="badge danger">متأخر</span>' : '<span class="badge warn">جاي</span>')) +
        (!r.done ? '<button class="icon" data-act="rem-done" data-id="' + r.id + '" aria-label="تم">' + IC.check + '</button>' : '') +
        '<button class="icon danger" data-act="rem-del" data-id="' + r.id + '" aria-label="حذف">' + IC.trash + '</button>' +
      '</div>';
    }).join('') + '</div>' : '<div class="empty"><span class="big">🔔</span>مفيش تذكيرات<br>ضيف تذكير صيانة أو متابعة عميل</div>');
}

/* ================= المستخدمين ================= */
function screenUsers() {
  const s = sys();
  return '<div class="screenhead"><h2>المستخدمين</h2><p>صاحب المحل بيشوف كل حاجة، الكاشير بيبيع بس</p></div>' +
    '<div class="alert warn" style="background:#eef2f6;border-color:#dbe3ec;color:#334155"><b>ملاحظة أمنية</b>الأرقام والصلاحيات محفوظة على الجهاز ده. الكاشير مش هيشوف المخزن ولا التقارير ولا الأرباح.</div>' +
    '<button class="btn primary" data-act="user-new" style="width:100%;margin-bottom:14px">' + IC.plus + ' مستخدم جديد</button>' +
    '<div class="list">' + s.users.map((u) =>
      '<div class="row"><div class="grow"><b>' + esc(u.name) + '</b><small>' + (u.role === 'owner' ? 'صاحب المحل — كل الصلاحيات' : 'كاشير — البيع بس') + (u.pin ? ' · بكود ' + fmt(String(u.pin).length) + ' أرقام' : ' · بدون كود') + '</small></div>' +
      '<button class="icon danger" data-act="user-del" data-id="' + u.id + '" aria-label="حذف">' + IC.trash + '</button></div>').join('') +
    '</div>';
}

/* ================= الإعدادات ================= */
function screenSettings() {
  const s = sys();
  return '<section class="card" style="margin-bottom:14px">' +
      '<div class="field"><label>اسم المحل</label><input id="set-name" value="' + esc(s.name) + '"></div>' +
      '<div class="field"><label>العملة</label><input id="set-cur" value="' + esc(s.settings.currency) + '"></div>' +
      '<div class="field"><label>الوضع</label><div class="seg">' +
        '<button data-act="theme-set" data-v="dark" class="' + (theme() === 'dark' ? 'on' : '') + '">داكن</button>' +
        '<button data-act="theme-set" data-v="light" class="' + (theme() === 'light' ? 'on' : '') + '">فاتح</button>' +
      '</div></div>' +
      '<div class="field"><label>شكل الأرقام</label><div class="seg">' +
        '<button data-act="digits" data-v="latin" class="' + (s.settings.digits !== 'ar' ? 'on' : '') + '">1 2 3</button>' +
        '<button data-act="digits" data-v="ar" class="' + (s.settings.digits === 'ar' ? 'on' : '') + '">١ ٢ ٣</button>' +
      '</div></div>' +
      '<button class="btn primary" data-act="save-set" style="width:100%">حفظ الإعدادات</button>' +
    '</section>' +
    '<section class="card" style="margin-bottom:14px"><h2>تصدير إكسل</h2>' +
      '<p style="font-size:13.5px;color:#5b6b80;line-height:1.9;margin-bottom:12px">ملفات CSV بتفتح على إكسل وفيها كل البيانات.</p>' +
      '<div class="exportgrid">' +
        [['sales', 'المبيعات'], ['stock', 'المخزن'], ['customers', 'العملاء'], ['installments', 'الأقساط'], ['purchases', 'المشتريات'], ['reminders', 'التذكيرات']].map((k) =>
          '<button class="btn" data-act="csv" data-v="' + k[0] + '">' + IC.down + ' ' + k[1] + '</button>').join('') +
      '</div>' +
    '</section>' +
    '<section class="card" style="margin-bottom:14px"><h2>نسخة احتياطية</h2>' +
      '<p style="font-size:13.5px;color:#5b6b80;line-height:1.9;margin-bottom:12px">بياناتك على الجهاز ده بس. نزّل نسخة قبل ما تمسح بيانات المتصفح أو تغيّر الموبايل.</p>' +
      '<div style="display:flex;gap:9px"><button class="btn" data-act="backup" style="flex:1">تنزيل نسخة</button>' +
      '<button class="btn" data-act="restore-btn" style="flex:1">استرجاع نسخة</button></div>' +
      '<input type="file" id="restore-file" accept=".json,application/json" style="display:none">' +
      '<p class="tiny" id="storage-msg">' + (storageOk ? 'الحفظ على الجهاز شغال ✓' : 'المتصفح مش بيسمح بالحفظ — افتح الصفحة في وضع عادي') + '</p>' +
    '</section>' +
    '<section class="card" style="margin-bottom:14px"><h2>نظام تاني</h2>' +
      '<p style="font-size:13.5px;color:#5b6b80;line-height:1.9;margin-bottom:12px">اعمل نظام لنشاط تاني — كل نظام بياناته لوحده.</p>' +
      '<button class="btn primary" data-act="home" style="width:100%">اعمل نظام جديد</button></section>' +
    '<section class="card"><h2>مسح</h2><button class="btn danger" data-act="wipe" style="width:100%">مسح بيانات المحل ده</button></section>' +
    '<div class="credit" style="margin-top:16px"><b>ابني نظامك</b> · الإصدار 2.0<br>متقن سوفت — إعداد م. هاني بكر<span class="nums">01008219417 · 01222903071</span></div>';
}


/* ================= النوافذ (Sheets) ================= */
function renderSheet() {
  if (S.sheet === 'item') return sheetItem();
  if (S.sheet === 'confirm') return sheetConfirm();
  if (S.sheet === 'custpick') return sheetCustPick();
  if (S.sheet === 'custform') return sheetCustForm();
  if (S.sheet === 'ret') return sheetReturn();
  if (S.sheet === 'remform') return sheetReminder();
  if (S.sheet === 'pay') return sheetPay();
  if (S.sheet === 'purchase') return sheetPurchase();
  if (S.sheet === 'userform') return sheetUser();
  if (S.sheet === 'supform') return sheetSupplier();
  if (S.sheet === 'supay') return sheetSupPay();
  if (S.sheet === 'share') return sheetShare();
  return '';
}
function sheetWrap(title, body, actions) {
  return '<div class="overlay" data-act="sheet-close"><div class="sheet">' +
    '<div class="sheethead"><h3>' + title + '</h3><button class="icon" data-act="sheet-close" aria-label="قفل">✕</button></div>' +
    body + actions + '</div></div>';
}

/* ---------- صنف ---------- */
function sheetItem() {
  const s = sys();
  const it = S.editing ? itemById(S.editing) : null;
  return sheetWrap(it ? 'تعديل صنف' : 'صنف جديد',
    '<div class="field"><label>اسم الصنف</label><input id="f-name" value="' + esc(it ? it.name : '') + '" placeholder="مثال: شاشة سامسونج"></div>' +
    '<div class="twocol"><div class="field"><label>سعر البيع</label><input id="f-price" inputmode="decimal" dir="ltr" value="' + (it ? it.price : '') + '" placeholder="0"></div>' +
    '<div class="field"><label>سعر التكلفة</label><input id="f-cost" inputmode="decimal" dir="ltr" value="' + (it ? (it.cost || '') : '') + '" placeholder="0"></div></div>' +
    '<div class="twocol"><div class="field"><label>الكمية</label><input id="f-stock" inputmode="numeric" dir="ltr" value="' + (it ? it.stock : '') + '" placeholder="0"></div>' +
    '<div class="field"><label>حد التنبيه</label><input id="f-min" inputmode="numeric" dir="ltr" value="' + (it ? it.min : 3) + '" placeholder="3"></div></div>',
    '<div class="actions"><button class="btn primary" data-act="save-item" data-id="' + (it ? it.id : '') + '">حفظ</button></div>' +
    (it ? '<div class="actions"><button class="btn danger" data-act="del-item" data-id="' + it.id + '">حذف الصنف</button></div>' : ''));
}

/* ---------- تأكيد ---------- */
function sheetConfirm() {
  const c = S.confirm || { title: 'تأكيد', text: '' };
  return sheetWrap(esc(c.title), '<p style="font-size:14.5px;color:#42546a;line-height:1.9">' + esc(c.text) + '</p>',
    '<div class="actions"><button class="btn danger" data-act="confirm-yes">' + esc(c.yes || 'احذف') + '</button>' +
    '<button class="btn ghost" data-act="confirm-no">إلغاء</button></div>');
}

/* ---------- اختيار عميل ---------- */
function sheetCustPick() {
  const s = sys();
  return sheetWrap('اختار العميل',
    (s.customers.length ? '<div class="list">' + s.customers.map((c) =>
      '<button class="row" data-act="choose-cust" data-id="' + c.id + '"><div class="grow" style="text-align:right"><b>' + esc(c.name) + '</b><small>' + esc(c.phone || 'بدون رقم') + ' · عليه ' + moneyTxt(custBalance(c.id)) + '</small></div></button>').join('') + '</div>'
      : '<div class="empty" style="padding:14px">مفيش عملاء لسه</div>'),
    '<div class="actions"><button class="btn primary" data-act="cust-new" data-pick="1">' + IC.plus + ' عميل جديد</button></div>');
}

/* ---------- عميل ---------- */
function sheetCustForm() {
  const c = S.custEdit ? custById(S.custEdit) : null;
  return sheetWrap(c ? 'تعديل عميل' : 'عميل جديد',
    '<div class="field"><label>اسم العميل</label><input id="c-name" value="' + esc(c ? c.name : '') + '" placeholder="مثال: محمد عبد الله"></div>' +
    '<div class="field"><label>رقم الموبايل</label><input id="c-phone" inputmode="tel" dir="ltr" value="' + esc(c ? c.phone : '') + '" placeholder="01xxxxxxxxx"></div>' +
    '<div class="field"><label>ملاحظة</label><input id="c-note" value="' + esc(c ? c.note : '') + '" placeholder="اختياري"></div>',
    '<div class="actions"><button class="btn primary" data-act="save-cust" data-id="' + (c ? c.id : '') + '">حفظ</button></div>');
}

/* ---------- مرتجع ---------- */
function sheetReturn() {
  const s = sys();
  const inv = s.invoices.filter((x) => x.id === S.retInv)[0];
  if (!inv) return '';
  const q = S.retQty || {};
  const total = inv.lines.reduce((a, l, i) => a + (num(q[i]) * l.price), 0);
  return sheetWrap('مرتجع من فاتورة <span class="n">' + fmt(inv.no) + '</span>',
    '<p class="tiny" style="text-align:right;margin-bottom:10px">حدد الكمية اللي رجعت. المخزن هيزيد تاني والحساب هيتعدّل.</p>' +
    inv.lines.map((l, i) => {
      const already = (inv.returns || []).reduce((a, r) => a + (r.lines.filter((x) => norm(x.name) === norm(l.name)).reduce((b, x) => b + x.qty, 0)), 0);
      const maxQ = l.qty - already;
      return '<div class="line"><div class="lnm">' + esc(l.name) + '<small>اتبيع ' + fmt(l.qty) + ' · اترجع ' + fmt(already) + ' · ' + money(l.price) + '</small></div>' +
        '<input class="priceinput" inputmode="numeric" dir="ltr" data-act="ret-qty" data-i="' + i + '" value="' + (num(q[i]) || '') + '" placeholder="0"' + (maxQ <= 0 ? ' disabled' : '') + '>' +
        '<span class="badge">' + fmt(maxQ) + '</span></div>';
    }).join('') +
    '<div class="trow big" style="margin-top:10px"><span>قيمة المرتجع</span><span>' + money(total) + '</span></div>',
    '<div class="actions"><button class="btn primary" data-act="save-ret">سجّل المرتجع</button>' +
    '<button class="btn ghost" data-act="close">إلغاء</button></div>');
}

/* ---------- تذكير ---------- */
function sheetReminder() {
  const c = S.remCust ? custById(S.remCust) : null;
  return sheetWrap('تذكير جديد',
    '<div class="field"><label>التذكير</label><input id="r-title" value="' + esc(S.remTitle || reminderTemplate()) + '"></div>' +
    '<div class="field"><label>العميل</label><input id="r-name" value="' + esc(c ? c.name : (S.remName || '')) + '" placeholder="اسم العميل"></div>' +
    '<div class="field"><label>الموبايل</label><input id="r-phone" inputmode="tel" dir="ltr" value="' + esc(c ? c.phone : (S.remPhone || '')) + '" placeholder="01xxxxxxxxx"></div>' +
    '<div class="field"><label>الميعاد</label><input type="date" id="r-date" value="' + (S.remDate || todayISO(7)) + '"></div>',
    '<div class="actions"><button class="btn primary" data-act="save-rem">حفظ التذكير</button></div>');
}

/* ---------- دفع قسط ---------- */
function sheetPay() {
  const s = sys();
  const i = s.installments.filter((x) => x.id === S.payInst)[0];
  if (!i) return '';
  const c = custById(i.customerId);
  const rem = instRemain(i);
  return sheetWrap('تحصيل قسط',
    '<div class="card" style="border:0;padding:0;box-shadow:none">' +
      '<b style="font-size:16px">' + esc(c ? c.name : 'عميل') + ' · فاتورة ' + fmt(i.invNo) + '</b>' +
      '<p style="font-size:13.5px;color:#5b6b80;margin-top:4px">المطلوب ' + moneyTxt(i.total) + ' · مدفوع ' + moneyTxt(i.paid) + ' · الباقي <b>' + moneyTxt(rem) + '</b></p>' +
    '</div>' +
    '<div class="field" style="margin-top:12px"><label>المبلغ المحصّل</label><input id="p-amt" inputmode="decimal" dir="ltr" value="' + rem + '"></div>',
    '<div class="actions"><button class="btn primary" data-act="save-pay" data-id="' + i.id + '">سجّل الدفع</button>' +
    '<button class="btn ghost" data-act="close">إلغاء</button></div>');
}

/* ---------- فاتورة مورد ---------- */
function sheetPurchase() {
  const s = sys();
  const sup = supplierById(S.purSup);
  const lines = S.purLines || [];
  const total = lines.reduce((a, l) => a + l.qty * l.cost, 0);
  return sheetWrap('فاتورة مورد' + (sup ? ' — ' + esc(sup.name) : ''),
    '<div class="field"><label>الصنف</label><select id="pu-item">' +
      s.items.filter((i) => !i.svc).map((i) => '<option value="' + i.id + '">' + esc(i.name) + ' (مخزن ' + fmt(i.stock) + ')</option>').join('') +
    '</select></div>' +
    '<div class="twocol"><div class="field"><label>الكمية</label><input id="pu-qty" inputmode="numeric" dir="ltr" value="1"></div>' +
    '<div class="field"><label>سعر التكلفة</label><input id="pu-cost" inputmode="decimal" dir="ltr" placeholder="0"></div></div>' +
    '<button class="btn" data-act="pur-add" style="width:100%">' + IC.plus + ' ضيف للفاتورة</button>' +
    (lines.length ? '<div style="margin-top:12px">' + lines.map((l, i) =>
      '<div class="line"><div class="lnm">' + esc(l.name) + '<small>' + fmt(l.qty) + ' × ' + moneyTxt(l.cost) + '</small></div>' +
      '<span class="end">' + money(l.qty * l.cost) + '</span>' +
      '<button class="del" data-act="pur-del" data-i="' + i + '" aria-label="حذف">✕</button></div>').join('') + '</div>' : '') +
    '<div class="trow big" style="margin-top:10px"><span>إجمالي الفاتورة</span><span>' + money(total) + '</span></div>' +
    '<div class="field" style="margin-top:10px"><label>مدفوع للمورد دلوقتي</label><input id="pu-paid" inputmode="decimal" dir="ltr" value="' + (S.purPaid == null ? total : S.purPaid) + '"></div>' +
    '<p class="tiny" style="text-align:right">الباقي هيتسجل عليك للمورد، والمخزن هيزيد بالكميات.</p>',
    '<div class="actions"><button class="btn primary" data-act="save-pur">حفظ الفاتورة</button>' +
    '<button class="btn ghost" data-act="close">إلغاء</button></div>');
}

/* ---------- مستخدم ---------- */
function sheetUser() {
  return sheetWrap('مستخدم جديد',
    '<div class="field"><label>الاسم</label><input id="u-name" placeholder="مثال: أحمد الكاشير"></div>' +
    (sys().users.length ? '' : '<div class="alert warn" style="margin-bottom:12px"><b>أول مستخدم</b>لازم يكون صاحب المحل — هو اللي بيضيف الكاشير بعد كده.</div>') +
    '<div class="field"><label>الصلاحية</label><div class="seg">' +
      '<button data-act="u-role" data-v="owner" class="' + ((S.newRole || 'cashier') === 'owner' ? 'on' : '') + '">صاحب المحل</button>' +
      '<button data-act="u-role" data-v="cashier" class="' + ((S.newRole || 'cashier') === 'cashier' ? 'on' : '') + '">كاشير</button>' +
    '</div></div>' +
    '<div class="field"><label>كود الدخول (٤ أرقام — اختياري)</label><input id="u-pin" inputmode="numeric" dir="ltr" maxlength="4" placeholder="1234"></div>',
    '<div class="actions"><button class="btn primary" data-act="save-user">حفظ المستخدم</button></div>');
}

/* ---------- مورد ---------- */
function sheetSupplier() {
  return sheetWrap('مورد جديد',
    '<div class="field"><label>اسم المورد</label><input id="s-name" placeholder="مثال: شركة النور"></div>' +
    '<div class="field"><label>الموبايل</label><input id="s-phone" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"></div>',
    '<div class="actions"><button class="btn primary" data-act="save-sup">حفظ</button></div>');
}

/* ---------- سداد مورد ---------- */
function sheetSupPay() {
  const s = sys();
  const p = s.purchases.filter((x) => x.id === S.payPur)[0];
  if (!p) return '';
  const rem = Math.max(0, p.total - p.paid);
  return sheetWrap('سداد للمورد',
    '<p style="font-size:14px;color:#42546a">فاتورة مورد رقم <b>' + fmt(p.no) + '</b> · إجمالي ' + moneyTxt(p.total) + ' · مدفوع ' + moneyTxt(p.paid) + ' · الباقي <b>' + moneyTxt(rem) + '</b></p>' +
    '<div class="field" style="margin-top:12px"><label>المبلغ</label><input id="sp-amt" inputmode="decimal" dir="ltr" value="' + rem + '"></div>',
    '<div class="actions"><button class="btn primary" data-act="save-supay" data-id="' + p.id + '">سجّل</button>' +
    '<button class="btn ghost" data-act="close">إلغاء</button></div>');
}


/* ================= صفحة البيع (تتولد مع النظام) ================= */
const PRICE_LIFE = 50000;
const PRICE_MONTH = 1200;
const PRICE_YEAR = 12000;
const PHONES = ['01008219417', '01222903071'];

function b64e(str) {
  try { return btoa(unescape(encodeURIComponent(str))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); } catch (e) { return ''; }
}
function b64d(str) {
  try {
    let x = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (x.length % 4) x += '=';
    return decodeURIComponent(escape(atob(x)));
  } catch (e) { return ''; }
}

function landingPayload(s) {
  const items = s.items.filter((i) => !i.svc).slice(0, 6).map((i) => [i.name, i.price, i.stock]);
  return {
    n: s.name, t: s.typeId, tn: s.typeName, pal: s.palette,
    it: items, c: s.settings.currency, d: (s.desc || '').slice(0, 80),
    inv: s.invoices.length, tp: s.items.length
  };
}
function landingHash(s) { return '#p=' + b64e(JSON.stringify(landingPayload(s))); }
function landingUrl(s) { return location.origin + location.pathname + landingHash(s); }

function initials(name) {
  const parts = String(name || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'ن';
  const w = parts[parts.length - 1].replace(/^ال/, '');
  return (w || parts[0]).slice(0, 2);
}

function miniSell(p) {
  const items = (p.it || []).slice(0, 4);
  return '<div class="phone"><div class="pbar"><span>' + esc(p.n) + '</span></div>' +
    '<div class="phead">البيع<span class="ppill">مبيعات النهاردة</span></div>' +
    '<div class="pgrid">' + items.map((i) =>
      '<div class="pitem"><b>' + esc(i[0]) + '</b><span>' + fmtPlain(i[1]) + ' ' + esc(p.c) + '</span><i>المتبقي ' + fmtPlain(i[2]) + '</i></div>').join('') + '</div>' +
    '<div class="ptotal"><span>الفاتورة</span><b>' + fmtPlain((items[0] ? items[0][1] : 100) * 2) + ' ' + esc(p.c) + '</b></div></div>';
}
function miniInv(p) {
  const a = (p.it && p.it[0]) || ['صنف', 100, 5];
  const b = (p.it && p.it[1]) || ['صنف تاني', 50, 3];
  const tot = a[1] + b[1];
  return '<div class="phone"><div class="pbar"><span>فاتورة</span></div>' +
    '<div class="pinv"><div class="pinvhead">' + esc(p.n) + '<small>فاتورة رقم 1</small></div>' +
    '<div class="prow"><span>' + esc(a[0]) + '</span><b>1</b><b>' + fmtPlain(a[1]) + '</b></div>' +
    '<div class="prow"><span>' + esc(b[0]) + '</span><b>1</b><b>' + fmtPlain(b[1]) + '</b></div>' +
    '<div class="pinvtot"><span>الإجمالي</span><b>' + fmtPlain(tot) + ' ' + esc(p.c) + '</b></div>' +
    '<div class="pbtn">طباعة · مشاركة</div></div></div>';
}
function miniStock(p) {
  const items = (p.it || []).slice(0, 4);
  return '<div class="phone"><div class="pbar"><span>المخزن</span></div>' +
    '<div class="phead">المخزن<span class="ppill">بيقل لوحده</span></div>' +
    items.map((i, k) =>
      '<div class="pstrow"><span>' + esc(i[0]) + '</span>' + (i[2] <= 0 ? '<i class="pbadge red">خلص</i>' : (k === 1 ? '<i class="pbadge warn">' + fmtPlain(i[2]) + ' باقي</i>' : '<i class="pbadge ok">' + fmtPlain(i[2]) + '</i>')) + '</div>').join('') +
    '</div>';
}
function miniReport(p) {
  return '<div class="phone"><div class="pbar"><span>التقرير</span></div>' +
    '<div class="phead">التقرير<span class="ppill">صافي المبيعات</span></div>' +
    '<div class="pstats"><div class="pstat big"><small>النهاردة</small><b>' + fmtPlain(1250) + '</b></div><div class="pstat"><small>الشهر</small><b>' + fmtPlain(18400) + '</b></div></div>' +
    '<div class="pbars"><i style="height:30%"></i><i style="height:55%"></i><i style="height:40%"></i><i style="height:80%"></i><i style="height:60%"></i><i style="height:95%"></i></div>' +
    '<div class="ptop">أعلى صنف: ' + esc((p.it && p.it[0] ? p.it[0][0] : 'صنف')) + '</div></div>';
}
function fmtPlain(n) { return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }); }

function renderLanding() {
  const p = S.landing || { n: 'نظامي', tn: 'محل', pal: { p: '#0f766e', a1: '#1d4ed8', a2: '#7c3aed' }, it: [], c: 'ج.م' };
  const url = location.origin + location.pathname + '#p=' + b64e(JSON.stringify(p));
  const waText = 'أهلًا، نظام «' + p.n + '» جاهز للتجربة.\nشوف صفحته: ' + url + '\nمتقن سوفت — إعداد م. هاني بكر · ' + PHONES[0];
  return '<div class="lp" style="position:relative;--p:' + p.pal.p + ';--a1:' + p.pal.a1 + ';--a2:' + p.pal.a2 + '">' +
    (sys() ? '<button class="lpback" data-act="lp-back">رجوع للنظام</button>' : '') +
    '<header class="lphero">' +
      '<div class="lplogo">' + esc(initials(p.n)) + '</div>' +
      '<div class="lpfirm">متقن سوفت · ابني نظامك</div>' +
      '<h1>' + esc(p.n) + '</h1>' +
      '<p class="lpsub">' + esc(p.tn) + ' — نظام كامل جاهز: بيع، مخزن، فواتير، عملاء، أقساط وتقارير.</p>' +
      '<div class="lpbadges"><span>يشتغل على الموبايل</span><span>من غير حساب</span><span>بياناتك على جهازك</span></div>' +
      '<button class="lpcta" data-act="lp-try">جرّب دلوقتي</button>' +
    '</header>' +
    '<section class="lpscreens"><h2>شوف النظام شغال</h2>' +
      '<div class="lpscroll">' + miniSell(p) + miniInv(p) + miniStock(p) + miniReport(p) + '</div>' +
      '<p class="lptiny">الشاشات دي متولدة من نظام «' + esc(p.n) + '» نفسه — نفس الأصناف والأسعار واللون.</p>' +
    '</section>' +
    '<section class="lpfeat"><h2>إيه اللي جوه النظام</h2>' +
      [['بيع سريع', 'دوس على الصنف، الفاتورة تتجهز وتتحفظ.'], ['مخزن بيقل لوحده', 'وتنبيه للأصناف اللي خلصت أو قربت تخلص.'],
       ['فواتير', 'طباعة أو مشاركة على واتساب.'], ['عملاء وأقساط', 'حساب كل عميل والمتأخرات.'], ['موردين ومشتريات', 'فاتورة المورد تزوّد المخزن.'],
       ['مرتجعات وتقارير', 'تقارير يوم وشهر وأعلى صنف، وتصدير إكسل.'], ['مستخدمين وصلاحيات', 'الكاشير بيبيع بس، وإنت بتشوف كل حاجة.']].map((f) =>
        '<div class="lpfeatrow"><b>' + f[0] + '</b><span>' + f[1] + '</span></div>').join('') +
    '</section>' +
    '<section class="lpprice"><h2>السعر</h2>' +
      '<div class="lpcards">' +
        '<div class="lpcard"><div class="lppname">شهري</div><div class="lpamount">' + fmtPlain(PRICE_MONTH) + ' <small>' + esc(p.c) + ' / شهر</small></div><div class="lpnote">بدون التزام · تقدر توقف في أي وقت</div></div>' +
        '<div class="lpcard"><div class="lppname">سنوي</div><div class="lpamount">' + fmtPlain(PRICE_YEAR) + ' <small>' + esc(p.c) + ' / سنة</small></div><div class="lpnote">أوفر من الشهري · دفعة واحدة في السنة</div></div>' +
        '<div class="lpcard best"><span class="lptag">الأكثر طلبًا</span><div class="lppname">مدى الحياة</div><div class="lpamount">' + fmtPlain(PRICE_LIFE) + ' <small>' + esc(p.c) + '</small></div><div class="lpnote">دفعة واحدة · مفيش تجديد خلاص</div></div>' +
      '</div>' +
      '<button class="lpcta" data-act="lp-try">جرّب دلوقتي</button>' +
    '</section>' +
    '<section class="lpcontact"><h2>للطلب والاستفسار</h2>' +
      PHONES.map((ph, i) => '<a class="lpwa" href="https://wa.me/2' + ph + '?text=' + encodeURIComponent('عايز نظام «' + p.n + '»') + '" target="_blank" rel="noopener"><span class="lpic">واتساب</span>' + ph + '</a>').join('') +
      '<div class="lpactions">' +
        '<button class="lpbtn" data-act="lp-copy-msg">انسخ رسالة الواتساب</button>' +
        '<button class="lpbtn" data-act="lp-copy-link">انسخ لينك الصفحة</button>' +
      '</div>' +
      '<textarea class="lpmsg" id="lp-msg" readonly rows="4">' + esc(waText) + '</textarea>' +
    '</section>' +
    '<footer class="lpfoot"><b>متقن سوفت</b> — إعداد م. هاني بكر<span class="nums">' + PHONES.join(' · ') + '</span></footer>' +
  '</div>';
}

/* ================= أحداث الصفحة ================= */
ACTS['lp-open'] = function () {
  const s = sys();
  S.landing = landingPayload(s);
  try { history.replaceState(null, '', location.pathname + location.search + landingHash(s)); } catch (e) { }
  render();
};
ACTS['lp-back'] = function () {
  S.landing = null;
  if (location.hash) { try { history.replaceState(null, '', location.pathname); } catch (e) { } }
  render();
};
ACTS['lp-try'] = function () {
  const p = S.landing || {};
  const desc = p.d || (p.tn || 'محل');
  const existing = Object.keys(S.db.systems).map((k) => S.db.systems[k]).filter((s) => s.typeId === p.t);
  if (existing.length) {
    S.landing = null;
    if (location.hash) { try { history.replaceState(null, '', location.pathname); } catch (e) { } }
    ACTS.open(null, existing[0].id);
    return;
  }
  const s = createSystem(desc);
  S.landing = null;
  if (location.hash) { try { history.replaceState(null, '', location.pathname); } catch (e) { } }
  S.view = 'app'; S.tab = 'sell'; S.sub = null; S.login = false;
  render();
  toast('عملتلك نسخة تجريبية من «' + s.name + '»');
};
ACTS['lp-copy-msg'] = function () {
  const ta = $('#lp-msg');
  copyText(ta ? ta.value : '');
};
ACTS['lp-copy-link'] = function () { copyText(location.href); };

function copyText(t) {
  let ok = false;
  try {
    const ta = document.createElement('textarea');
    ta.value = t;
    ta.style.position = 'fixed'; ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    ok = document.execCommand('copy');
    document.body.removeChild(ta);
  } catch (e) { ok = false; }
  if (ok) { toast('اتنسخ ✓'); return; }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t).then(function () { toast('اتنسخ ✓'); }, function () { toast('انسخ النص من الخانة تحت'); });
    return;
  }
  toast('انسخ النص من الخانة تحت');
}


/* ================= دليل التشغيل (عربي / إنجليزي) ================= */
const GUIDE = {
  ar: {
    title: 'طريقة التشغيل',
    sub: 'دليل مختصر خطوة بخطوة — يشتغل من غير نت',
    langLabel: 'اللغة',
    note: 'كل اللي محتاجه إنك تكتب أو تقول وصف شغلك، والباقي النظام بيعمله.',
    sections: [
      { t: '١. إزاي تطلع نظامك', s: [
        'افتح لينك البرنامج في أي متصفح (كروم أفضل).',
        'دوس على الزرار الذهبي «اتكلم وقول وصف شغلك» واتكلم بالمصري.',
        'أو اكتب الوصف في الخانة، مثلًا: «عندي محل موبايلات ببيع وبركب شاشات».',
        'دوس «اعمل النظام» واستنى ثانية واحدة.',
        'هتلاقي نظام جاهز باسم محلك وأصنافه وأسعاره — تقدر تعدّل أي حاجة بعد كده.'
      ] },
      { t: '٢. الأصناف والأسعار', s: [
        'من الشريط اللي تحت افتح «المخزن».',
        'دوس على أي صنف لتعديل الاسم أو سعر البيع أو سعر التكلفة أو الكمية.',
        'زرار «صنف جديد» لإضافة صنف مش موجود.',
        'اكتب «حد التنبيه» — لما الكمية توصل له بيظهرلك تنبيه إنه قرب يخلص.'
      ] },
      { t: '٣. البيع وإصدار فاتورة', s: [
        'من شاشة «بيع» دوس على الصنف — بيتحط في الفاتورة على طول.',
        'زوّد أو قلّل الكمية بزرار + و −.',
        'لو حبيت تغيّر سعر القطعة في الفاتورة نفسها، اكتبه في الخانة.',
        'لو في خصم اكتبه في خانة «خصم».',
        'اختار طريقة الدفع: كاش، محفظة إلكترونية، أو آجل.',
        'دوس «حفظ الفاتورة» — المخزن بيقل لوحده والفاتورة بتتحفظ.',
        'من نفس الشاشة تطبع الفاتورة أو تبعتها واتساب.'
      ] },
      { t: '٤. المخزن والتنبيهات', s: [
        'شاشة «المخزن» بتوريك كل صنف وكميته وقيمته.',
        '«قرب يخلص» بالذهبي، و«خلص من المخزن» بالأحمر.',
        'لما تشتري بضاعة: «المزيد» ← «الموردين والمشتريات» ← «فاتورة مورد جديدة».',
        'سجّل الكمية وسعر التكلفة — المخزن بيزيد لوحده، والباقي للمورد بيتسجل عليك.'
      ] },
      { t: '٥. العملاء والأقساط', s: [
        'لو العميل دفع جزء والباقي عليه: في البيع اختار «آجل / تقسيط».',
        'اختار العميل من القائمة أو ضيف عميل جديد بالاسم والموبايل.',
        'اكتب «دفع كام دلوقتي» وحدد ميعاد القسط.',
        '«المزيد» ← «الأقساط والمتأخرات» بيوريك الباقي على كل عميل ومين متأخر.',
        'زرار المحفظة جنب القسط بيسجّل دفعة جديدة.'
      ] },
      { t: '٦. المرتجعات', s: [
        'افتح «الفواتير» واختار الفاتورة اللي فيها مرتجع.',
        'دوس «مرتجع» وحدد الكمية اللي رجعت.',
        'المخزن بيرجع يزيد، والصافي في التقارير بيتعدل لوحده.'
      ] },
      { t: '٧. التقارير', s: [
        'شاشة «التقرير» فيها مبيعات النهاردة ومبيعات الشهر.',
        'أعلى الأصناف مبيعًا وآخر ٧ أيام.',
        '«المزيد» ← «الإعدادات» ← تصدير إكسل لأي قائمة (مبيعات، مخزن، عملاء، أقساط).'
      ] },
      { t: '٨. التذكيرات', s: [
        '«المزيد» ← «التذكيرات» ← «تذكير جديد».',
        'اكتب التذكير (صيانة، استلام، متابعة عميل) والتاريخ واسم العميل.',
        'لما تخلصه دوس «تم».'
      ] },
      { t: '٩. تعمل نظام تاني', s: [
        '«المزيد» ← «الإعدادات» ← «اعمل نظام جديد».',
        'اكتب وصف النشاط التاني (ورشة، صيدلية، محل ملابس…).',
        'كل نظام بياناته لوحده، وتلاقي كل أنظمتك في «أنظمتي» في أول الصفحة.'
      ] },
      { t: '١٠. تمسح نظام', s: [
        'من أول الصفحة، جنب اسم النظام، دوس زرار السلة.',
        'أكد الحذف من الشاشة اللي بتظهر.',
        'البيانات بتتمسح نهائي — خد نسخة احتياطية الأول لو محتاجها.'
      ] },
      { t: '١١. النسخة الاحتياطية والاسترجاع', s: [
        '«المزيد» ← «الإعدادات» ← «تنزيل نسخة» — بيتحفظ ملف على تليفونك.',
        'لو غيّرت الموبايل أو المتصفح: افتح نفس اللينك ← «استرجاع نسخة» ← اختار الملف.',
        'خد نسخة كل فترة، لأن البيانات محفوظة على جهازك إنت.'
      ] },
      { t: '١٢. المستخدمين (لو عندك كاشير)', s: [
        '«المزيد» ← «المستخدمين» ← «مستخدم جديد».',
        'اختار «كاشير» وحط كود دخول من ٤ أرقام.',
        'الكاشير بيفتح شاشة البيع بس، وإنت بتشوف كل حاجة.'
      ] }
    ],
    footer: 'متقن سوفت — إعداد م. هاني بكر'
  },
  en: {
    title: 'How to use it',
    sub: 'A short step-by-step guide — works offline',
    langLabel: 'Language',
    note: 'All you need is to describe your business in words. The app builds the rest.',
    sections: [
      { t: '1. Build your system', s: [
        'Open the app link in any browser (Chrome works best).',
        'Tap the gold button “Speak and describe your business” and talk.',
        'Or type it in the box, for example: “I have a mobile phone shop, I sell and fit screens.”',
        'Tap “Build the system” and wait one second.',
        'You get a ready system with your shop name, items and prices — you can edit anything later.'
      ] },
      { t: '2. Items and prices', s: [
        'Open “Stock” from the bottom bar.',
        'Tap any item to edit its name, selling price, cost or quantity.',
        'Use “New item” to add something that is missing.',
        'Set the “alert level” — when the quantity reaches it, the app warns you.'
      ] },
      { t: '3. Selling and invoices', s: [
        'On “Sell”, tap an item and it goes straight into the invoice.',
        'Increase or decrease the quantity with + and −.',
        'You can change the unit price inside the invoice itself.',
        'Add a discount in the “discount” box if needed.',
        'Choose how the customer pays: cash, wallet or credit.',
        'Tap “Save invoice” — stock goes down automatically and the invoice is saved.',
        'From the same screen you can print the invoice or share it on WhatsApp.'
      ] },
      { t: '4. Stock and alerts', s: [
        '“Stock” shows every item with its quantity and value.',
        '“Running low” is gold, “out of stock” is red.',
        'When you buy goods: “More” → “Suppliers and purchases” → “New supplier invoice”.',
        'Enter the quantity and cost — stock goes up and what you owe the supplier is recorded.'
      ] },
      { t: '5. Customers and installments', s: [
        'If the customer pays part now: on the sell screen choose “Credit / installments”.',
        'Pick a customer or add a new one with name and phone.',
        'Enter how much they paid now and set the due date.',
        '“More” → “Installments and overdue” shows what is left and who is late.',
        'The wallet button next to an installment records a payment.'
      ] },
      { t: '6. Returns', s: [
        'Open “Invoices” and choose the invoice.',
        'Tap “Return” and set the quantity that came back.',
        'Stock goes back up and the totals adjust automatically.'
      ] },
      { t: '7. Reports', s: [
        '“Report” shows today’s and this month’s sales.',
        'Top selling items and the last 7 days.',
        '“More” → “Settings” → export any list to Excel (sales, stock, customers, installments).'
      ] },
      { t: '8. Reminders', s: [
        '“More” → “Reminders” → “New reminder”.',
        'Write the reminder (maintenance, pickup, follow-up), the date and the customer.',
        'Tap “Done” when it is finished.'
      ] },
      { t: '9. Create another system', s: [
        '“More” → “Settings” → “Create a new system”.',
        'Describe the other business (workshop, pharmacy, clothes shop…).',
        'Each system keeps its own data; all of them are listed under “My systems” on the start page.'
      ] },
      { t: '10. Delete a system', s: [
        'On the start page, tap the bin button next to the system name.',
        'Confirm the deletion.',
        'Data is deleted permanently — take a backup first if you need it.'
      ] },
      { t: '11. Backup and restore', s: [
        '“More” → “Settings” → “Download a backup” — a file is saved on your phone.',
        'New phone or browser: open the same link → “Restore a backup” → pick the file.',
        'Take a backup now and then: your data lives on your own device.'
      ] },
      { t: '12. Users (if you have a cashier)', s: [
        '“More” → “Users” → “New user”.',
        'Choose “Cashier” and set a 4-digit code.',
        'The cashier sees the selling screen only; you see everything.'
      ] }
    ],
    footer: 'Motqan Soft — built by Eng. Hany Bakr'
  }
};

function guideLang() { return (S.db && S.db.guideLang === 'en') ? 'en' : 'ar'; }

function screenGuide() {
  const L = guideLang();
  const g = GUIDE[L];
  const rtl = L === 'ar';
  return '<div class="screenhead"><h2>' + esc(g.title) + '</h2><p>' + esc(g.sub) + '</p></div>' +
    '<div class="seg" style="margin-bottom:16px">' +
      '<button data-act="guide-lang" data-v="ar" class="' + (L === 'ar' ? 'on' : '') + '">العربية</button>' +
      '<button data-act="guide-lang" data-v="en" class="' + (L === 'en' ? 'on' : '') + '">English</button>' +
    '</div>' +
    '<p style="font-size:13.5px;color:var(--ink-2);line-height:1.9;margin-bottom:16px">' + esc(g.note) + '</p>' +
    g.sections.map((sec) =>
      '<section class="card" style="margin-bottom:14px"' + (rtl ? '' : ' dir="ltr"') + '>' +
        '<h2 style="font-size:16px">' + esc(sec.t) + '</h2>' +
        '<ol class="guidelist">' + sec.s.map((st) => '<li>' + esc(st) + '</li>').join('') + '</ol>' +
      '</section>').join('') +
    '<div class="credit"><b>' + esc(g.footer) + '</b><span class="nums">01008219417 · 01222903071</span></div>';
}

ACTS['guide-lang'] = function (el) {
  S.db.guideLang = el.getAttribute('data-v');
  saveDB();
  render();
};


/* ================= لينك البرنامج: يفتح النظام نفسه على أي جهاز ================= */
function sysPayload(s) {
  return {
    v: 1,
    id: s.id,
    n: s.name,
    t: s.typeId,
    tn: s.typeName,
    pal: s.palette,
    it: (s.items || []).map((i) => [i.name, i.price, i.stock || 0, i.min || 0, i.svc ? 1 : 0]),
    cur: (s.settings && s.settings.currency) || 'ج.م',
    d: (s.desc || '').slice(0, 120)
  };
}
function sysHash(s) { return '#s=' + b64e(JSON.stringify(sysPayload(s))); }
function sysUrl(s) { return location.origin + location.pathname + sysHash(s); }

function systemFromPayload(p) {
  const items = (p.it || []).map((a) => ({
    id: uid('it_'), name: String(a[0] || 'صنف'), price: num(a[1]), stock: Math.max(0, Math.round(num(a[2]))),
    min: Math.max(0, Math.round(num(a[3]))), svc: !!a[4], cost: Math.round(num(a[1]) * 0.7)
  }));
  return ensureSystem({
    id: p.id || uid('sys_'), name: p.n || 'محل', typeId: p.t || 'generic', typeName: p.tn || 'محل',
    palette: p.pal || { p: '#0f766e', a1: '#1d4ed8', a2: '#b45309' },
    createdAt: Date.now(), desc: p.d || '', items: items,
    invoices: [], invNo: 1, purNo: 1,
    settings: { digits: 'latin', currency: p.cur || 'ج.م' }, welcome: true
  });
}

function openShared(p) {
  if (!p || !p.n) return false;
  if (S.db.systems[p.id]) {
    S.db.current = p.id;
  } else {
    const s = systemFromPayload(p);
    S.db.systems[s.id] = s;
    S.db.current = s.id;
  }
  saveDB();
  S.view = 'app'; S.tab = 'sell'; S.sub = null; S.landing = null; S.login = false;
  S.cart = []; S.invoice = null; S.sheet = null; S.locked = false;
  return true;
}

function sheetShare() {
  const s = sys();
  const url = sysUrl(s);
  return sheetWrap('لينك البرنامج',
    '<p style="font-size:13.5px;color:var(--ink-2);line-height:1.9;margin-bottom:10px">ابعت اللينك ده للمحل — يفتح النظام جاهز باسمه وأصنافه وأسعاره على أي موبايل، من غير أي خطوة زيادة.</p>' +
    '<textarea class="lpmsg" id="share-url" readonly rows="3" dir="ltr">' + esc(url) + '</textarea>' +
    '<p class="tiny" style="text-align:right;margin-top:8px">اللينك فيه بيانات المحل نفسه (اسمه وأصنافه وأسعاره).</p>',
    '<div class="actions"><button class="btn primary" data-act="share-copy">انسخ اللينك</button>' +
    '<button class="btn ghost" data-act="share-send">واتساب</button></div>');
}

ACTS['share-system'] = function () { S.sheet = 'share'; S.invoice = null; render(); };
ACTS['share-copy'] = function () {
  const t = $('#share-url');
  copyText(t ? t.value : sysUrl(sys()));
};
ACTS['share-send'] = function () {
  const s = sys();
  const text = 'نظام «' + s.name + '» جاهز — افتح اللينك وهتلاقي البرنامج شغال:\n' + sysUrl(s);
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
};


/* ================= الرسم ================= */
function render() {
  const el = $('#app');
  if (!el) return;
  if (S.locked) { el.innerHTML = renderLock(); return; }
  if (S.landing) { el.innerHTML = renderLanding(); return; }
  if (S.view === 'app' && sys()) el.innerHTML = renderApp();
  else {
    el.innerHTML = renderHome();
    const sh = renderSheet();
    if (sh) el.insertAdjacentHTML('beforeend', sh);
  }
  if (S.gen) el.insertAdjacentHTML('beforeend', renderGen());
  applyPalette();
  setupMic();
  if (S.focusSearch) {
    const inp = $('#search');
    if (inp) { inp.focus(); const v = inp.value; inp.value = ''; inp.value = v; }
    S.focusSearch = false;
  }
  if (S.focusName) { const inp = $('#set-name'); if (inp) { inp.focus(); } S.focusName = false; }
}

/* ================= التوليد ================= */
const GEN_STEPS = ['بقرأ وصف شغلك', 'بحدد نوع النشاط', 'بجهز الأصناف والأسعار', 'بظبط نظام الألوان', 'بجهز البيع والمخزن والعملاء'];

function startGen(desc) {
  if (!String(desc || '').trim()) { toast('اكتب وصف شغلك الأول'); return; }
  S.gen = { steps: GEN_STEPS.map((t) => ({ t: t, done: false })) };
  render();
  let i = 0;
  const tick = () => {
    if (i > 0) S.gen.steps[i - 1].done = true;
    if (i < GEN_STEPS.length) { render(); i++; setTimeout(tick, 240); return; }
    S.gen.steps[GEN_STEPS.length - 1].done = true;
    render();
    setTimeout(() => {
      const s = createSystem(desc);
      S.gen = null; S.view = 'app'; S.tab = 'sell'; S.sub = null;
      S.cart = []; S.disc = 0; S.method = 'cash'; S.invoice = null; S.sheet = null;
      S.user = null; S.login = s.users.length > 0;
      render();
      toast('اتعمل نظام «' + s.name + '»');
    }, 300);
  };
  setTimeout(tick, 240);
}

/* ================= فاتورة ================= */
function saveInvoice() {
  const s = sys();
  if (!S.cart.length) { toast('الفاتورة فاضية'); return; }
  const c = cartCalc();
  if (c.total <= 0) { toast('الإجمالي صفر — راجع السعر'); return; }
  const credit = (S.method || 'cash') === 'credit';
  if (credit && !S.cust) { S.sheet = 'custpick'; render(); toast('اختار العميل للفاتورة الآجلة'); return; }
  const cust = credit ? custById(S.cust) : null;
  const inv = {
    id: uid('inv_'), no: s.invNo, ts: Date.now(),
    lines: S.cart.map((l) => ({ name: l.name, price: l.price, qty: l.qty, itemId: l.itemId })),
    sub: c.sub, disc: c.disc, total: c.total, method: S.method || 'cash',
    custId: cust ? cust.id : '', cust: cust ? cust.name : '', custPhone: cust ? cust.phone : '',
    by: S.user ? S.user.name : 'صاحب المحل', paid: c.total, returns: []
  };
  inv.lines.forEach((l) => {
    const it = itemById(l.itemId);
    if (it && !it.svc) it.stock = Math.max(0, it.stock - l.qty);
  });
  if (credit) {
    const paidNow = clamp(num(S.paidNow), 0, c.total);
    inv.paid = paidNow;
    s.installments.push({
      id: uid('inst_'), invoiceId: inv.id, invNo: inv.no, customerId: cust.id,
      total: c.total, paid: paidNow, dueDate: S.due || todayISO(30),
      payments: paidNow > 0 ? [{ ts: Date.now(), amount: paidNow }] : []
    });
  }
  s.invoices.push(inv);
  s.invNo = s.invNo + 1;
  s.welcome = false;
  saveDB();
  S.cart = []; S.disc = 0; S.method = 'cash'; S.paidNow = 0; S.cust = null; S.due = null;
  S.invoice = inv.id;
  render();
  toast('تم حفظ فاتورة رقم ' + fmt(inv.no));
}

function invoiceText(inv) {
  const s = sys();
  const n = invNet(inv);
  let t = 'فاتورة رقم ' + fmt(inv.no) + ' — ' + s.name + '\n' + fmtDate(inv.ts) + '\n';
  if (inv.cust) t += 'العميل: ' + inv.cust + '\n';
  inv.lines.forEach((l) => { t += '• ' + l.name + ' × ' + fmt(l.qty) + ' = ' + moneyTxt(l.price * l.qty) + '\n'; });
  if (inv.disc > 0) t += 'خصم: ' + moneyTxt(inv.disc) + '\n';
  if (n.ret > 0) t += 'مرتجع: ' + moneyTxt(n.ret) + '\n';
  t += 'الإجمالي: ' + moneyTxt(n.net) + '\nطريقة الدفع: ' + methodLabel(inv.method);
  if (inv.method === 'credit') t += '\nمدفوع: ' + moneyTxt(inv.paid || 0) + ' · الباقي: ' + moneyTxt(Math.max(0, n.net - (inv.paid || 0)));
  t += '\n\nمتقن سوفت — إعداد م. هاني بكر · 01008219417';
  return t;
}

function printInvoice(inv) {
  const area = $('#print-area');
  if (!area) return;
  area.innerHTML = invoiceDoc(inv);
  try { window.print(); } catch (e) { toast('الطباعة مش متاحة هنا'); }
}

function shareInvoice(inv) {
  const text = invoiceText(inv);
  if (navigator.share) {
    navigator.share({ title: 'فاتورة ' + fmt(inv.no), text: text }).catch(function () { });
    return;
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
}

/* ================= تصدير / نسخ ================= */
function download(name, text, mime) {
  try {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    return true;
  } catch (e) { return false; }
}
function toCSV(rows) {
  return 'sep=,\r\n' + rows.map((r) => r.map((cell) => {
    const t = String(cell == null ? '' : cell);
    return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }).join(',')).join('\r\n');
}
function exportCSV(kind) {
  const s = sys();
  const rows = [];
  if (kind === 'sales') {
    rows.push(['رقم الفاتورة', 'التاريخ', 'العميل', 'البايع', 'طريقة الدفع', 'الإجمالي', 'خصم', 'مرتجع', 'الصافي', 'مدفوع']);
    s.invoices.forEach((i) => { const n = invNet(i); rows.push([i.no, fmtDate(i.ts), i.cust || '', i.by || '', methodLabel(i.method), i.total, i.disc, n.ret, n.net, i.paid || 0]); });
  } else if (kind === 'stock') {
    rows.push(['الصنف', 'سعر البيع', 'سعر التكلفة', 'الكمية', 'حد التنبيه', 'قيمة المخزن']);
    s.items.forEach((i) => rows.push([i.name, i.price, i.cost || 0, i.svc ? 'خدمة' : i.stock, i.min, i.svc ? 0 : i.stock * (i.cost || 0)]));
  } else if (kind === 'customers') {
    rows.push(['العميل', 'الموبايل', 'عدد الفواتير', 'إجمالي المشتريات', 'المستحق']);
    s.customers.forEach((c) => {
      const invs = s.invoices.filter((i) => i.custId === c.id);
      rows.push([c.name, c.phone || '', invs.length, invs.reduce((a, i) => a + invTotalOf(i), 0), custBalance(c.id)]);
    });
  } else if (kind === 'installments') {
    rows.push(['العميل', 'فاتورة', 'الإجمالي', 'مدفوع', 'الباقي', 'الاستحقاق', 'الحالة']);
    s.installments.forEach((i) => {
      const c = custById(i.customerId);
      rows.push([c ? c.name : '', i.invNo, i.total, i.paid, instRemain(i), isoLabel(i.dueDate), instRemain(i) <= 0 ? 'مسدد' : (isOverdue(i) ? 'متأخر' : 'جاي')]);
    });
  } else if (kind === 'purchases') {
    rows.push(['فاتورة المورد', 'المورد', 'التاريخ', 'الإجمالي', 'مدفوع', 'الباقي']);
    s.purchases.forEach((p) => { const sp = supplierById(p.supplierId); rows.push([p.no, sp ? sp.name : '', fmtDate(p.ts), p.total, p.paid, Math.max(0, p.total - p.paid)]); });
  } else if (kind === 'reminders') {
    rows.push(['التذكير', 'العميل', 'الموبايل', 'الميعاد', 'الحالة']);
    s.reminders.forEach((r) => rows.push([r.title, r.custName || '', r.phone || '', isoLabel(r.dueDate), r.done ? 'تم' : 'مفتوح']));
  }
  const ok = download('abni-nezamak-' + kind + '-' + todayISO(0) + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
  toast(ok ? 'اتنزل ملف إكسل — ' + kind : 'التنزيل مش متاح هنا');
}

function backup() {
  const ok = download('abni-nezamak-backup-' + todayISO(0) + '.json', JSON.stringify(S.db, null, 1), 'application/json');
  toast(ok ? 'اتنزلت النسخة الاحتياطية' : 'التنزيل مش متاح هنا');
}

function restoreFile(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onload = function () {
    try {
      const p = JSON.parse(String(rd.result));
      if (!p || !p.systems) throw new Error('bad');
      Object.keys(p.systems).forEach((k) => { S.db.systems[k] = ensureSystem(p.systems[k]); });
      if (p.current && S.db.systems[p.current]) S.db.current = p.current;
      saveDB();
      S.view = 'app'; S.tab = 'sell'; S.sub = null; S.invoice = null; S.sheet = null; S.cart = [];
      render();
      toast('تم استرجاع النسخة');
    } catch (e) { toast('الملف مش نسخة صحيحة'); }
  };
  rd.readAsText(file);
}

/* ================= المايك ================= */
let rec = null, recOn = false;
function micSupported() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const secure = (window.isSecureContext === true) || location.hostname === 'localhost' || location.protocol === 'file:';
  return { SR: SR, secure: secure, ok: !!SR && secure };
}
function setupMic() {
  const btn = $('#micBtn');
  const hint = $('#micHint');
  if (!btn) return;
  const m = micSupported();
  if (m.ok) {
    btn.classList.remove('off');
    btn.innerHTML = IC.mic + '<span>اتكلم وقول وصف شغلك</span>';
    if (hint && !hint.getAttribute('data-lock')) hint.textContent = 'دوس على الزرار واتكلم بالمصري — الكلام يتحول نص والنظام يتعمل لوحده.';
    return;
  }
  btn.classList.add('off');
  btn.setAttribute('aria-disabled', 'true');
  btn.innerHTML = IC.mic + '<span>الصوت مش متاح هنا</span>';
  if (hint) {
    hint.setAttribute('data-lock', '1');
    hint.textContent = !m.SR
      ? 'المتصفح ده مش بيدعم تحويل الكلام لنص. اكتب وصفك تحت وشغّله عادي — كل حاجة تانية شغالة.'
      : 'المايك محتاج الصفحة مفتوحة على https. اكتب وصفك تحت وشغّله عادي.';
  }
}

function startMic() {
  const m = micSupported();
  const hint = $('#micHint');
  const btn = $('#micBtn');
  if (!m.ok) { toast('الصوت مش متاح — اكتب الوصف'); return; }
  if (recOn) { try { rec.stop(); } catch (e) { } return; }
  try {
    rec = new m.SR();
    rec.lang = 'ar-EG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    rec.onstart = function () {
      recOn = true;
      if (btn) btn.classList.add('rec');
      if (hint) { hint.removeAttribute('data-lock'); hint.textContent = 'بتسمعك… اتكلم عادي'; }
    };
    rec.onend = function () { recOn = false; if (btn) btn.classList.remove('rec'); };
    rec.onerror = function (ev) {
      recOn = false;
      if (btn) btn.classList.remove('rec');
      if (hint) hint.textContent = (ev && ev.error === 'not-allowed')
        ? 'لازم تسمح للمتصفح بالمايك. اكتب وصفك تحت وشغّله عادي.'
        : 'ماسمعتش كلام واضح — دوس تاني أو اكتب وصفك تحت.';
    };
    rec.onresult = function (ev) {
      let txt = '';
      for (let i = 0; i < ev.results.length; i++) txt += ev.results[i][0].transcript + ' ';
      txt = txt.trim();
      const ta = $('#desc');
      if (ta) ta.value = txt;
      if (hint) hint.textContent = 'سمعتك: «' + txt + '» — بجهز النظام…';
      if (txt) setTimeout(function () { startGen(txt); }, 550);
    };
    rec.start();
  } catch (e) {
    if (hint) hint.textContent = 'المايك مش متاح دلوقتي — اكتب وصفك تحت وشغّله عادي.';
  }
}

/* ================= الأحداث ================= */

function onClick(e) {
  const el = e.target.closest ? e.target.closest('[data-act]') : null;
  if (!el) return;
  const act = el.getAttribute('data-act');
  const id = el.getAttribute('data-id');
  if (el.classList.contains('overlay') && e.target.closest('.sheet')) return;
  const fn = ACTS[act];
  if (fn) { fn(el, id, e); return; }
}

function onInput(e) {
  const el = e.target;
  if (!el || !el.getAttribute) return;
  if (el.id === 'search') { S.q = el.value; S.focusSearch = true; render(); return; }
  if (el.id === 'restore-file') { if (el.files && el.files[0]) restoreFile(el.files[0]); return; }
  const act = el.getAttribute('data-act');
  if (act === 'lprice') { const i = +el.getAttribute('data-i'); if (S.cart[i]) S.cart[i].price = Math.max(0, num(el.value)); return; }
  if (act === 'disc') { S.disc = Math.max(0, num(el.value)); return; }
  if (act === 'ret-qty') { const i = +el.getAttribute('data-i'); S.retQty = S.retQty || {}; S.retQty[i] = Math.max(0, Math.round(num(el.value))); return; }
}

function onChange(e) {
  const el = e.target;
  if (!el || !el.getAttribute) return;
  const act = el.getAttribute('data-act');
  if (act === 'lprice' || act === 'disc' || act === 'ret-qty') render();
}

/* ================= بدء التشغيل ================= */
function boot() {
  S.db = loadDB();
  Object.keys(S.db.systems).forEach((k) => { S.db.systems[k] = ensureSystem(S.db.systems[k]); });
  S.view = S.db.current && S.db.systems[S.db.current] ? 'app' : 'home';
  if (S.view === 'app' && sys().users.length) S.login = true;
  const sm = String(location.hash || '').match(/^#s=(.+)$/);
  if (sm) { const sj = b64d(sm[1]); if (sj) { try { if (openShared(JSON.parse(sj))) { try { history.replaceState(null, '', location.pathname); } catch (e) { } } } catch (e) { } } }
  const hm = String(location.hash || '').match(/^#p=(.+)$/);
  if (hm) { const json = b64d(hm[1]); if (json) { try { S.landing = JSON.parse(json); } catch (e) { S.landing = null; } } }
  render();
  ensureLicense().then(function (ok) {
    if (!ok) { S.locked = true; render(); }
    else { S.locked = false; }
  }).catch(function () { });
  window.addEventListener('hashchange', function () {
    const s2 = String(location.hash || '').match(/^#s=(.+)$/);
    if (s2) { const j2 = b64d(s2[1]); if (j2) { try { if (openShared(JSON.parse(j2))) { try { history.replaceState(null, '', location.pathname); } catch (e) { } } } catch (e) { } } render(); return; }
    const m = String(location.hash || '').match(/^#p=(.+)$/);
    if (m) { const j = b64d(m[1]); if (j) { try { S.landing = JSON.parse(j); } catch (e) { } } }
    else if (S.landing) S.landing = null;
    render();
  }, false);
  document.addEventListener('click', onClick, false);
  document.addEventListener('input', onInput, false);
  document.addEventListener('change', onChange, false);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (S.invoice || S.sheet) { S.invoice = null; S.sheet = null; render(); } }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && S.view === 'home') startGen(($('#desc') || {}).value || '');
  }, false);
}

window.__nezamy = {
  version: '2.0',
  get db() { return S.db; },
  get state() { return S; },
  makeSystem: makeSystem, createSystem: createSystem, boot: boot
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, false);
else boot();


/* ================= تجهيز شكل النظام ================= */
function ensureSystem(s) {
  s.items = s.items || []; s.invoices = s.invoices || []; s.customers = s.customers || [];
  s.suppliers = s.suppliers || []; s.purchases = s.purchases || []; s.installments = s.installments || [];
  s.reminders = s.reminders || []; s.users = s.users || [];
  s.invNo = s.invNo || 1; s.purNo = s.purNo || 1;
  s.settings = s.settings || { digits: 'latin', currency: 'ج.م' };
  s.items.forEach((i) => { if (i.cost == null) i.cost = Math.round((i.price || 0) * 0.7); });
  s.invoices.forEach((inv) => {
    if (!inv.returns) inv.returns = [];
    if (inv.paid == null) inv.paid = inv.total;
  });
  return s;
}

/* ================= التنقل ================= */
ACTS.ex = function (el) {
  const ta = $('#desc');
  if (ta) { ta.value = el.getAttribute('data-v'); ta.focus(); }
};
ACTS.mic = function () { startMic(); };
ACTS.gen = function () { startGen(($('#desc') || {}).value || ''); };
ACTS.open = function (el, id) {
  S.db.current = id; saveDB();
  S.view = 'app'; S.tab = 'sell'; S.sub = null; S.cart = []; S.disc = 0; S.method = 'cash';
  S.invoice = null; S.sheet = null; S.user = null; S.cust = null;
  S.login = sys().users.length > 0;
  render();
};
ACTS.delsys = function (el, id) {
  S.confirm = { title: 'حذف النظام', text: 'هتتمسح بيانات النظام ده (أصنافه وفواتيره وعملاؤه) نهائي.', yes: 'احذف النظام', then: 'delsys', id: id };
  S.sheet = 'confirm'; render();
};
ACTS.home = function () { S.view = 'home'; S.tab = 'sell'; S.sub = null; S.cart = []; S.invoice = null; S.sheet = null; render(); };
ACTS.rename = function () { S.sub = 'settings'; S.tab = 'more'; S.focusName = true; render(); };
ACTS.tab = function (el) {
  S.tab = el.getAttribute('data-tab'); S.sub = null; S.invoice = null; S.sheet = null; render();
  window.scrollTo(0, 0);
};
ACTS.sub = function (el) { S.sub = el.getAttribute('data-sub'); S.invoice = null; S.sheet = null; render(); window.scrollTo(0, 0); };
ACTS['back-sub'] = function () { S.sub = null; S.invoice = null; S.sheet = null; render(); };
ACTS['welcome-x'] = function () { sys().welcome = false; saveDB(); render(); };
ACTS['sheet-close'] = function () { S.sheet = null; S.editing = null; S.retQty = null; render(); };
ACTS.close = function () { S.invoice = null; S.sheet = null; S.retQty = null; render(); };

ACTS['confirm-yes'] = function () {
  const c = S.confirm || {};
  const s = sys();
  if (c.then === 'delsys') { delete S.db.systems[c.id]; if (S.db.current === c.id) { S.db.current = null; S.view = 'home'; } }
  if (c.then === 'wipe' && s) { delete S.db.systems[s.id]; S.db.current = null; S.view = 'home'; }
  if (c.then === 'del-item' && s) { s.items = s.items.filter((x) => x.id !== c.id); S.cart = S.cart.filter((l) => l.itemId !== c.id); }
  if (c.then === 'delinv' && s) { s.invoices = s.invoices.filter((x) => x.id !== c.id); S.invoice = null; }
  if (c.then === 'cust-del' && s) {
    s.customers = s.customers.filter((x) => x.id !== c.id);
    s.installments = s.installments.filter((x) => x.customerId !== c.id);
    S.sub = 'customers'; S.custView = null;
  }
  if (c.then === 'sup-del' && s) { s.suppliers = s.suppliers.filter((x) => x.id !== c.id); S.sub = 'suppliers'; S.supView = null; }
  if (c.then === 'rem-del' && s) { s.reminders = s.reminders.filter((x) => x.id !== c.id); }
  if (c.then === 'user-del' && s) { s.users = s.users.filter((x) => x.id !== c.id); }
  saveDB(); S.confirm = null; S.sheet = null; render(); toast('تم');
};
ACTS['confirm-no'] = function () { S.confirm = null; S.sheet = null; render(); };

/* ================= السلة ================= */
ACTS.add = function (el, id) {
  const s = sys(); const it = itemById(id);
  if (!it) return;
  if (!it.svc && it.stock <= 0) { toast('«' + it.name + '» خلص من المخزن'); return; }
  const line = S.cart.filter((l) => l.itemId === id)[0];
  if (line) {
    if (!it.svc && line.qty + 1 > it.stock) { toast('المخزن فيه ' + fmt(it.stock) + ' بس'); return; }
    line.qty = line.qty + 1;
  } else {
    S.cart.push({ itemId: id, name: it.name, price: it.price, qty: 1 });
  }
  render();
};
ACTS.inc = function (el) {
  const i = +el.getAttribute('data-i'); const l = S.cart[i]; if (!l) return;
  const it = itemById(l.itemId);
  if (it && !it.svc && l.qty + 1 > it.stock) { toast('المخزن فيه ' + fmt(it.stock) + ' بس'); return; }
  l.qty = l.qty + 1; render();
};
ACTS.dec = function (el) {
  const i = +el.getAttribute('data-i'); const l = S.cart[i]; if (!l) return;
  l.qty = l.qty - 1;
  if (l.qty <= 0) S.cart.splice(i, 1);
  render();
};
ACTS.ldel = function (el) { S.cart.splice(+el.getAttribute('data-i'), 1); render(); };
ACTS.method = function (el) { S.method = el.getAttribute('data-v'); render(); };
ACTS['save-inv'] = function () { saveInvoice(); };
ACTS['pick-cust'] = function () { S.sheet = 'custpick'; render(); };
ACTS['choose-cust'] = function (el, id) { S.cust = id; S.sheet = null; render(); };

/* ================= الأصناف ================= */
ACTS['new-item'] = function () { S.sheet = 'item'; S.editing = null; render(); };
ACTS['edit-item'] = function (el, id) { S.sheet = 'item'; S.editing = id; render(); };
ACTS['save-item'] = function (el, id) {
  const s = sys();
  const nm = ($('#f-name') || {}).value || '';
  const pr = num(($('#f-price') || {}).value);
  const cost = num(($('#f-cost') || {}).value);
  const st = Math.round(num(($('#f-stock') || {}).value));
  const mn = Math.round(num(($('#f-min') || {}).value));
  if (!String(nm).trim()) { toast('اكتب اسم الصنف'); return; }
  if (id) {
    const it = itemById(id);
    if (it) { it.name = String(nm).trim(); it.price = pr; it.cost = cost; if (!it.svc) { it.stock = Math.max(0, st); it.min = Math.max(0, mn); } }
  } else {
    s.items.push({ id: uid('it_'), name: String(nm).trim(), price: pr, cost: cost, stock: Math.max(0, st), min: Math.max(0, mn), svc: false });
  }
  saveDB(); S.sheet = null; S.editing = null; render(); toast('اتحفظ الصنف');
};
ACTS['del-item'] = function (el, id) {
  S.confirm = { title: 'حذف صنف', text: 'الصنف هيتشال من المخزن. الفواتير القديمة مش هتتغير.', yes: 'احذف', then: 'del-item', id: id };
  S.sheet = 'confirm'; render();
};

/* ================= الفواتير ================= */
ACTS['open-inv'] = function (el, id) { S.invoice = id; render(); };
ACTS.print = function (el, id) { const inv = sys().invoices.filter((x) => x.id === id)[0]; if (inv) printInvoice(inv); };
ACTS.share = function (el, id) { const inv = sys().invoices.filter((x) => x.id === id)[0]; if (inv) shareInvoice(inv); };
ACTS.delinv = function (el, id) {
  S.confirm = { title: 'حذف فاتورة', text: 'الفاتورة هتتمسح، والكميات مش هترجع للمخزن.', yes: 'احذف الفاتورة', then: 'delinv', id: id };
  S.sheet = 'confirm'; render();
};

/* ================= المرتجعات ================= */
ACTS['ret-open'] = function (el, id) { S.retInv = id; S.retQty = {}; S.invoice = null; S.sheet = 'ret'; render(); };
ACTS['save-ret'] = function () {
  const s = sys();
  const inv = s.invoices.filter((x) => x.id === S.retInv)[0];
  if (!inv) return;
  const q = S.retQty || {};
  const lines = [];
  inv.lines.forEach((l, i) => {
    const already = (inv.returns || []).reduce((a, r) => a + r.lines.filter((x) => norm(x.name) === norm(l.name)).reduce((b, x) => b + x.qty, 0), 0);
    const maxQ = l.qty - already;
    const want = Math.min(maxQ, Math.max(0, Math.round(num(q[i]))));
    if (want > 0) lines.push({ name: l.name, price: l.price, qty: want, itemId: l.itemId });
  });
  if (!lines.length) { toast('حدد كمية مرتجعة'); return; }
  const total = lines.reduce((a, l) => a + l.qty * l.price, 0);
  inv.returns.push({ id: uid('ret_'), ts: Date.now(), lines: lines, total: total });
  lines.forEach((l) => { const it = itemById(l.itemId); if (it && !it.svc) it.stock += l.qty; });
  const inst = s.installments.filter((x) => x.invoiceId === inv.id)[0];
  if (inst) inst.total = Math.max(inst.paid, inst.total - total);
  saveDB(); S.sheet = null; S.retQty = null; S.retInv = null; render();
  toast('اتسجل مرتجع بقيمة ' + moneyTxt(total));
};

/* ================= العملاء ================= */
ACTS['cust-new'] = function (el) {
  S.sheet = 'custform'; S.custEdit = null;
  S.afterCust = el && el.getAttribute('data-pick') === '1' ? 'pick' : '';
  render();
};
ACTS['cust-edit'] = function (el, id) { S.sheet = 'custform'; S.custEdit = id; S.afterCust = ''; render(); };
ACTS['save-cust'] = function (el, id) {
  const s = sys();
  const nm = String((($('#c-name') || {}).value || '')).trim();
  if (!nm) { toast('اكتب اسم العميل'); return; }
  const phone = String((($('#c-phone') || {}).value || '')).trim();
  const note = String((($('#c-note') || {}).value || '')).trim();
  if (id) {
    const c = custById(id); if (c) { c.name = nm; c.phone = phone; c.note = note; }
  } else {
    const c = { id: uid('cus_'), name: nm, phone: phone, note: note, createdAt: Date.now() };
    s.customers.push(c);
    if (S.afterCust === 'pick') S.cust = c.id;
    S.custView = c.id;
  }
  saveDB(); S.sheet = null; S.custEdit = null; S.afterCust = ''; render(); toast('اتحفظ العميل');
};
ACTS['cust-del'] = function (el, id) {
  S.confirm = { title: 'حذف عميل', text: 'هيتشال العميل وأقساطه. فواتيره هتفضل في السجل.', yes: 'احذف', then: 'cust-del', id: id };
  S.sheet = 'confirm'; render();
};
ACTS['open-cust'] = function (el, id) { S.custView = id; S.sub = 'customer'; render(); };

/* ================= الموردين والمشتريات ================= */
ACTS['sup-new'] = function () { S.sheet = 'supform'; render(); };
ACTS['save-sup'] = function () {
  const s = sys();
  const nm = String((($('#s-name') || {}).value || '')).trim();
  if (!nm) { toast('اكتب اسم المورد'); return; }
  const sp = { id: uid('sup_'), name: nm, phone: String((($('#s-phone') || {}).value || '')).trim(), createdAt: Date.now() };
  s.suppliers.push(sp);
  saveDB(); S.sheet = null; S.supView = sp.id; S.sub = 'supplier'; render(); toast('اتحفظ المورد');
};
ACTS['open-sup'] = function (el, id) { S.supView = id; S.sub = 'supplier'; render(); };
ACTS['sup-del'] = function (el, id) {
  S.confirm = { title: 'حذف مورد', text: 'هيتشال المورد. فواتير المشتريات هتفضل في السجل.', yes: 'احذف', then: 'sup-del', id: id };
  S.sheet = 'confirm'; render();
};
ACTS['pur-new'] = function (el, id) {
  if (id) S.purSup = id;
  if (!S.purSup && sys().suppliers.length) S.purSup = sys().suppliers[0].id;
  S.purLines = []; S.purPaid = null; S.sheet = 'purchase'; render();
};
ACTS['pur-add'] = function () {
  const sel = $('#pu-item');
  const it = sel ? itemById(sel.value) : null;
  if (!it) { toast('اختار صنف'); return; }
  const qty = Math.max(1, Math.round(num(($('#pu-qty') || {}).value)));
  const cost = num(($('#pu-cost') || {}).value) || it.cost || Math.round(it.price * 0.7);
  S.purLines = S.purLines || [];
  const ex = S.purLines.filter((l) => l.itemId === it.id)[0];
  if (ex) { ex.qty += qty; ex.cost = cost; }
  else S.purLines.push({ itemId: it.id, name: it.name, qty: qty, cost: cost });
  S.purPaid = null;
  render();
};
ACTS['pur-del'] = function (el) { S.purLines.splice(+el.getAttribute('data-i'), 1); render(); };
ACTS['save-pur'] = function () {
  const s = sys();
  if (!S.purLines || !S.purLines.length) { toast('الفاتورة فاضية'); return; }
  const total = S.purLines.reduce((a, l) => a + l.qty * l.cost, 0);
  const paid = clamp(num(($('#pu-paid') || {}).value), 0, total);
  S.purLines.forEach((l) => {
    const it = itemById(l.itemId);
    if (it) { it.stock += l.qty; if (l.cost > 0) it.cost = l.cost; }
  });
  s.purchases.push({ id: uid('pur_'), no: s.purNo, ts: Date.now(), supplierId: S.purSup, lines: S.purLines.slice(), total: total, paid: paid });
  s.purNo = s.purNo + 1;
  saveDB(); S.sheet = null; S.purLines = []; S.purPaid = null; render();
  toast('اتسجلت فاتورة مورد — المخزن زاد');
};
ACTS['pay-sup'] = function (el, id) { S.payPur = id; S.sheet = 'supay'; render(); };
ACTS['save-supay'] = function (el, id) {
  const s = sys();
  const p = s.purchases.filter((x) => x.id === id)[0];
  if (!p) return;
  const amt = Math.max(0, num(($('#sp-amt') || {}).value));
  p.paid = Math.min(p.total, p.paid + amt);
  saveDB(); S.sheet = null; render(); toast('اتسجل السداد');
};

/* ================= الأقساط ================= */
ACTS['pay-open'] = function (el, id) { S.payInst = id; S.sheet = 'pay'; render(); };
ACTS['save-pay'] = function (el, id) {
  const s = sys();
  const i = s.installments.filter((x) => x.id === id)[0];
  if (!i) return;
  const amt = Math.max(0, num(($('#p-amt') || {}).value));
  if (amt <= 0) { toast('اكتب المبلغ'); return; }
  i.paid = Math.min(i.total, i.paid + amt);
  i.payments = i.payments || [];
  i.payments.push({ ts: Date.now(), amount: amt });
  saveDB(); S.sheet = null; render(); toast('اتحصل ' + moneyTxt(amt));
};

/* ================= التذكيرات ================= */
ACTS['rem-new'] = function (el, id) {
  S.remCust = id || null; S.remTitle = reminderTemplate();
  const c = id ? custById(id) : null;
  S.remName = c ? c.name : ''; S.remPhone = c ? c.phone : ''; S.remDate = todayISO(7);
  S.sheet = 'remform'; render();
};
ACTS['rem-open'] = function (el, id) {
  const inv = sys().invoices.filter((x) => x.id === id)[0];
  S.invoice = null;
  S.remCust = inv && inv.custId ? inv.custId : null;
  S.remTitle = reminderTemplate();
  S.remName = inv ? (inv.cust || '') : '';
  S.remPhone = inv ? (inv.custPhone || '') : '';
  S.remDate = todayISO(7);
  S.sheet = 'remform'; render();
};
ACTS['save-rem'] = function () {
  const s = sys();
  const title = String((($('#r-title') || {}).value || '')).trim();
  if (!title) { toast('اكتب التذكير'); return; }
  s.reminders.push({
    id: uid('rem_'), title: title,
    custName: String((($('#r-name') || {}).value || '')).trim(),
    phone: String((($('#r-phone') || {}).value || '')).trim(),
    dueDate: (($('#r-date') || {}).value || todayISO(7)),
    done: false, createdAt: Date.now()
  });
  saveDB(); S.sheet = null; render(); toast('اتحفظ التذكير');
};
ACTS['rem-done'] = function (el, id) {
  const r = sys().reminders.filter((x) => x.id === id)[0];
  if (r) { r.done = !r.done; saveDB(); render(); toast(r.done ? 'تم ✓' : 'رجع مفتوح'); }
};
ACTS['rem-del'] = function (el, id) {
  S.confirm = { title: 'حذف تذكير', text: 'التذكير هيتشال.', yes: 'احذف', then: 'rem-del', id: id };
  S.sheet = 'confirm'; render();
};

/* ================= المستخدمين ================= */
ACTS['user-new'] = function () { S.sheet = 'userform'; S.newRole = sys().users.length ? 'cashier' : 'owner'; render(); };
ACTS['u-role'] = function (el) { S.newRole = el.getAttribute('data-v'); render(); };
ACTS['save-user'] = function () {
  const s = sys();
  const nm = String((($('#u-name') || {}).value || '')).trim();
  if (!nm) { toast('اكتب الاسم'); return; }
  const pin = String((($('#u-pin') || {}).value || '')).trim();
  const role = s.users.length === 0 ? 'owner' : (S.newRole || 'cashier');
  s.users.push({ id: uid('usr_'), name: nm, role: role, pin: pin.slice(0, 4) });
  saveDB(); S.sheet = null; render(); toast('اتضاف المستخدم');
};
ACTS['user-del'] = function (el, id) {
  S.confirm = { title: 'حذف مستخدم', text: 'المستخدم مش هيقدر يدخل تاني.', yes: 'احذف', then: 'user-del', id: id };
  S.sheet = 'confirm'; render();
};
ACTS['pick-user'] = function (el, id) {
  const u = sys().users.filter((x) => x.id === id)[0];
  if (!u) return;
  if (u.pin) { S.pinFor = u.id; render(); return; }
  S.user = { id: u.id, name: u.name, role: u.role };
  S.login = false; S.tab = 'sell'; S.sub = null; render();
};
ACTS['pin-go'] = function () {
  const s = sys();
  const u = s.users.filter((x) => x.id === S.pinFor)[0];
  const val = String((($('#pin-in') || {}).value || '')).trim();
  if (!u) { S.pinFor = null; render(); return; }
  if (val !== u.pin) { toast('الكود غلط'); return; }
  S.user = { id: u.id, name: u.name, role: u.role };
  S.pinFor = null; S.login = false; S.tab = 'sell'; S.sub = null; render();
};

/* ================= الإعدادات ================= */
ACTS.theme = function () { S.db.theme = theme() === 'dark' ? 'light' : 'dark'; saveDB(); render(); };
ACTS['theme-set'] = function (el) { S.db.theme = el.getAttribute('data-v'); saveDB(); render(); };
ACTS.digits = function (el) { sys().settings.digits = el.getAttribute('data-v'); saveDB(); render(); };
ACTS['save-set'] = function () {
  const s = sys();
  const nm = String((($('#set-name') || {}).value || '')).trim();
  const cur = String((($('#set-cur') || {}).value || '')).trim();
  if (nm) s.name = nm;
  s.settings.currency = cur || 'ج.م';
  saveDB(); render(); toast('اتحفظت الإعدادات');
};
ACTS.csv = function (el) { exportCSV(el.getAttribute('data-v')); };
ACTS.backup = function () { backup(); };
ACTS['restore-btn'] = function () { const f = $('#restore-file'); if (f) f.click(); };
ACTS.wipe = function () {
  S.confirm = { title: 'مسح بيانات المحل', text: 'كل الأصناف والفواتير والعملاء هيتشالوا نهائي. نزّل نسخة احتياطية الأول لو محتاجها.', yes: 'امسح', then: 'wipe', id: S.db.current };
  S.sheet = 'confirm'; render();
};


/* ================= الترخيص: تجربة ٧ أيام + كود تفعيل من السيرفر ================= */
const LIC_API = 'https://abni-bi-edak.pages.dev';
const LIC_PROGRAM = 'nezamy';
const LIC_TRIAL_DAYS = 7;
/* السيرفر بيسمح بنداءات من دومينات معيّنة بس (allowlist). لو التطبيق مستضاف على دومين
   مش مسموح، منعملش النداء خالص عشان ميبقاش فيه أخطاء كونسول، والتجربة تفضل مفتوحة. */
const LIC_HOSTS = ['abni-bi-edak.pages.dev', 'ebni-nezamak.pages.dev', 'lic-gen.pages.dev'];
const LIC_PHONES = [
  { num: '01008219417', wa: '201008219417' },
  { num: '01222903071', wa: '201222903071' }
];

function licState() {
  if (!S.db.lic) S.db.lic = { token: '', fp: '', until: 0, mode: 'trial', checkedAt: 0, net: '' };
  return S.db.lic;
}

async function sha256hex(str) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return ('0000000' + (h >>> 0).toString(16)).slice(-8).repeat(4);
  }
}

function fpInputs() {
  const ua = String(navigator.userAgent || '');
  const fam = ua.split(/[\s()]+/).filter((t) => !/[0-9]/.test(t)).join(' ');
  return fam + '|' + [navigator.language, screen.width + 'x' + screen.height, screen.colorDepth,
    navigator.hardwareConcurrency || 0, navigator.platform || ''].join('|');
}

async function deviceFp() {
  const L = licState();
  if (L.fp) return L.fp;
  const h = await sha256hex('ebni|' + fpInputs());
  L.fp = h.slice(0, 32);
  saveDB();
  return L.fp;
}

function licAllowed() {
  try {
    if (String(location.search || '').indexOf('lic=1') !== -1) return true;
    return LIC_HOSTS.indexOf(location.hostname) !== -1;
  } catch (e) { return false; }
}

async function licApi(path, body) {
  if (!licAllowed()) return null;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const res = await fetch(LIC_API + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: ctl.signal
    });
    clearTimeout(t);
    return await res.json();
  } catch (e) {
    clearTimeout(t);
    return null;
  }
}

/* يشتغل مرة واحدة عند الفتح: يجيب/يجدد حالة الترخيص من السيرفر */
async function ensureLicense() {
  const L = licState();
  const fp = await deviceFp();
  const s = sys();
  const shop = s ? s.name : '';

  const apply = (j) => {
    if (!j) { L.net = 'offline'; return false; }
    if (j.ok === false) { L.net = 'denied'; L.mode = 'locked'; return false; }
    L.net = 'online';
    if (j.token) L.token = j.token;
    const until = Number(j.until || j.expires_at || 0);
    if (until) L.until = until;
    L.mode = (j.type || j.plan || L.mode || 'trial');
    L.checkedAt = Date.now();
    return true;
  };

  if (L.token) {
    const j = await licApi('/api/lic/check', { program: LIC_PROGRAM, fp: fp });
    if (j && j.ok) apply(j);
    else if (j && j.ok === false) { L.net = 'denied'; L.mode = 'locked'; }
  } else {
    const j = await licApi('/api/lic/trial', { program: LIC_PROGRAM, fp: fp, shop: shop });
    apply(j);
  }
  saveDB();
  return licenseActive();
}

function licenseActive() {
  const L = licState();
  if (L.mode === 'locked') return false;
  if (!L.until) return true;              /* مفيش رد من السيرفر: مانقفلش عميل دافع */
  return Date.now() < Number(L.until);
}

function licenseDaysLeft() {
  const L = licState();
  if (!L.until) return null;
  return Math.max(0, Math.ceil((Number(L.until) - Date.now()) / 86400000));
}

async function licActivate(code) {
  const L = licState();
  const fp = await deviceFp();
  const s = sys();
  const j = await licApi('/api/lic/activate', {
    program: LIC_PROGRAM, code: String(code || '').trim(), fp: fp, shop: s ? s.name : ''
  });
  if (!j) return { ok: false, msg: 'مفيش نت — جرّب تاني لما النت يرجع.' };
  if (j.ok) {
    L.token = j.token || L.token;
    L.until = Number(j.until || j.expires_at || 0) || (Date.now() + 3650 * 86400000);
    L.mode = j.type || j.plan || 'licensed';
    L.net = 'online';
    L.checkedAt = Date.now();
    saveDB();
    return { ok: true, msg: 'تم تفعيل النسخة ✓' };
  }
  const err = String(j.error || '');
  const map = {
    unknown_program: 'البرنامج ده لسه مش متسجل في كتالوج الأكواد. كلّم م. هاني بكر.',
    bad_code: 'الكود مش صح — راجع الحروف والأرقام.',
    not_found: 'الكود مش موجود في الكتالوج.',
    used: 'الكود ده مستخدم قبل كده على جهاز تاني.',
    revoked: 'الكود ده ملغي.',
    expired: 'الكود ده انتهت مدته.',
    inactive: 'الكود لسه مش متفعّل.',
    invalid: 'الكود مش صح — راجع الحروف والأرقام.',
    device_locked: 'الكود ده مستخدم على جهاز تاني. كلّمنا على واتساب 01008219417 وننقلهولك.'
  };
  return { ok: false, msg: j.message_ar || map[err] || 'الكود مش مقبول — جرّب كود تاني أو كلّم م. هاني.' };
}

/* ================= شاشة القفل ================= */
function renderLock() {
  const L = licState();
  const s = sys();
  const shopName = s ? s.name : 'نظامك';
  return '<div class="lock">' +
    '<div class="locktop">' +
      '<div class="locklogo">' + IC.lock + '</div>' +
      '<div class="lockfirm">متقن سوفت · ابني نظامك</div>' +
      '<h1>' + esc(shopName) + '</h1>' +
      '<p>خلصت التجربة المجانية (' + fmt(LIC_TRIAL_DAYS) + ' أيام). بياناتك كلها محفوظة زي ما هي — فعّل النسخة بكود الترقية وترجع تكمّل على طول.</p>' +
    '</div>' +
    '<div class="lockbody">' +
      '<section class="card">' +
        '<h2>كود التفعيل</h2>' +
        '<div class="field"><input id="lic-code" dir="ltr" placeholder="XXXX-XXXX-XXXX" autocomplete="off"></div>' +
        '<button class="btn primary big" data-act="lic-activate">تفعيل النسخة</button>' +
        '<p class="tiny" id="lic-msg">' + (L.net === 'offline' ? 'مفيش نت دلوقتي — التفعيل محتاج نت.' : 'الكود بيجي من م. هاني بكر.') + '</p>' +
      '</section>' +
      '<section class="card">' +
        '<h2>للطلب والاستفسار</h2>' +
        LIC_PHONES.map((p) => '<a class="lpwa" href="https://wa.me/' + p.wa + '?text=' + encodeURIComponent('عايز أفعّل نظام «' + shopName + '»') + '" target="_blank" rel="noopener"><span class="lpic">واتساب</span>' + p.num + '</a>').join('') +
        '<button class="btn ghost" data-act="lic-retry" style="width:100%;margin-top:6px">تحقق تاني</button>' +
      '</section>' +
      '<div class="credit"><b>متقن سوفت</b> — إعداد م. هاني بكر<span class="nums">01008219417 · 01222903071</span></div>' +
    '</div></div>';
}

ACTS['lic-activate'] = async function () {
  const el = $('#lic-code');
  const code = el ? el.value : '';
  if (!String(code).trim()) { toast('اكتب الكود الأول'); return; }
  const msg = $('#lic-msg');
  if (msg) msg.textContent = 'بنتحقق من الكود…';
  const r = await licActivate(code);
  if (msg) msg.textContent = r.msg;
  if (r.ok) { S.locked = false; render(); toast(r.msg || 'النسخة مفتوحة ✓'); }
};

ACTS['lic-retry'] = async function () {
  const msg = $('#lic-msg');
  if (msg) msg.textContent = 'بنتحقق…';
  const ok = await ensureLicense();
  if (ok) { S.locked = false; render(); toast('النسخة مفتوحة ✓'); }
  else if (msg) msg.textContent = 'لسه محتاجة تفعيل.';
};

})();
