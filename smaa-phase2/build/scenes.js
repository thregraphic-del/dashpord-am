// SMAA tutorial — scene choreography (all times in seconds, synced to narration word timings)
(function () {
  const TL = window.TL, ST = window.ST;
  const SC = (n) => TL.scenes[n - 1];
  function w(n, txt, occ = 1) { let c = 0; for (const x of SC(n).words) if (x.t.includes(txt) && ++c === occ) return x.s; throw new Error(`word ${n} ${txt} ${occ}`); }
  function we(n, txt, occ = 1) { let c = 0; for (const x of SC(n).words) if (x.t.includes(txt) && ++c === occ) return x.e; throw new Error(`word ${n} ${txt} ${occ}`); }
  const shots = [], taps = [], rings = [], labels = [], cam = [], sfx = [], concepts = [], phone = [];
  let K = 0;
  const base = (s) => s.replace('!flat', '');
  function shot(t, s, o = {}) {
    const st = ST[base(s)]; if (!st) throw new Error('state ' + s);
    const layered = st.type === 'layer' && !s.endsWith('!flat');
    const sh = { t, s, tr: o.tr || 'fade', d: o.d ?? (o.tr === 'cut' ? 0 : o.tr === 'slide' ? .55 : .4), sc: o.sc ?? (layered ? st.sy : 0), reveals: [], creveals: [], scrolls: o.scrolls || null, key: 'k' + (K++) };
    shots.push(sh);
    if (sh.tr === 'slide') sfx.push({ t, name: 'whoosh', g: .28 });
    return sh;
  }
  function scrollTo(sh, t, y, d = 1.0) { (sh.scrolls = sh.scrolls || []).push({ t, y, d }); sfx.push({ t, name: 'whoosh', g: .12 }); }
  function rv(sh, s, r, t, d = .8, mode = 'type') { sh.reveals.push({ s, r, t, d, mode }); if (mode === 'type') sfx.push({ t, name: 'typing', g: .5, len: d }); }
  function crv(sh, s, r, t, d = .25) { sh.creveals.push({ s, r, t, d, mode: 'fade' }); }
  function tap(t, x, y, o = {}) { taps.push({ t, x, y, page: !!o.page }); sfx.push({ t, name: 'tap', g: o.g || 1 }); }
  function ring(t0, t1, r, o = {}) { rings.push({ t0, t1, r, page: !!o.page, rad: o.rad }); }
  function lab(t0, t1, text) { labels.push({ t0, t1, text }); }
  function camk(t, z, x, y, d = .9) { cam.push({ t, z, x, y, d }); }
  function R(s, k) { const r = ST[s].rects[k]; if (!r) throw new Error(`rect ${s} ${k}`); return r.slice(); }
  function Rp(s, k) { const r = R(s, k); r[1] += ST[s].sy; return r; }
  const cx = (r) => r[0] + r[2] / 2, cy = (r) => r[1] + r[3] / 2;
  function tapR(t, r, o = {}) { tap(t, cx(r), cy(r), o); }
  function ringTap(t, r, o = {}) { ring(t - .75, t + .45, r, o); tapR(t, r, o); }
  const ok = (t, g = .55) => sfx.push({ t, name: 'success_chime', g });
  const NAV = { home: [302, 592, 75, 58], loans: [228, 592, 75, 58], add: [163, 572, 64, 64], books: [89, 592, 75, 58], profile: [8, 592, 84, 58] };
  const HDR = { menu: [16, 13, 40, 40], avatar: [62, 13, 40, 40], bell: [108, 13, 40, 40] };
  const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  const B = (x) => `<b>«${x}»</b>`;

  // ───────── Scene 1 — intro ─────────
  const s1 = SC(1);
  const introOut = w(1, 'تقدر') - .35;
  phone.push({ t: 0, o: 0, s: .92, y: 1100, d: .1 }, { t: introOut, o: 1, s: 1, y: 0, d: 1.4 });
  const sh1 = shot(0, 'A_home_01_top', { tr: 'cut', sc: 0 });
  scrollTo(sh1, introOut + 1.6, 440, 2.4);
  sfx.push({ t: .25, name: 'page_turn', g: .6 }, { t: w(1, 'سَما'), name: 'success_chime', g: .35 }, { t: introOut, name: 'whoosh', g: .45 });
  lab(introOut + .6, s1.ve, `استعِر الكتب ${'<b>وبادِلها</b>'} مع قرّاء قريبين منك`);

  // ───────── Scene 2 — sign up ─────────
  const s2 = SC(2);
  shot(s2.start, 'G_home_top', { sc: 0, scrolls: [] }).scrolls = [];
  sfx.push({ t: s2.start, name: 'page_turn', g: .35 });
  camk(s2.start, 1, 195, 332);
  const rSign = R('G_home_top', 'إنشاء حساب');
  camk(w(2, 'افتح') + .2, 1.9, 150, 140, 1.1);
  lab(w(2, 'واضغط') - .2, w(2, 'حساب') + .6, `اضغط ${B('إنشاء حساب')}`);
  ringTap(w(2, 'حساب') + .1, rSign, { rad: 20 });
  const tSU = w(2, 'حساب') + .45;
  const su = shot(tSU, 'G_signup_01_empty', { tr: 'slide', sc: 0 });
  camk(tSU, 1.35, 195, 430, 1.0);
  rv(su, 'G_signup_02_name', Rp('G_signup_02_name', 'الاسم الكامل'), w(2, 'اسمك'), .6);
  rv(su, 'G_signup_03_email', Rp('G_signup_03_email', 'you@example.com'), w(2, 'وإيميلك'), .9);
  rv(su, 'G_signup_04_phone_gender', Rp('G_signup_04_phone_gender', '05xxxxxxxx'), w(2, 'جوالك'), .8);
  const rF = Rp('G_signup_04_phone_gender', 'أنثى');
  tapR(w(2, 'والجنس') + .15, rF, { page: true });
  rv(su, 'G_signup_04_phone_gender', [45, rF[1], 300, rF[3]], w(2, 'والجنس') + .2, .2, 'fade');
  lab(w(2, 'اسمك'), w(2, 'والجنس') + .7, `الاسم والإيميل ${'<b>مطلوبة</b>'} · الجوال والجنس اختياري`);
  scrollTo(su, w(2, 'بعدها') - .2, 300, 1.0);
  camk(w(2, 'بعدها'), 1.35, 195, 420, 1.0);
  rv(su, 'G_signup_05_password', Rp('G_signup_05_password', '6 أحرف على الأقل'), w(2, 'كلمة'), .8);
  lab(w(2, 'كلمة'), w(2, 'أكثر') + .4, `كلمة المرور ${'<b>٦ أحرف على الأقل</b>'}`);
  const rCreate = Rp('G_signup_05_password', 'إنشاء الحساب');
  ring(w(2, 'واضغط', 2) - .3, w(2, 'الحساب') + .5, rCreate, { page: true });
  tapR(w(2, 'الحساب') + .1, rCreate, { page: true });
  lab(w(2, 'واضغط', 2) - .2, w(2, 'الحساب') + .6, `اضغط ${B('إنشاء الحساب')}`);
  const tRes = w(2, 'الحساب') + .5;
  shot(tRes, 'G_signup_06_result', { tr: 'slide' });
  camk(tRes, 1, 195, 332, 1.0); ok(tRes + .2, .5);
  lab(w(2, 'وعلى') - .1, s2.ve + .3, '✓ صار عندك حساب ودخلت الموقع');

  // ───────── Scene 3 — login & forgot password ─────────
  const s3 = SC(3);
  const lg = shot(s3.start, 'G_login_01_empty', { tr: 'slide', sc: 0 });
  camk(s3.start, 1.35, 195, 400, 1.0);
  rv(lg, 'G_login_02_email', Rp('G_login_02_email', 'you@example.com'), w(3, 'بالإيميل'), .8);
  rv(lg, 'G_login_03_password', Rp('G_login_03_password', 'كلمة المرور'), w(3, 'وكلمة'), .6);
  ring(w(3, 'المرور', 1) + .1, w(3, 'المرور', 1) + 1.4, R('G_login_01_empty', 'دخول'));
  lab(w(3, 'تسجّل'), w(3, 'المرور', 1) + 1.2, `الإيميل + كلمة المرور ← ${B('دخول')}`);
  const rForgot = R('G_login_01_empty', 'نسيت كلمة المرور؟');
  camk(w(3, 'ونسيت') - .1, 2.0, cx(rForgot), cy(rForgot), .9);
  lab(w(3, 'ونسيت'), w(3, 'نسيت', 2) + .8, `اضغط ${B('نسيت كلمة المرور؟')}`);
  ringTap(w(3, 'نسيت', 2) + .1, rForgot, { rad: 10 });
  const fg = shot(w(3, 'نسيت', 2) + .45, 'G_forgot_01_empty', { tr: 'slide', sc: 0 });
  camk(w(3, 'نسيت', 2) + .45, 1.45, 195, 380, 1.0);
  rv(fg, 'G_forgot_02_email', Rp('G_forgot_02_email', 'you@example.com'), w(3, 'إيميلك'), .9);
  ring(w(3, 'ويوصلك') - .2, s3.ve, R('G_forgot_01_empty', 'إرسال رابط الاستعادة'));
  lab(w(3, 'ويوصلك') - .2, s3.ve + .3, `${B('إرسال رابط الاستعادة')} ← رابط لكلمة مرور جديدة`);

  // ───────── Scene 4 — interface tour ─────────
  const s4 = SC(4);
  shot(s4.start, 'A_home_01_top', { tr: 'slide', sc: 0 });
  camk(s4.start, 1, 195, 332, 1.0);
  lab(w(4, 'هذي'), w(4, 'فوق') - .1, 'الصفحة الرئيسية');
  camk(w(4, 'فوق') - .2, 2.3, 110, 40, 1.0);
  ring(w(4, 'جرس'), w(4, 'وصورتك') - .1, HDR.bell, { rad: 24 }); lab(w(4, 'جرس'), w(4, 'وصورتك') - .1, '🔔 الإشعارات');
  ring(w(4, 'وصورتك'), w(4, 'وزر') - .1, HDR.avatar, { rad: 24 }); lab(w(4, 'وصورتك'), w(4, 'وزر') - .1, 'صورتك ← ملفك الشخصي');
  ring(w(4, 'وزر'), w(4, 'وتحت') - .2, HDR.menu, { rad: 24 }); lab(w(4, 'وزر'), w(4, 'وتحت') - .2, '☰ القائمة');
  camk(w(4, 'وتحت') - .2, 1.85, 195, 600, 1.1);
  lab(w(4, 'وتحت'), w(4, 'الرئيسية', 2) - .1, 'شريط التنقّل');
  const navSeq = [['الرئيسية', 2, NAV.home, 'الرئيسية'], ['الطلبات', 1, NAV.loans, 'الطلبات'], ['الإضافة', 1, NAV.add, '⊕ أضف كتاب'], ['كتبي', 1, NAV.books, 'كتبي'], ['والملف', 1, NAV.profile, 'الملف الشخصي']];
  navSeq.forEach(([wd, oc, r, txt], i) => { const t0 = w(4, wd, oc) - .1, t1 = i < 4 ? w(4, navSeq[i + 1][0], navSeq[i + 1][1]) - .15 : s4.ve + .2; ring(t0, t1, r, { rad: 22 }); lab(t0, t1, txt); sfx.push({ t: t0, name: 'tap', g: .25 }); });
  camk(s4.ve - .2, 1, 195, 332, .9);

  // ───────── Scene 5 — search, filters, sort ─────────
  const s5 = SC(5);
  const h5 = shot(s5.start, 'A_home_01_top', { tr: 'cut', sc: 0 });
  const rSearch = R('A_home_01_top', 'ابحث عن كتاب أو مؤلف...');
  camk(s5.start + .2, 1.75, 195, 270, 1.0);
  lab(w(5, 'تبي'), w(5, 'البحث') + .6, `ابحث ${'<b>باسم الكتاب أو المؤلف</b>'}`);
  ringTap(w(5, 'اكتب'), rSearch, { rad: 26 });
  shot(w(5, 'اكتب') + .35, 'A_home_search_1', { d: .15 }); sfx.push({ t: w(5, 'اكتب') + .35, name: 'typing', g: .5, len: 1.6 });
  shot(w(5, 'المؤلف') - .4, 'A_home_search_2', { d: .15 });
  shot(w(5, 'البحث') - .5, 'A_home_search_3', { d: .2 });
  shot(w(5, 'وتقدر') - .3, 'A_home_01_top', { d: .35, sc: 0 });
  camk(w(5, 'وتقدر') - .2, 1.6, 195, 400, 1.0);
  const fl = [['المدينة', 'city', 'المدينة'], ['والتصنيف', 'cat', 'التصنيف'], ['وحالة', 'status', 'الحالة']];
  fl.forEach(([wd, key, rk]) => { const t = w(5, wd); const r = R('A_home_01_top', rk); ringTap(t, r, { rad: 18 }); shot(t + .2, 'A_home_dd_' + key, { d: .25 }); });
  lab(w(5, 'تفلتر'), w(5, 'معار') + .5, `فلتر: ${'<b>المدينة · التصنيف · الحالة</b>'}`);
  ring(w(5, 'متاح') - .1, w(5, 'معار') + .5, [40, 380, 116, 112], { rad: 14 });
  shot(w(5, 'ومن') - .2, 'A_home_01_top', { d: .3, sc: 0 });
  const rSort = R('A_home_01_top', 'الأحدث أولاً');
  ringTap(w(5, 'ترتّب'), rSort, { rad: 22 });
  shot(w(5, 'ترتّب') + .2, 'A_home_dd_sort', { d: .25 });
  camk(w(5, 'ترتّب'), 1.55, 140, 470, 1.0);
  ring(w(5, 'الأحدث') - .1, w(5, 'تقييم') + .5, [40, 470, 150, 130], { rad: 14 });
  lab(w(5, 'ترتّب'), w(5, 'تقييم') + .5, `ترتيب: ${'<b>الأحدث · المتاح أولاً · الأعلى تقييماً</b>'}`);
  shot(w(5, 'وتبي') - .1, 'A_home_filtered_novels', { d: .35 });
  camk(w(5, 'وتبي'), 1.6, 160, 420, 1.0);
  const rClear = [64, 440, 92, 34];
  lab(w(5, 'وتبي'), s5.ve + .3, `اضغط ${B('إلغاء الفلاتر')}`);
  ringTap(w(5, 'إلغاء') + .1, rClear, { rad: 18 });
  shot(w(5, 'إلغاء') + .4, 'A_home_01_top', { d: .3, sc: 0 });
  camk(s5.ve - .3, 1, 195, 332, .9);

  // ───────── Scene 6 — book details (requester view) ─────────
  const s6 = SC(6);
  shot(s6.start, 'B_home_03_card', { tr: 'fade' });
  const rTitle = R('B_home_03_card', 'ضوء بين الصفحات');
  const coverPt = [cx(rTitle), rTitle[1] - 95];
  camk(s6.start + .1, 1.5, coverPt[0], coverPt[1] + 40, 1.0);
  lab(w(6, 'اضغط'), w(6, 'الكتاب', 1) + .5, 'اضغط على الغلاف');
  ring(w(6, 'اضغط') - .3, w(6, 'غلاف') + .4, [rTitle[0] - 4, rTitle[1] - 210, rTitle[2] + 8, 205], { rad: 20 });
  tap(w(6, 'غلاف') + .1, coverPt[0], coverPt[1]);
  shot(w(6, 'غلاف') + .4, 'B_modal_10_top', { d: .45 }); sfx.push({ t: w(6, 'غلاف') + .4, name: 'page_turn', g: .5 });
  camk(w(6, 'غلاف') + .4, 1.15, 195, 360, 1.0);
  ring(w(6, 'مين'), w(6, 'التصنيف') - .1, [38, 382, 314, 70], { rad: 22 }); lab(w(6, 'مين'), w(6, 'التصنيف') - .1, 'صاحب الكتاب وتقييمه ⭐');
  ring(w(6, 'التصنيف'), w(6, 'وكم', 2) - .2, [38, 466, 314, 142], { rad: 22 }); lab(w(6, 'التصنيف'), w(6, 'وكم', 2) - .2, 'التصنيف · حالة الكتاب · المدينة');
  shot(w(6, 'وكم', 2) - .3, 'B_modal_11_scroll', { d: .5 }); sfx.push({ t: w(6, 'وكم', 2) - .3, name: 'whoosh', g: .12 });
  ring(w(6, 'وكم', 2) + .1, w(6, 'وتحت') - .1, [36, 365, 156, 74], { rad: 20 }); lab(w(6, 'وكم', 2), w(6, 'وتحت') - .1, 'رحلة الكتاب: أُعير كم مرة');
  shot(w(6, 'وتحت') - .2, 'B_modal_13_scroll', { d: .5 });
  ring(w(6, 'وصف') - .1, w(6, 'وآراء') - .1, [24, 192, 342, 66], { rad: 16 }); lab(w(6, 'وصف') - .1, w(6, 'وآراء') - .1, 'وصف الكتاب');
  ring(w(6, 'وآراء'), s6.ve + .3, [24, 298, 342, 186], { rad: 18 }); lab(w(6, 'وآراء'), s6.ve + .3, 'آراء القرّاء ⭐⭐⭐⭐⭐');

  // ───────── Scene 7 — send request ─────────
  const s7 = SC(7);
  const rReq = [41, 506, 308, 44];
  camk(s7.start, 1.6, 195, 500, .9);
  lab(w(7, 'عجبك'), w(7, 'الكتاب') + .3, `اضغط ${B('طلب إعارة')}`);
  ringTap(w(7, 'إعارة') + .1, rReq, { rad: 18 });
  shot(w(7, 'إعارة') + .45, 'B_req_01_after_1', { d: .35 }); ok(w(7, 'إعارة') + .55);
  camk(w(7, 'إعارة') + .45, 1.45, 195, 120, .9);
  ring(w(7, 'ويوصل'), w(7, 'وتتابعه') - .1, [16, 12, 358, 42], { rad: 14 });
  lab(w(7, 'ويوصل'), w(7, 'وتتابعه') - .1, '✅ تم إرسال الطلب — بانتظار موافقة صاحب الكتاب');
  camk(w(7, 'وتتابعه') - .3, 1.7, 230, 590, .9);
  ringTap(w(7, 'الطلبات'), NAV.loans, { rad: 22 });
  shot(w(7, 'الطلبات') + .3, 'B_loans_01', { tr: 'slide' });
  camk(w(7, 'الطلبات') + .3, 1.4, 195, 280, 1.0);
  ring(w(7, 'لين'), s7.ve + .4, [30, 226, 82, 30], { rad: 16 });
  lab(w(7, 'لين'), s7.ve + .4, 'الحالة: «قيد الانتظار»');

  // ───────── Scene 8 — add a book ─────────
  const s8 = SC(8);
  shot(s8.start, 'A_home_01_top', { d: .45, sc: 0 });
  camk(s8.start, 1, 195, 332, .9);
  lab(w(8, 'وعندك'), w(8, 'بالنص') + .5, `اضغط ${'<b>⊕</b>'} اللي بالنص`);
  camk(w(8, 'الزائد') - .5, 1.9, 195, 590, 1.0);
  ringTap(w(8, 'بالنص'), NAV.add, { rad: 34 });
  const tAdd = w(8, 'بالنص') + .35;
  const ad = shot(tAdd, 'A_add_01_empty', { tr: 'slide', sc: 0 });
  camk(tAdd, 1.3, 195, 300, 1.0);
  const rCover = [37, 175, 316, 255];
  ringTap(w(8, 'حمّل'), rCover, { rad: 22 });
  rv(ad, 'A_add_02_cover', rCover, w(8, 'حمّل') + .35, .5, 'fade'); sfx.push({ t: w(8, 'حمّل') + .35, name: 'page_turn', g: .45 });
  lab(w(8, 'حمّل'), w(8, 'واكتب') - .1, 'صورة الغلاف · JPG · PNG · WEBP');
  camk(w(8, 'واكتب'), 1.35, 195, 520, 1.0);
  rv(ad, 'A_add_03_title_author', Rp('A_add_03_title_author', 'مثال: مئة عام من العزلة'), w(8, 'اسم'), .7);
  rv(ad, 'A_add_03_title_author', Rp('A_add_03_title_author', 'اسم المؤلف'), w(8, 'والمؤلف'), .6);
  lab(w(8, 'واكتب'), w(8, 'واختر') - .1, 'اسم الكتاب والمؤلف');
  scrollTo(ad, w(8, 'واختر') - .3, 280, 1.0);
  camk(w(8, 'واختر') - .3, 1.35, 195, 450, 1.0);
  rv(ad, 'A_add_04_selects', [37, 660, 316, 52], w(8, 'التصنيف'), .25, 'fade'); tap(w(8, 'التصنيف') - .1, 195, 686, { page: true });
  rv(ad, 'A_add_04_selects', [37, 755, 316, 52], w(8, 'والمدينة'), .25, 'fade'); tap(w(8, 'والمدينة') - .1, 195, 781, { page: true });
  lab(w(8, 'واختر'), w(8, 'بعدين') - .1, 'التصنيف والمدينة');
  scrollTo(ad, w(8, 'بعدين') - .2, 546, 1.0);
  camk(w(8, 'بعدين'), 1.45, 195, 330, 1.0);
  ring(w(8, 'جديد') - .1, w(8, 'مقبول') + .3, [37, 855, 316, 46], { page: true, rad: 18 });
  lab(w(8, 'حدّد'), w(8, 'نبذة') - .1, `حالة الكتاب: ${'<b>جديد · جيد · مقبول</b>'}`);
  tap(w(8, 'جيد') + .05, 195, 878, { page: true });
  rv(ad, 'A_add_05_filled', [146, 855, 99, 46], w(8, 'جيد') + .1, .2, 'fade');
  rv(ad, 'A_add_05_filled', Rp('A_add_05_filled', 'نبذة قصيرة عن الكتاب وحالته...'), w(8, 'نبذة'), 1.2);
  lab(w(8, 'نبذة'), w(8, 'اضغط', 2) - .1, 'نبذة قصيرة عن الكتاب');
  const rAddBtn = Rp('A_add_05_filled', 'إضافة الكتاب');
  ring(w(8, 'اضغط', 2) - .3, w(8, 'إضافة') + .5, rAddBtn, { page: true, rad: 18 });
  tapR(w(8, 'إضافة') + .15, rAddBtn, { page: true });
  lab(w(8, 'اضغط', 2) - .2, w(8, 'وبس') + .2, `اضغط ${B('إضافة الكتاب')}`);
  shot(w(8, 'إضافة') + .55, 'A_add_06_after_3', { d: .3 }); ok(w(8, 'إضافة') + .6);
  shot(w(8, 'وبس') + .2, 'A_add_07_result', { d: .45 });
  camk(w(8, 'وبس'), 1.15, 195, 260, 1.0);
  lab(w(8, 'صار'), s8.ve + .3, '✅ تمت إضافة الكتاب — صار متاح للقرّاء');

  // ───────── Scene 9 — My books ─────────
  const s9 = SC(9);
  shot(s9.start, 'A_mybooks_10_available', { d: .4 });
  camk(s9.start, 1.1, 195, 300, .9);
  ring(w(9, 'كتبي') - .2, w(9, 'تقدر') - .1, NAV.books, { rad: 22 }); lab(w(9, 'كل'), w(9, 'تقدر') - .1, '📚 كتبي');
  const rEdit = R('A_mybooks_10_available', 'تعديل');
  camk(w(9, 'تقدر') - .2, 1.7, 290, 500, 1.0);
  lab(w(9, 'تقدر'), w(9, 'تحذفه') - .2, `${B('تعديل')} بيانات الكتاب`);
  ringTap(w(9, 'تعدّل') + .1, rEdit, { rad: 18 });
  shot(w(9, 'تعدّل') + .45, 'A_mybooks_03_edit', { d: .4 });
  camk(w(9, 'تعدّل') + .45, 1.1, 195, 330, .9);
  shot(w(9, 'تحذفه') - .45, 'A_mybooks_10_available', { d: .35 });
  camk(w(9, 'تحذفه') - .4, 1.7, 233, 500, .8);
  const rTrash = [214, 490, 38, 36];
  ringTap(w(9, 'تحذفه') + .2, rTrash, { rad: 18 });
  shot(w(9, 'تحذفه') + .5, 'A_mybooks_02_delete_dialog', { d: .35 });
  camk(w(9, 'تحذفه') + .5, 1.3, 195, 350, .8);
  lab(w(9, 'تحذفه'), w(9, 'وإذا') - .1, '🗑 حذف — مع رسالة تأكيد');
  tap(w(9, 'السلّة') + .5, 116, 404);
  shot(w(9, 'السلّة') + .8, 'A_mybooks_10_available', { d: .35 });
  const rSwapped = R('A_mybooks_10_available', 'تم التبادل');
  camk(w(9, 'وإذا'), 1.65, 280, 520, .9);
  lab(w(9, 'وإذا'), w(9, 'ولو') - .1, `${B('تم التبادل')} — يعلّم الكتاب كمُتبادل`);
  ringTap(w(9, 'التبادل') + .1, rSwapped, { rad: 20 });
  shot(w(9, 'التبادل') + .45, 'A_mybooks_11_marked_1', { d: .35 }); ok(w(9, 'التبادل') + .5, .45);
  camk(w(9, 'التبادل') + .45, 1.35, 230, 320, .9);
  ring(w(9, 'ولو'), w(9, 'إعادة') - .1, [284, 152, 76, 26], { rad: 14 });
  const rRelist = [214, 534, 147, 38];
  ring(w(9, 'إعادة') - .3, s9.ve + .2, rRelist, { rad: 20 });
  lab(w(9, 'ولو'), s9.ve + .3, `${B('إعادة الإدراج')} ← يرجع الكتاب متاح`);
  tapR(w(9, 'الإدراج') + .1, rRelist);
  shot(w(9, 'الإدراج') + .45, 'A_mybooks_10_available', { d: .35 });

  // ───────── Scene 10 — requests & statuses (owner view) ─────────
  const s10 = SC(10);
  camk(s10.start, 1.7, 230, 590, .8);
  ringTap(s10.start + .4, NAV.loans, { rad: 22 });
  shot(s10.start + .75, 'A_loans_02_pending', { tr: 'slide' });
  camk(s10.start + .75, 1.45, 195, 220, 1.0);
  lab(w(10, 'في'), w(10, 'تحتاج') - .1, 'الطلبات: الوارد والصادر في مكان واحد');
  [['تحتاج', 'تحتاج إجراءً'], ['والنشطة', 'النشطة'], ['والمنتهية', 'المنتهية']].forEach(([wd, k], i, a) => {
    const t0 = w(10, wd) - .1, t1 = i < 2 ? w(10, a[i + 1][0]) - .15 : w(10, 'وكل') - .1;
    ring(t0, t1, R('A_loans_02_pending', k), { rad: 20 }); lab(t0, t1, B(k)); sfx.push({ t: t0, name: 'tap', g: .25 });
  });
  camk(w(10, 'وكل') - .2, 2.0, 195, 360, 1.0);
  lab(w(10, 'وكل'), w(10, 'طلب', 3) - .1, 'شريط مراحل الطلب');
  ring(w(10, 'شريط'), w(10, 'طلب', 3) - .1, [33, 340, 324, 56], { rad: 14 });
  const stages = [['طلب', 3, 'طلب'], ['موافقة', 1, 'موافقة'], ['موعد', 1, 'موعد'], ['إعارة', 1, 'إعارة'], ['إرجاع', 1, 'إرجاع'], ['التقييم', 1, 'تقييم']];
  stages.forEach(([wd, oc, txt], i) => {
    const t0 = w(10, wd, oc) - .05, t1 = i < 5 ? w(10, stages[i + 1][0], stages[i + 1][1]) - .1 : w(10, 'التقييم') + .9;
    const xC = 270 - i * 43.6; ring(t0, t1, [xC - 24, 344, 48, 54], { rad: 14 }); lab(t0, t1, `${AR(i + 1)} · ${txt}`); sfx.push({ t: t0, name: 'tap', g: .2 });
  });
  const rAcc = R('A_loans_02_pending', 'موافقة');
  camk(w(10, 'التقييم') + .4, 1.7, 230, 420, .7);
  lab(w(10, 'التقييم') + .9, s10.end + .2, `صاحب الكتاب: ${B('موافقة')} أو ${B('رفض')}`);
  ring(w(10, 'التقييم') + .9, s10.end - .3, [177, 404, 180, 34], { rad: 18 });
  tapR(s10.ve + .2, rAcc);
  shot(s10.ve + .45, 'A_accept_after_1', { d: .3 }); ok(s10.ve + .5, .45);

  // ───────── Scene 11 — schedule handover ─────────
  const s11 = SC(11);
  shot(s11.start, 'A_loans_03_accepted', { d: .4 });
  camk(s11.start, 1.4, 195, 330, .9);
  ring(w(11, 'لما'), w(11, 'التسليم') - .5, R('A_loans_03_accepted', 'حدّد مكان اللقاء وموعده'), { rad: 14 });
  lab(w(11, 'لما'), w(11, 'التسليم') - .4, `✅ تمت الموافقة ← ${B('فتح المحادثة')}`);
  ringTap(w(11, 'التسليم') - .5, R('A_loans_03_accepted', 'فتح المحادثة'), { rad: 18 });
  const tDet = w(11, 'التسليم') - .15;
  const sd = shot(tDet, 'A_sched_01_empty', { tr: 'slide', sc: 0 });
  scrollTo(sd, tDet + .6, 300, 1.2);
  camk(tDet, 1.35, 195, 340, 1.2);
  lab(w(11, 'التسليم'), w(11, 'يكتب') - .1, 'الموعد يحدّده صاحب الكتاب');
  ring(w(11, 'التسليم') + .3, w(11, 'يكتب') - .1, [22, 436, 346, 80], { page: true, rad: 18 });
  const rPlace = [34, 548, 322, 48];
  tap(w(11, 'المكان') - .1, 195, 572, { page: true });
  rv(sd, 'A_sched_02_place', rPlace, w(11, 'المكان') + .1, 1.0);
  lab(w(11, 'يكتب'), w(11, 'ويختار') - .1, '📍 المكان — مثلاً مكتبة عامة');
  rv(sd, 'A_sched_03_datetime', [34, 604, 322, 70], w(11, 'التاريخ'), .3, 'fade'); tap(w(11, 'التاريخ') - .1, 195, 640, { page: true });
  rv(sd, 'A_sched_03_datetime', [34, 690, 322, 52], w(11, 'والوقت'), .3, 'fade'); tap(w(11, 'والوقت') - .1, 195, 716, { page: true });
  lab(w(11, 'ويختار'), w(11, 'ومدة') - .1, '📅 التاريخ · 🕒 الوقت');
  rv(sd, 'A_sched_04_duration', [34, 760, 322, 52], w(11, 'أسبوع'), .3, 'fade'); tap(w(11, 'ومدة') + .2, 195, 786, { page: true });
  lab(w(11, 'ومدة'), w(11, 'ويضغط') - .1, '⏳ مدة الإعارة: أسبوع · أسبوعان · ٣ أسابيع · شهر');
  ring(w(11, 'ويضغط') - .2, w(11, 'حفظ') + .4, [34, 828, 322, 44], { page: true, rad: 18 });
  tap(w(11, 'حفظ') + .1, 195, 850, { page: true });
  lab(w(11, 'ويضغط') - .1, s11.ve + .3, `اضغط ${B('حفظ الموعد')}`);
  shot(w(11, 'حفظ') + .45, 'A_sched_after_2', { d: .3 }); ok(w(11, 'حفظ') + .5, .5);
  camk(w(11, 'حفظ') + .45, 1.2, 195, 200, .9);

  // ───────── Scene 12 — chat ─────────
  const s12 = SC(12);
  const ch = shot(s12.start, 'A_chat_01_empty', { sc: 700 });
  scrollTo(ch, s12.start + .4, 880, 1.6);
  camk(s12.start, 1.15, 195, 330, 1.0);
  ring(w(12, 'محادثة') - .1, w(12, 'اكتب') - .2, [16, 905, 358, 410], { page: true, rad: 22 });
  lab(w(12, 'وتحت'), w(12, 'اكتب') - .1, '💬 محادثة خاصة بينكم');
  const rMsg = Rp('A_chat_02_typed', 'اكتب رسالة...');
  camk(w(12, 'اكتب') - .3, 1.6, 195, cy(rMsg) - 880, 1.0);
  tap(w(12, 'اكتب') - .1, cx(rMsg), cy(rMsg), { page: true });
  rv(ch, 'A_chat_02_typed', rMsg, w(12, 'رسالتك'), 1.0);
  lab(w(12, 'اكتب'), w(12, 'ولو') - .1, `اكتب رسالتك ← ${'<b>سهم الإرسال</b>'}`);
  const rSend = Rp('A_chat_03_sent', 'إرسال');
  ring(w(12, 'سهم') - .3, w(12, 'الإرسال') + .4, rSend, { page: true, rad: 30 });
  tapR(w(12, 'الإرسال') + .05, rSend, { page: true });
  shot(w(12, 'الإرسال') + .35, 'A_chat_03_sent', { d: .3, sc: 880 }); sfx.push({ t: w(12, 'الإرسال') + .35, name: 'notification', g: .35 });
  camk(w(12, 'الإرسال') + .4, 1.25, 195, 250, 1.0);
  const rCancel = R('A_chat_01_empty', 'إلغاء الطلب');
  camk(w(12, 'ولو'), 1.6, 195, cy(rCancel) + 1069 - 880, 1.0);
  ring(w(12, 'تلغي') - .2, s12.ve + .3, Rp('A_chat_01_empty', 'إلغاء الطلب'), { page: true, rad: 18 });
  lab(w(12, 'ولو'), s12.ve + .3, `ولو احتجت: ${B('إلغاء الطلب')}`);

  // ───────── Scene 13 — alternative book exchange ─────────
  const s13 = SC(13);
  concepts.push({ type: 'swap', t0: s13.start + .2, tb: w(13, 'الاستعارة') - .1, te: w(13, 'أما') - .1, t1: w(13, 'المحادثة') - .3, n1: 'القارئ الأول', n2: 'القارئ الثاني' });
  phone.push({ t: s13.start, o: 0, s: .9, y: 120, d: .6 }, { t: w(13, 'المحادثة') - .5, o: 1, s: 1, y: 0, d: .8 });
  sfx.push({ t: w(13, 'الاستعارة') + .3, name: 'book_slide', g: .6 }, { t: w(13, 'الاستعارة') + 1.9, name: 'book_slide', g: .5 }, { t: w(13, 'أما') + .4, name: 'book_slide', g: .7 }, { t: w(13, 'التبادل') + .1, name: 'success_chime', g: .3 });
  const sw = shot(w(13, 'المحادثة') - .5, 'A_chat_03_sent', { tr: 'cut', sc: 880 });
  scrollTo(sw, w(13, 'المحادثة') + .2, 850, 1.0);
  const rSwapBtn = Rp('A_chat_03_sent', 'اختر كتاباً للتبديل');
  camk(w(13, 'المحادثة') + .2, 1.9, cx(rSwapBtn), cy(rSwapBtn) - 850, 1.0);
  ring(w(13, 'اضغط') - .2, w(13, 'للتبديل') + .4, rSwapBtn, { page: true, rad: 18 });
  tapR(w(13, 'للتبديل') + .05, rSwapBtn, { page: true });
  lab(w(13, 'اضغط') - .2, w(13, 'وتطلع') - .1, `اضغط ${B('اختر كتاباً للتبديل')}`);
  shot(w(13, 'للتبديل') + .4, 'A_swap_02_sheet', { d: .4 }); sfx.push({ t: w(13, 'للتبديل') + .4, name: 'whoosh', g: .3 });
  camk(w(13, 'للتبديل') + .4, 1.35, 195, 380, 1.0);
  ring(w(13, 'وتطلع'), w(13, 'اختر', 2) + .3, [41, 300, 308, 82], { rad: 18 });
  lab(w(13, 'وتطلع'), w(13, 'اختر', 2) - .1, 'كتب الطرف الثاني المتاحة');
  tap(w(13, 'يعجبك') - .1, 195, 340);
  shot(w(13, 'يعجبك') + .15, 'A_swap_03_selected', { d: .25 });
  lab(w(13, 'اختر', 2), w(13, 'واضغط') - .1, 'اختر الكتاب اللي يعجبك');
  const rProp = [166, 462, 183, 46];
  ring(w(13, 'واضغط') - .2, w(13, 'التبديل', 1) + .4, rProp, { rad: 18 });
  tapR(w(13, 'التبديل', 1) + .05, rProp);
  lab(w(13, 'واضغط') - .2, w(13, 'ويوصل') - .1, `اضغط ${B('اقترح التبديل')}`);
  shot(w(13, 'التبديل', 1) + .4, 'A_swap_after_2', { d: .3 }); ok(w(13, 'التبديل', 1) + .45, .5);
  camk(w(13, 'التبديل', 1) + .4, 1.25, 195, 250, 1.0);
  lab(w(13, 'ويوصل'), w(13, 'المحادثة', 2) + .6, '🔄 وصل اقتراح التبديل في المحادثة');
  shot(w(13, 'المحادثة', 2) + .3, 'B_detail_01_swap_received', { tr: 'slide', sc: 760 }); sfx.push({ t: w(13, 'المحادثة', 2) + .4, name: 'notification', g: .4 });
  lab(w(13, 'المحادثة', 2) + .4, s13.ve + .3, 'عند الطرف الثاني ✓ وتتفقون');

  // ───────── Scene 14 — handover, return, rating ─────────
  const s14 = SC(14);
  concepts.push({ type: 'handover', t0: s14.start + .2, t1: w(14, 'وكل') - .3, n1: 'صاحب الكتاب', n2: 'طالب الاستعارة', place: 'مكتبة الملك فهد العامة' });
  phone.push({ t: s14.start, o: 0, s: .9, y: 120, d: .6 }, { t: w(14, 'وكل') - .4, o: 1, s: 1, y: 0, d: .8 });
  sfx.push({ t: s14.start + 1.3, name: 'book_slide', g: .6 });
  shot(w(14, 'وكل') - .4, 'A_hand_01_before', { tr: 'cut' });
  camk(w(14, 'وكل') - .4, 1.35, 195, 470, .1);
  const rHand = R('A_hand_01_before', 'أكّد تسليم الكتاب');
  ring(w(14, 'وكل'), w(14, 'صاحب') - .1, [22, 368, 346, 236], { rad: 22 });
  lab(w(14, 'وكل'), w(14, 'صاحب') - .1, 'تأكيد من الطرفين');
  lab(w(14, 'صاحب'), w(14, 'والثاني') - .1, `شاشة صاحب الكتاب: ${B('أكّد تسليم الكتاب')}`);
  ringTap(w(14, 'التسليم') + .2, rHand, { rad: 18 });
  shot(w(14, 'التسليم') + .5, 'A_hand_after_1', { d: .3 }); ok(w(14, 'التسليم') + .55, .4);
  camk(w(14, 'التسليم') + .5, 1.2, 195, 200, .8);
  shot(w(14, 'والثاني') - .1, 'B_hand_01_before', { tr: 'slide' });
  camk(w(14, 'والثاني') - .1, 1.45, 195, 420, .9);
  const rRecv = R('B_hand_01_before', 'أكّد استلام الكتاب');
  lab(w(14, 'والثاني'), w(14, 'وتبدأ') - .1, `شاشة طالب الاستعارة: ${B('أكّد استلام الكتاب')}`);
  ringTap(w(14, 'الاستلام') + .1, rRecv, { rad: 18 });
  shot(w(14, 'وتبدأ') - .15, 'B_hand_02_loaned', { d: .4 }); ok(w(14, 'وتبدأ'), .45);
  camk(w(14, 'وتبدأ') - .15, 1.45, 195, 260, .9);
  ring(w(14, 'وتبدأ'), w(14, 'ولما') - .1, R('B_hand_02_loaned', 'قيد الإعارة'), { rad: 14 });
  lab(w(14, 'وتبدأ'), w(14, 'ولما') - .1, '📚 الحالة: «قيد الإعارة»');
  shot(w(14, 'ولما') - .1, 'B_ret_01_before', { d: .4 });
  camk(w(14, 'ولما'), 1.5, 195, 560, .9);
  ringTap(w(14, 'تأكّدون') + .1, R('B_ret_01_before', 'أكّد إرجاع الكتاب'), { rad: 18 });
  lab(w(14, 'ولما'), w(14, 'بنفس') - .1, `طالب الاستعارة: ${B('أكّد إرجاع الكتاب')}`);
  shot(w(14, 'بنفس') - .1, 'A_ret_01_before', { tr: 'slide' });
  ringTap(w(14, 'الطريقة') + .1, R('A_ret_01_before', 'تأكيد الإرجاع وإنهاء الإعارة'), { rad: 18 });
  lab(w(14, 'بنفس') - .1, w(14, 'وفي', 2) - .1, `صاحب الكتاب: ${B('تأكيد الإرجاع وإنهاء الإعارة')}`);
  shot(w(14, 'وفي', 2) - .1, 'A_rate_01_open', { d: .4 }); sfx.push({ t: w(14, 'وفي', 2), name: 'whoosh', g: .25 });
  camk(w(14, 'وفي', 2) - .1, 1.25, 195, 420, .9);
  lab(w(14, 'قيّموا') - .1, w(14, 'عشان') - .1, 'قيّم حالة الكتاب ⭐ والتعامل');
  tap(w(14, 'حالة') + .1, 288, 318); shot(w(14, 'حالة') + .25, 'A_rate_02_condition', { d: .2 });
  tap(w(14, 'والتعامل') + .2, 72, 533); shot(w(14, 'والتعامل') + .35, 'A_rate_03_stars', { d: .2 }); sfx.push({ t: w(14, 'والتعامل') + .4, name: 'success_chime', g: .25 });
  ringTap(w(14, 'غيركم'), [140, 578, 234, 46], { rad: 20 });
  lab(w(14, 'عشان'), s14.ve + .3, `${B('إرسال التقييم')} ← الطلب «مكتملة» ✓`);
  shot(w(14, 'غيركم') + .35, 'A_rate_after_1', { d: .3 }); ok(w(14, 'غيركم') + .4, .5);
  shot(w(14, 'يتعامل') - .3, 'A_final_done', { d: .4 });
  camk(w(14, 'يتعامل') - .3, 1.5, 195, 140, .9);
  ring(w(14, 'يتعامل') - .1, s14.end, [36, 140, 70, 34], { rad: 16 });

  // ───────── Scene 15 — profile, settings, notifications ─────────
  const s15 = SC(15);
  camk(s15.start, 1.7, 160, 590, .8);
  ringTap(s15.start + .35, NAV.profile, { rad: 22 });
  shot(s15.start + .7, 'A_profile_01L!flat', { tr: 'slide' });
  camk(s15.start + .7, 1.3, 195, 330, 1.0);
  const stats = [['كتبك', [202, 232, 152, 100], 'كتبي'], ['والمتاح', [38, 232, 152, 100], 'متاح الآن'], ['وتبادلاتك', [202, 342, 152, 100], 'تبادلاتي'], ['وتقييمك', [38, 342, 152, 100], 'تقييمي ⭐']];
  stats.forEach(([wd, r, txt], i) => { const t0 = w(15, wd) - .1, t1 = i < 3 ? w(15, stats[i + 1][0]) - .15 : w(15, 'اضغط') - .1; ring(t0, t1, r, { rad: 22 }); lab(t0, t1, txt); });
  const rEditP = [122, 186, 98, 38];
  ringTap(w(15, 'تعديل') + .1, rEditP, { rad: 20 });
  lab(w(15, 'اضغط'), w(15, 'ومن', 2) - .1, `${B('تعديل')}: الصورة · البيانات · تنبيهات الإيميل`);
  const pe = shot(w(15, 'تعديل') + .45, 'A_settings_01L', { tr: 'slide', sc: 0 });
  camk(w(15, 'تعديل') + .45, 1.15, 195, 330, 1.0);
  ring(w(15, 'صورتك') - .1, w(15, 'وتغيّر') - .1, [120, 372, 150, 180], { page: true, rad: 30 });
  scrollTo(pe, w(15, 'وتغيّر') - .2, 560, 1.0);
  scrollTo(pe, w(15, 'وتفعّل') - .3, 1180, 1.2);
  ring(w(15, 'تنبيهات') - .1, w(15, 'ومن', 2) - .2, [16, 1262, 358, 210], { page: true, rad: 22 });
  shot(w(15, 'ومن', 2) - .15, 'B_view_A_public_profile', { tr: 'slide' });
  lab(w(15, 'ومن', 2), w(15, 'وأي') - .1, `${B('ملفي العام')} — كيف يشوفك الناس`);
  camk(w(15, 'ومن', 2), 1.2, 195, 300, 1.0);
  shot(w(15, 'وأي') - .1, 'A_profile_01L!flat', { d: .35 });
  camk(w(15, 'وأي') - .1, 2.2, 128, 40, 1.0);
  ringTap(w(15, 'جرس') + .1, HDR.bell, { rad: 24 });
  lab(w(15, 'وأي'), s15.ve + .3, '🔔 كل جديد يوصلك في الإشعارات');
  shot(w(15, 'الإشعارات') - .05, 'A_notif_02_all', { tr: 'slide' }); sfx.push({ t: w(15, 'الإشعارات'), name: 'notification', g: .55 });
  camk(w(15, 'الإشعارات') - .05, 1.2, 195, 300, 1.0);

  // ───────── Scene 16 — menu, settings, logout, outro ─────────
  const s16 = SC(16);
  shot(s16.start, 'A_home_01_top', { d: .4, sc: 0 });
  camk(s16.start, 1.9, 60, 40, .9);
  ringTap(w(16, 'القائمة') + .05, HDR.menu, { rad: 24 });
  shot(w(16, 'القائمة') + .35, 'A_menu_01', { tr: 'slide' });
  camk(w(16, 'القائمة') + .35, 1.2, 230, 330, 1.0);
  lab(w(16, 'ومن'), w(16, 'والإعدادات') - .1, '☰ كل الصفحات من القائمة');
  ring(w(16, 'لكل') - .1, w(16, 'والإعدادات') - .1, [200, 80, 180, 260], { rad: 20 });
  ring(w(16, 'والإعدادات') - .1, w(16, 'وتسجيل') - .1, [224, 372, 150, 40], { rad: 16 }); lab(w(16, 'والإعدادات') - .1, w(16, 'وتسجيل') - .1, '⚙︎ الإعدادات');
  ring(w(16, 'وتسجيل') - .1, w(16, 'يلّا') - .1, [26, 606, 304, 44], { rad: 20 }); lab(w(16, 'وتسجيل') - .1, w(16, 'يلّا') - .1, 'تسجيل الخروج');
  phone.push({ t: w(16, 'يلّا') - .3, o: 0, s: .85, y: 500, d: 1.0 });
  camk(w(16, 'يلّا') - .3, 1, 195, 332, 1.0);
  sfx.push({ t: w(16, 'يلّا') - .2, name: 'whoosh', g: .45 }, { t: w(16, 'اقرأ'), name: 'page_turn', g: .45 }, { t: w(16, 'شارك'), name: 'page_turn', g: .4 }, { t: w(16, 'استمتع'), name: 'success_chime', g: .5 });

  shots.sort((a, b) => a.t - b.t); cam.sort((a, b) => a.t - b.t); phone.sort((a, b) => a.t - b.t); sfx.sort((a, b) => a.t - b.t);
  window.PLAN = { shots, taps, rings, labels, cam, sfx, concepts, phone,
    intro: { out: introOut, hero: 2.6 },
    end: { t0: w(16, 'يلّا') + .1, words: [w(16, 'اقرأ'), w(16, 'شارك'), w(16, 'استمتع')] } };
})();
