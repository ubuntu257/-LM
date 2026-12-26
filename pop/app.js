/**
 * 매장 POP 만들기 - app.js
 * 입력 화면, 저장, 바코드북 찾기, 인쇄를 맡는다. 그림은 layout.js 가 그린다.
 */
(function () {
  const { renderPop, STORES, MAX_ITEMS, itemsOf, qrAddress, discountRate, digits, won } = window.PopLayout;
  const ICONS = window.PopIcons;
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];

  const TYPES = [
    { key: 'sale', name: '특가형' },
    { key: 'intro', name: '상품 소개형' },
    { key: 'notice', name: '안내형' },
    { key: 'bundle', name: '묶음 할인형' },
    { key: 'center', name: '사진 중심형' },
    { key: 'fresh', name: '신상품형' },
    { key: 'rank', name: '베스트 순위형' },
    { key: 'list', name: '가격표형' },
    { key: 'qr', name: 'QR 안내형' },
  ];
  // 인쇄 전에 예시 글이 남았는지 살펴볼 칸
  const SAMPLE_CHECK = {
    sale: { name: '상품명', sub: '한 줄 설명', price: '정가', salePrice: '판매가', info: '맨 아래 작은 글' },
    intro: { headline: '큰 문구', name: '상품명', price: '판매가', ft1: '특장점 1', fd1: '특장점 1 설명', ft2: '특장점 2', fd2: '특장점 2 설명', ft3: '특장점 3', fd3: '특장점 3 설명', info: '맨 아래 작은 글' },
    bundle: { name: '상품명', sub: '한 줄 설명', dp1: '묶음 가격', price: '낱개 가격', info: '맨 아래 작은 글' },
    center: { name: '상품명', sub: '한 줄 설명', price: '가격', info: '맨 아래 작은 글' },
    fresh: { name: '상품명', sub: '한 줄 설명', price: '가격', info: '맨 아래 작은 글' },
    rank: { rn1: '1위 상품', rd1: '1위 설명', rp1: '1위 가격', rn2: '2위 상품', rd2: '2위 설명', rp2: '2위 가격', rn3: '3위 상품', rd3: '3위 설명', rp3: '3위 가격', info: '맨 아래 작은 글' },
    list: { items: '상품과 가격', info: '맨 아래 작은 글' },
    qr: {},
    notice: {},
  };
  const PRESETS = [
    { label: '결제 안내', set: { notice: '반려동물용품은\n홈씨씨 계산대에서\n결제해 주세요', noticeEm: '2', noticeIcon: 'paw', noticeBg: 'white' } },
    { label: '결제 확인', set: { notice: '잠깐!\n결제\n하셨나요?', noticeEm: '0', noticeIcon: 'hand', noticeBg: 'red' } },
    { label: '휴무 안내', set: { notice: '매주\n월요일과 화요일은\n쉬는 날이에요', noticeEm: '2', noticeIcon: 'calendar', noticeBg: 'white' } },
  ];
  const STORE_DEFAULTS = {
    homecc: { brand: '반려동물용품', ...PRESETS[0].set },
    dobong: { brand: '국립공원숍', ...PRESETS[2].set },
  };
  const SAMPLE = {
    kicker: '이번 주 특가', bundleKicker: '묶음 할인',
    name: '예시 상품 이름', sub: '한 줄 설명을 여기에 적어요', price: '3000', salePrice: '2400',
    headline: '예시 상품을\n소개하는 한마디', point: '한마디',
    icon1: 'heart', ft1: '특장점 하나', fd1: '짧은 설명을\n두 줄로 적어요',
    icon2: 'ruler', ft2: '특장점 둘', fd2: '짧은 설명을\n두 줄로 적어요',
    icon3: 'check', ft3: '특장점 셋', fd3: '짧은 설명을\n두 줄로 적어요',
    noticeLand: '', noticeFoot: '',
    dq1: '4', dp1: '10000', dq2: '', dp2: '', dq3: '', dp3: '', showUnit: true,
    freshKicker: '신상품',
    rankTitle: '우리 매장\n베스트 3',
    rn1: '예시 상품 하나', rd1: '짧은 설명을 적어요', rp1: '5000',
    rn2: '예시 상품 둘', rd2: '짧은 설명을 적어요', rp2: '8000',
    rn3: '예시 상품 셋', rd3: '짧은 설명을 적어요', rp3: '12000',
    listTitle: '가격표', items: '예시 상품 하나\t3000\n예시 상품 둘\t5000\n예시 상품 셋\t8000\n예시 상품 넷\t10000\n예시 상품 다섯\t12000',
    qrTitle: '휴대폰으로\n찍어 보세요', qrUrl: '', qrSub: '카메라를 켜고 네모를 비추면 바로 열려요', qrShow: false,
    info: '규격과 재질 및 원산지를 여기에 적어요',
    photo: '', photoName: '', photoZoom: 100, photoRatio: 0, photoFill: false, noPhoto: false, logo: '', logoName: '',
  };

  let pops = [];        // 만든 POP 목록 (오래된 것부터)
  let current = null;   // 지금 고치는 POP

  /* ── 글자 폭 재기 ── */
  const FONT = "Pretendard, 'Malgun Gothic', 'Noto Sans KR', sans-serif";
  const ctx = document.createElement('canvas').getContext('2d');
  const widthCache = new Map();
  function measure(text, weight) {
    const key = weight + text;
    let w = widthCache.get(key);
    if (w === undefined) {
      if (widthCache.size > 20000) widthCache.clear();
      ctx.font = `${weight} 100px ${FONT}`;
      w = ctx.measureText(text).width / 100;
      widthCache.set(key, w);
    }
    return w;
  }

  /* ── POP 만들기 ── */
  const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  function createPop(type, store, from) {
    const pop = { ...SAMPLE, ...STORE_DEFAULTS[store], id: newId(), type, store, createdAt: Date.now(), touched: {} };
    // 새로 만들 때 브랜드와 로고는 쓰던 그대로 이어 간다
    if (from) ['brand', 'logo', 'logoName'].forEach((k) => { pop[k] = from[k]; });
    return pop;
  }

  // 파일이나 저장소에서 온 자료는 아는 칸만 골라 담는다
  const IMAGE_OK = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
  function cleanPop(raw) {
    if (!raw || typeof raw !== 'object' || !TYPES.some((t) => t.key === raw.type)) return null;
    const store = STORES[raw.store] ? raw.store : 'homecc';
    const pop = createPop(raw.type, store);
    for (const k of Object.keys({ ...SAMPLE, ...STORE_DEFAULTS.homecc })) {
      if (!(k in raw)) continue;
      const base = pop[k];
      if (typeof base === 'boolean') pop[k] = !!raw[k];
      else if (k === 'photoZoom') pop[k] = Math.min(250, Math.max(100, Number(raw[k]) || 100));
      else if (k === 'photoRatio') pop[k] = Math.min(20, Math.max(0, Number(raw[k]) || 0));
      else if (k === 'photo' || k === 'logo') pop[k] = IMAGE_OK.test(String(raw[k])) ? String(raw[k]) : '';
      else pop[k] = String(raw[k] == null ? '' : raw[k]).slice(0, k === 'items' || k === 'qrUrl' ? 3000 : 500);
    }
    if (raw.touched && typeof raw.touched === 'object') Object.keys(raw.touched).forEach((k) => { if (k in SAMPLE) pop.touched[k] = true; });
    if (Number(raw.createdAt)) pop.createdAt = Number(raw.createdAt);
    return pop;
  }

  /* ── 브라우저에 저장 (사진이 커서 IndexedDB 를 쓴다) ── */
  const store = {
    db: null,
    open() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open('pop_maker', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('pops', { keyPath: 'id' });
        req.onsuccess = () => { store.db = req.result; resolve(); };
        req.onerror = () => reject(req.error);
      });
    },
    run(mode, work) {
      return new Promise((resolve, reject) => {
        if (!store.db) { reject(new Error('저장소 없음')); return; }
        const tx = store.db.transaction('pops', mode);
        const req = work(tx.objectStore('pops'));
        tx.oncomplete = () => resolve(req && req.result);
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    },
    all: () => store.run('readonly', (s) => s.getAll()),
    put: (pop) => store.run('readwrite', (s) => s.put(pop)),
    del: (id) => store.run('readwrite', (s) => s.delete(id)),
  };
  function showSave(ok) {
    $('saveState').textContent = ok ? '✓ 이 브라우저에 저장됨' : '⚠️ 저장하지 못했어요. 파일로 저장해 두세요';
    $('saveState').classList.toggle('bad', !ok);
  }
  const pending = new Map();
  let saveTimer = 0;
  function queueSave(pop) {
    pending.set(pop.id, pop);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 350);
  }
  function flushSave() {
    clearTimeout(saveTimer);
    const list = [...pending.values()];
    pending.clear();
    if (!list.length) return Promise.resolve();
    return Promise.all(list.map((p) => store.put(p))).then(() => showSave(true), () => showSave(false));
  }
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });

  /* ── 화면 그리기 ── */
  let drawQueued = false;
  function queueDraw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(() => { drawQueued = false; draw(); });
  }
  function draw() {
    const r = renderPop(current, measure, 'stage');
    $('stage').innerHTML = r.svg;
    $('stage').classList.toggle('land', !!r.land);
    const list = $('warnList');
    list.hidden = !r.warn.length;
    list.innerHTML = '';
    r.warn.forEach((w) => {
      const li = document.createElement('li'), btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '⚠️ ' + w.msg;
      btn.addEventListener('click', () => focusField(w.f));
      li.appendChild(btn);
      list.appendChild(li);
    });
    const thumb = $('shelf').querySelector(`[data-id="${current.id}"]`);
    if (thumb) thumb.innerHTML = renderPop(current, measure, 'shelf-' + current.id).svg;

    const rate = discountRate(current.price, current.salePrice);
    $('rateLine').textContent = rate ? `할인율 ${rate}% (정가와 판매가로 자동 계산, 소수점은 버려요)` : '';
    $('zoomVal').textContent = `${current.photoZoom}%`;
    const address = qrAddress(current.qrUrl);
    $('qrNote').textContent = address ? `이 QR은 ${readable(address)} 로 열려요. 인쇄하면 휴대폰으로 꼭 한 번 찍어 보세요.` : '';
  }

  // 한글 주소는 읽을 수 있게 풀어서 보여 준다
  function readable(address) { try { return decodeURI(address); } catch (err) { return address; } }

  function drawTypes() {
    const grid = $('typeGrid');
    grid.innerHTML = '';
    TYPES.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'type-card';
      btn.dataset.type = t.key;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(current.type === t.key));
      btn.innerHTML = renderPop(createPop(t.key, current.store), measure, 'type-' + t.key).svg;
      btn.append(t.name);
      btn.addEventListener('click', () => { current.type = t.key; changed(); syncForm(); });
      grid.appendChild(btn);
    });
  }
  function drawShelf() {
    const box = $('shelf');
    box.innerHTML = '';
    pops.forEach((p, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shelf-item';
      btn.dataset.id = p.id;
      btn.setAttribute('aria-current', String(p === current));
      btn.setAttribute('aria-label', `${i + 1}번째 POP 열기`);
      btn.innerHTML = renderPop(p, measure, 'shelf-' + p.id).svg;
      btn.addEventListener('click', () => select(p));
      box.appendChild(btn);
    });
    $('popCount').textContent = pops.length;
    const on = box.querySelector('[aria-current="true"]');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // 지금 POP 의 값을 입력 칸에 채우고, 틀에 필요한 칸만 보여 준다
  function syncForm() {
    $$('[data-for]').forEach((el) => el.classList.toggle('off', !el.dataset.for.split(' ').includes(current.type)));
    $$('#panel .step-badge').filter((el) => !el.closest('.off')).forEach((el, i) => { el.textContent = i + 1; });
    $$('[data-k]').forEach((el) => {
      const v = current[el.dataset.k];
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = el.dataset.num && v ? won(v) : v;
    });
    $$('input[name="store"]').forEach((el) => { el.checked = el.value === current.store; });
    if (current.type === 'list') drawItems();
    syncPhoto();
    drawTypes();
    draw();
  }
  function syncPhoto() {
    $('photoTools').hidden = !current.photo;
    $('photoClear').hidden = !current.photo;
    $('photoName').textContent = current.photo ? current.photoName : '사진을 여기에 끌어다 놓아도 돼요';
    $('logoClear').hidden = !current.logo;
    $('logoName').textContent = current.logo ? current.logoName : '고르면 이름 대신 로고가 나와요';
    $('charNote').hidden = current.store !== 'dobong';
  }
  function select(pop) {
    current = pop;
    $('bookSearch').value = '';
    $('bookList').hidden = true;
    bookNote();
    syncForm();
    drawShelf();
  }
  function changed() { queueSave(current); queueDraw(); }

  /* ── 입력 ── */
  $$('[data-icons]').forEach((sel) => {
    sel.innerHTML = '<option value="">그림 없음</option>'
      + Object.entries(ICONS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  });
  $('panel').addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    const el = e.target;
    current[k] = el.type === 'checkbox' ? el.checked
      : el.dataset.num ? digits(el.value).slice(0, 9)
      : el.type === 'range' ? Number(el.value) : el.value;
    current.touched[k] = true;
    changed();
  });
  // 가격 칸은 다 쓰고 나오면 쉼표를 찍는다
  $('panel').addEventListener('focusout', (e) => {
    const el = e.target;
    if (el.dataset.num) { const v = current[el.dataset.k]; el.value = v ? won(v) : ''; }
  });
  // 예시 글은 누르면 전체가 선택돼서 바로 덮어쓸 수 있다
  $('panel').addEventListener('focusin', (e) => {
    const el = e.target, k = el.dataset.k;
    if (k && k in SAMPLE && !current.touched[k] && el.select && el.type !== 'range') setTimeout(() => el.select(), 0);
  });
  $$('input[name="store"]').forEach((el) => el.addEventListener('change', () => {
    const before = STORE_DEFAULTS[current.store], after = STORE_DEFAULTS[el.value];
    if (current.brand === before.brand) current.brand = after.brand;
    if (current.notice === before.notice) Object.assign(current, { ...after, brand: current.brand });
    current.store = el.value;
    changed();
    syncForm();
  }));
  PRESETS.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-outline-small';
    btn.textContent = p.label;
    btn.addEventListener('click', () => { Object.assign(current, p.set); changed(); syncForm(); });
    $('presetRow').appendChild(btn);
  });

  /* ── 가격표 줄 ── */
  function drawItems() {
    const rows = itemsOf(current);
    $('itemRows').innerHTML = '';
    rows.forEach((r, i) => {
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `<input type="text" class="form-input" data-item="n" autocomplete="off" placeholder="상품명" aria-label="${i + 1}번째 상품명" />`
        + `<input type="text" inputmode="numeric" class="form-input" data-item="v" autocomplete="off" placeholder="가격" aria-label="${i + 1}번째 가격" />`
        + `<button type="button" class="btn btn-ghost-small" data-item="x" aria-label="${i + 1}번째 줄 빼기">✕</button>`;
      row.children[0].value = r.n;
      row.children[1].value = r.v ? won(r.v) : '';
      $('itemRows').appendChild(row);
    });
    $('itemAdd').disabled = rows.length >= MAX_ITEMS;
  }
  function setItems(rows) {
    current.items = rows.map((r) => `${r.n.replace(/[\t\n]/g, ' ')}\t${digits(r.v)}`).join('\n');
    current.touched.items = true;
    changed();
  }
  const readItems = () => $$('.item-row', $('itemRows')).map((el) => ({ n: el.children[0].value, v: digits(el.children[1].value).slice(0, 9) }));
  $('itemRows').addEventListener('input', () => setItems(readItems()));
  $('itemRows').addEventListener('focusin', (e) => { if (!current.touched.items && e.target.select) setTimeout(() => e.target.select(), 0); });
  $('itemRows').addEventListener('focusout', (e) => {
    if (e.target.dataset.item === 'v') { const v = digits(e.target.value).slice(0, 9); e.target.value = v ? won(v) : ''; }
  });
  $('itemRows').addEventListener('click', (e) => {
    if (e.target.dataset.item !== 'x') return;
    const at = [...$('itemRows').children].indexOf(e.target.parentElement);
    const rows = readItems();
    rows.splice(at, 1);
    setItems(rows.length ? rows : [{ n: '', v: '' }]);
    drawItems();
  });
  function addItem() {
    const rows = readItems();
    if (rows.length >= MAX_ITEMS) { toast(`한 장에는 ${MAX_ITEMS}줄까지 들어가요. 새 POP에 이어서 만드세요.`); return; }
    setItems([...rows, { n: '', v: '' }]);
    drawItems();
    $('itemRows').lastElementChild.children[0].focus();
  }
  $('itemAdd').addEventListener('click', addItem);
  $('itemRows').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    if (e.target.dataset.item === 'n') e.target.nextElementSibling.focus();
    else if (e.target.dataset.item === 'v') {
      const next = e.target.parentElement.nextElementSibling;
      if (next) next.children[0].focus(); else addItem();
    }
  });
  $('itemClear').addEventListener('click', () => {
    const before = current.items, pop = current;
    setItems([{ n: '', v: '' }]);
    drawItems();
    toast('가격표를 비웠어요.', '되돌리기', () => { pop.items = before; queueSave(pop); select(pop); });
  });

  // 미리보기나 알림을 누르면 고칠 칸으로 데려간다
  function focusField(f) {
    if (f === 'photo') f = 'photoBtn';
    const el = f === 'photoBtn' ? $('photoBtn') : f === 'logo' ? $('logoBtn')
      : /^item\d+$/.test(f) ? ($('itemRows').children[Number(f.slice(4))] || { children: [] }).children[0]
      : $$(`[data-k="${f}"]`).find((x) => !x.closest('.off'));
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.focus({ preventScroll: true });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }
  $('stage').addEventListener('click', (e) => {
    const hit = e.target.closest('[data-f]');
    if (hit) focusField(hit.dataset.f);
  });

  /* ── 바코드북에서 찾기 ── */
  const book = (window.BARCODE_DATA && Array.isArray(window.BARCODE_DATA.items)) ? window.BARCODE_DATA : { items: [], updated: '' };
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const choseong = (s) => [...s].map((ch) => {
    const n = ch.charCodeAt(0) - 0xAC00;
    return n >= 0 && n < 11172 ? CHO[Math.floor(n / 588)] : ch;
  }).join('');
  const squash = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
  const plainName = (s) => String(s || '').replace(/^\([가-힣]\)\s*/, '');   // 앞의 "(골)" 같은 거래처 표시는 뺀다
  const bookIndex = book.items.map((it) => ({ it, text: squash(it.name), cho: choseong(squash(it.name)), code: squash(it.bc) + ' ' + squash(it.code) }));

  function bookNote(filled) {
    const el = $('bookNote');
    const when = /^\d{4}-\d{2}-\d{2}$/.test(book.updated) ? book.updated.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1년 $2월 $3일') : '';
    el.classList.toggle('strong', !!filled);
    if (!book.items.length) el.textContent = '바코드북 목록을 불러오지 못했어요. 아래에 직접 적어 주세요.';
    else if (filled) el.textContent = `가격은 ${when ? when + ' 기준' : '예전 자료'}이에요. 지금 가격이 맞는지 보고 다르면 고쳐 주세요.`;
    else el.textContent = `바코드북 가격은 ${when ? when + ' 기준' : '예전 자료'}이에요. 홈씨씨 매장 상품은 없을 수 있으니 안 나오면 아래에 직접 적으세요.`;
  }
  function searchBook() {
    const q = squash($('bookSearch').value), box = $('bookList');
    box.hidden = !q;
    box.innerHTML = '';
    if (!q) return;
    const onlyCho = /^[ㄱ-ㅎ]+$/.test(q);
    const hits = bookIndex.filter((b) => (onlyCho ? b.cho.includes(q) : b.text.includes(q) || (/\d/.test(q) && b.code.includes(q))));
    if (!hits.length) { box.innerHTML = '<p class="book-empty">찾는 상품이 없어요. 아래에 직접 적어 주세요.</p>'; return; }
    hits.slice(0, 40).forEach(({ it }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'book-item';
      const name = document.createElement('span'), price = document.createElement('b');
      name.textContent = it.name;
      if (it.dis) { const em = document.createElement('em'); em.textContent = '단종'; name.appendChild(em); }
      price.textContent = it.price ? won(it.price) + '원' : '가격 없음';
      btn.append(name, price);
      btn.addEventListener('click', () => pickBook(it));
      box.appendChild(btn);
    });
    if (hits.length > 40) box.insertAdjacentHTML('beforeend', `<p class="book-empty">${hits.length}개 중 40개만 보여요. 더 자세히 적어 보세요.</p>`);
  }
  // 가격표형: 이어서 고를 수 있게 찾은 목록을 열어 둔 채 줄을 붙인다
  function pickToList(it) {
    const rows = current.touched.items ? itemsOf(current).filter((r) => r.n || r.v) : [];
    if (rows.length >= MAX_ITEMS) { toast(`한 장에는 ${MAX_ITEMS}줄까지 들어가요. 새 POP에 이어서 만드세요.`); return; }
    rows.push({ n: plainName(it.name), v: digits(it.price) });
    setItems(rows);
    drawItems();
    bookNote(true);
    toast(`${rows.length}번째 줄에 넣었어요. 이어서 더 고르세요.`);
  }
  // 베스트 순위형: 예시가 남았거나 비어 있는 자리부터 채운다
  function pickToRank(it) {
    const i = [1, 2, 3].find((n) => !current.touched['rn' + n] || !String(current['rn' + n]).trim());
    if (!i) { toast('세 자리가 모두 찼어요. 바꿀 순위의 상품명을 지우고 다시 고르세요.'); return; }
    current['rn' + i] = plainName(it.name);
    current['rp' + i] = digits(it.price);
    if (!current.touched['rd' + i]) current['rd' + i] = '';
    ['rn', 'rp', 'rd'].forEach((k) => { current.touched[k + i] = true; });
    changed();
    syncForm();
    bookNote(true);
    toast(`${i}위에 넣었어요. 순서가 맞는지 확인하세요.`);
  }
  function pickBook(it) {
    if (current.type === 'list') { pickToList(it); return; }
    if (current.type === 'rank') { pickToRank(it); return; }
    // 다른 상품의 판매가와 묶음 가격이 남지 않게 비운다
    Object.assign(current, { name: plainName(it.name), price: digits(it.price), salePrice: '', dp1: '', dp2: '', dp3: '' });
    ['name', 'price', 'salePrice', 'dp1'].forEach((k) => { current.touched[k] = true; });
    $('bookSearch').value = '';
    $('bookList').hidden = true;
    changed();
    syncForm();
    bookNote(true);
    if (current.photo) toast('사진은 그대로 두었어요. 다른 상품이면 사진도 바꿔 주세요.');
    focusField(current.type === 'sale' ? 'salePrice' : current.type === 'bundle' ? 'dp1' : 'price');
  }
  $('bookSearch').addEventListener('input', searchBook);
  $('bookSearch').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const first = $('bookList').querySelector('button'); if (first) first.click(); }
  });

  /* ── 사진 ── */
  const MAX_SIDE = { photo: 2200, logo: 1200 };
  async function readImage(file, max) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const iw = img.naturalWidth || 1000, ih = img.naturalHeight || 1000;
      const k = Math.min(1, max / Math.max(iw, ih));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(iw * k));
      cv.height = Math.max(1, Math.round(ih * k));
      const c = cv.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(img, 0, 0, cv.width, cv.height);
      // 배경이 투명한 그림은 PNG 로, 나머지는 JPG 로 보관한다
      let clear = false;
      if (file.type !== 'image/jpeg') {
        const px = c.getImageData(0, 0, cv.width, cv.height).data;
        for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { clear = true; break; }
      }
      return { src: clear ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.93), ratio: cv.width / cv.height };
    } finally { URL.revokeObjectURL(url); }
  }
  async function setImage(key, file) {
    if (!file) return;
    const pop = current;
    try {
      const got = await readImage(file, MAX_SIDE[key]);
      pop[key] = got.src;
      pop[key + 'Name'] = file.name;
      if (key === 'photo') { pop.noPhoto = false; pop.photoZoom = 100; pop.photoRatio = got.ratio; }
      queueSave(pop);
      if (pop === current) syncForm(); else drawShelf();
    } catch (err) {
      toast('이 사진은 열 수 없어요. JPG나 PNG로 저장해서 다시 골라 주세요.');
    }
  }
  [['photo', 'photoBtn', 'photoInput', 'photoClear'], ['logo', 'logoBtn', 'logoInput', 'logoClear']].forEach(([key, btn, input, clear]) => {
    $(btn).addEventListener('click', () => $(input).click());
    $(input).addEventListener('change', (e) => { setImage(key, e.target.files[0]); e.target.value = ''; });
    $(clear).addEventListener('click', () => { current[key] = ''; current[key + 'Name'] = ''; changed(); syncForm(); });
  });
  const zone = $('photoZone');
  ['dragenter', 'dragover'].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add('drag'); }));
  zone.addEventListener('dragleave', () => zone.classList.remove('drag'));
  // 칸 밖에 떨어뜨려도 브라우저가 사진을 새로 열어 화면이 사라지지 않게 한다
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('drag');
    const file = e.dataTransfer && e.dataTransfer.files[0];
    if (file && zone.contains(e.target)) setImage('photo', file);
  });

  // 예전에 저장한 POP 에는 사진 비율이 없으니 한 번 재서 채운다
  async function fillRatio(list) {
    await Promise.all(list.filter((p) => p.photo && !p.photoRatio).map(async (p) => {
      const img = new Image();
      img.src = p.photo;
      try { await img.decode(); p.photoRatio = img.naturalWidth / img.naturalHeight; queueSave(p); } catch (err) { /* 비율 없이도 그려진다 */ }
    }));
  }

  /* ── 내 POP 목록 ── */
  $('newBtn').addEventListener('click', () => {
    const pop = createPop(current.type, current.store, current);
    pops.push(pop);
    queueSave(pop);
    select(pop);
  });
  $('copyBtn').addEventListener('click', () => {
    const pop = { ...current, touched: { ...current.touched }, id: newId(), createdAt: Date.now() };
    pops.push(pop);
    queueSave(pop);
    select(pop);
    toast('똑같은 POP을 한 장 더 만들었어요.');
  });
  $('deleteBtn').addEventListener('click', () => {
    const gone = current, at = pops.indexOf(gone);
    pops.splice(at, 1);
    pending.delete(gone.id);
    store.del(gone.id).catch(() => showSave(false));
    if (!pops.length) { const p = createPop(gone.type, gone.store, gone); pops.push(p); queueSave(p); }
    select(pops[Math.min(at, pops.length - 1)]);
    toast('POP을 지웠어요.', '되돌리기', () => {
      pops.splice(at, 0, gone);
      queueSave(gone);
      select(gone);
    });
  });

  /* ── 파일로 옮기기 ── */
  $('exportBtn').addEventListener('click', () => {
    const data = { app: 'pop-maker', version: 1, savedAt: new Date().toISOString(), pops };
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `매장POP_${stamp}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast(`POP ${pops.length}장을 파일로 저장했어요. 사진도 함께 들어 있어요.`);
  });
  $('importBtn').addEventListener('click', () => $('importInput').click());
  $('importInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const got = (data && data.app === 'pop-maker' && Array.isArray(data.pops) ? data.pops : []).map(cleanPop).filter(Boolean);
      if (!got.length) throw new Error('형식 오류');
      await fillRatio(got);
      got.forEach((p) => { p.id = newId(); p.createdAt = Date.now(); pops.push(p); queueSave(p); });
      select(got[0]);
      toast(`POP ${got.length}장을 불러와서 목록 뒤에 붙였어요.`);
    } catch (err) {
      toast('이 파일은 열 수 없어요. 여기서 저장한 "매장POP" 파일인지 확인해 주세요.');
    }
  });

  /* ── 인쇄 ── */
  function problemsOf(pop) {
    const list = renderPop(pop, measure, 'check').warn.map((w) => w.msg);
    const left = Object.entries(SAMPLE_CHECK[pop.type])
      .filter(([k]) => !pop.touched[k] && String(pop[k] || '').trim())
      .filter(([k]) => !(pop.type === 'bundle' && k === 'price' && !pop.showUnit))
      .map(([, label]) => label);
    if (left.length) list.push(`예시 글이 남아 있어요: ${left.join(', ')}`);
    return list;
  }
  function fillPrint(list) {
    $('printArea').innerHTML = list.map((p, i) => {
      const r = renderPop(p, measure, 'print' + i);
      return `<div class="print-page${r.land ? ' land' : ''}">${r.svg}</div>`;
    }).join('');
  }
  async function printNow(list) {
    await flushSave();
    fillPrint(list);
    // 사진이 다 풀린 뒤에 인쇄 창을 연다
    await Promise.all(list.flatMap((p) => [p.photo, p.logo]).filter(Boolean).map((src) => {
      const img = new Image();
      img.src = src;
      return img.decode().catch(() => {});
    }));
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  }
  let waiting = null;
  function askPrint(list) {
    const found = list.map((p) => ({ p, msgs: problemsOf(p) })).filter((x) => x.msgs.length);
    if (!found.length) { printNow(list); return; }
    waiting = { list, first: found[0].p };
    $('checkList').innerHTML = '';
    found.forEach(({ p, msgs }) => msgs.forEach((m) => {
      const li = document.createElement('li');
      li.textContent = list.length > 1 ? `${pops.indexOf(p) + 1}번째 POP: ${m}` : m;
      $('checkList').appendChild(li);
    }));
    $('checkDialog').showModal();
  }
  $('checkBack').addEventListener('click', () => { $('checkDialog').close(); if (waiting.first !== current) select(waiting.first); });
  $('checkGo').addEventListener('click', () => { $('checkDialog').close(); printNow(waiting.list); });
  $('printBtn').addEventListener('click', () => askPrint([current]));
  $('printAllBtn').addEventListener('click', () => askPrint(pops));
  // Ctrl+P 로 바로 인쇄해도 지금 POP 이 나오게 한다
  window.addEventListener('beforeprint', () => { if (!$('printArea').innerHTML) fillPrint([current]); });
  window.addEventListener('afterprint', () => { $('printArea').innerHTML = ''; });

  /* ── 알림 ── */
  let toastTimer = 0;
  function toast(msg, action, run) {
    const el = $('toast');
    el.textContent = msg;
    if (action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = action;
      btn.addEventListener('click', () => { el.hidden = true; run(); });
      el.appendChild(btn);
    }
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, action ? 8000 : 4500);
  }

  /* ── 시작 ── */
  async function start() {
    await Promise.all([700, 900].map((w) => document.fonts.load(`${w} 20px Pretendard`, '가1'))).catch(() => {});
    widthCache.clear();
    try {
      await store.open();
      pops = (await store.all()).map((raw) => { const p = cleanPop(raw); if (p) p.id = String(raw.id); return p; })
        .filter(Boolean).sort((a, b) => a.createdAt - b.createdAt);
      showSave(true);
    } catch (err) { showSave(false); }
    await fillRatio(pops);
    if (!pops.length) pops = [createPop('sale', 'homecc')];
    select(pops[pops.length - 1]);
  }
  start();
})();
