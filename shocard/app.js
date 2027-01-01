/**
 * 쇼카드 가격표 인쇄 웹앱 - app.js v2
 */

/* ── 상태 ── */
const state = {
  items: [],
  template: 'basic',   // 'basic' | 'multilang'
  theme: 'beige',
  bgImageUrl: null,
  cols: 4,
  currency: '₩',
  nameColor: '#111111',
  brandColor: '#14702f',
  descColor: '#cc0000',
  priceColor: '#111111',
  perPage: 'auto',
  cardWidthMm: 60,   // mm
  cardHeightMm: 40,  // mm
  nameSize: 16,      // px
  brandSize: 13,     // px
  brandNameGap: 10,  // px
  priceSize: 37,     // px
  promoBadgeSize: 15,  // px
  origPriceSize: 18,   // px
  salePriceSize: 37,   // px
  subNameSize: 11,     // px (다국어 번역명)
  descSize: 12,        // px (제품 설명)
  nameDescGap: 3,      // px (상품명과 설명 사이)
};

/* ── DOM 참조 ── */
const $ = (id) => document.getElementById(id);

const excelInput       = $('excelInput');
const excelDropZone    = $('excelDropZone');
const uploadStatus     = $('uploadStatus');
const bgImageInput     = $('bgImageInput');
const bgFilename       = $('bgFilename');
const clearBgBtn       = $('clearBgBtn');
const customBgZone     = $('customBgZone');
const bgCustomThumb    = $('bgCustomThumb');
const templateSelect   = $('templateSelect');
const subNameSizeInput = $('subNameSizeInput');
const subNameSizeRow   = $('subNameSizeRow');
const multilangFields  = $('multilangFields');
const colsSelect       = $('colsSelect');
const currencySelect   = $('currencySelect');
const brandColorPicker = $('brandColorPicker');
const perPageSelect    = $('perPageSelect');
const cardWidthInput   = $('cardWidthInput');
const cardHeightInput  = $('cardHeightInput');
const cardsGrid        = $('cardsGrid');
const cardsPreviewWrap = $('cardsPreviewWrap');
const emptyState       = $('emptyState');
const tagCount         = $('tagCount');
const printBtn         = $('printBtn');
const clearAllBtn      = $('clearAllBtn');
const printArea        = $('printArea');
const addSingleBtn     = $('addSingleBtn');
const downloadBtn      = $('downloadTemplateBtn');
const nameColorPicker  = $('nameColorPicker');
const priceColorPicker = $('priceColorPicker');
const nameSizeInput    = $('nameSizeInput');
const brandSizeInput   = $('brandSizeInput');
const brandNameGapInput = $('brandNameGapInput');
const priceSizeInput   = $('priceSizeInput');
const promoBadgeSizeInput = $('promoBadgeSizeInput');
const origPriceSizeInput = $('origPriceSizeInput');
const salePriceSizeInput = $('salePriceSizeInput');
const descSizeInput    = $('descSizeInput');
const descColorPicker  = $('descColorPicker');
const nameDescGapInput = $('nameDescGapInput');

/* ── 엑셀 파싱 (A=상품명 B=브랜드명 C=가격 D=할인문구 E=행사가격 F=영문 G=중국어 H=일본어 I=제품설명) ── */
function parseExcel(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });

      if (rows.length < 1) {
        showUploadStatus('데이터가 없습니다.', 'err');
        return;
      }

      // 첫 행 헤더 여부 판단
      const firstRow = rows[0];
      const hasHeader = firstRow && isNaN(Number(String(firstRow[2] || '').replace(/[^0-9]/g, '') || 'NaN'));
      const dataRows = hasHeader ? rows.slice(1) : rows;

      const items = [];
      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        if (!row || row.every(v => v == null || String(v).trim() === '')) continue;

        const name      = row[0] != null ? String(row[0]).trim() : '';
        const brand     = row[1] != null ? String(row[1]).trim() : '';
        const priceRaw  = row[2] != null ? String(row[2]).trim() : '';
        const price     = priceRaw.replace(/[^0-9]/g, '');
        const promo     = row[3] != null ? String(row[3]).trim() : '';
        const saleRaw   = row[4] != null ? String(row[4]).trim() : '';
        const salePrice = saleRaw.replace(/[^0-9]/g, '');
        const nameEn    = row[5] != null ? String(row[5]).trim() : '';
        const nameZh    = row[6] != null ? String(row[6]).trim() : '';
        const nameJa    = row[7] != null ? String(row[7]).trim() : '';
        const desc      = row[8] != null ? String(row[8]).trim() : '';

        if (!price) continue;

        items.push({
          id: Date.now() + i + Math.random(),
          name: name || '상품명',
          brand,
          price,
          promo,
          salePrice,
          nameEn,
          nameZh,
          nameJa,
          desc,
        });
      }

      if (items.length === 0) {
        showUploadStatus('인식된 상품이 없습니다. C열(가격)을 확인하세요.', 'err');
        return;
      }

      state.items = [...state.items, ...items];
      showUploadStatus(`✅ ${items.length}개 상품 로드 완료!`, 'ok');
      excelDropZone.classList.add('success');
      renderAll();
    } catch (err) {
      console.error(err);
      showUploadStatus('파일을 읽을 수 없습니다.', 'err');
    }
  };
  reader.readAsArrayBuffer(file);
}

function showUploadStatus(msg, type) {
  uploadStatus.textContent = msg;
  uploadStatus.className = `upload-status ${type}`;
}

/* ── 유틸 ── */
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPrice(price) {
  return Number(price).toLocaleString('ko-KR');
}

/* ── Z자 화살표 SVG ── */
function zArrowSvg() {
  return `<svg class="z-arrow-svg" viewBox="0 0 30 26" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M2 3 H24 L6 23 H28" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M23 18 L28 23 L23 28" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

/* ── 가격 영역 HTML 생성 ── */
function buildPriceSection(item) {
  const currency = escHtml(state.currency);
  const priceColorStyle = `style="color:${escHtml(state.priceColor)}"`;

  if (item.salePrice) {
    // 행사가격: 위(원가 취소선 + 행사제품 박스), 아래(행사가격) 세로 배치
    return `
      <div class="card-price-section has-sale">
        <div class="sale-top-row">
          <div class="price-original-row" style="color: #e53935; text-decoration: line-through;">
            <span class="price-orig-sym">${currency}</span>
            <span class="price-orig-num">${formatPrice(item.price)}</span>
            <span class="price-orig-won">원</span>
          </div>
          <span class="sale-badge">행사제품</span>
        </div>
        <div class="price-sale-row" ${priceColorStyle}>
          <span class="card-currency">${currency}</span>
          <span class="card-price">${formatPrice(item.salePrice)}</span>
          <span class="card-won">원</span>
        </div>
      </div>
    `;
  } else {
    return `
      <div class="card-price-section" ${priceColorStyle}>
        <span class="card-currency">${currency}</span>
        <span class="card-price">${formatPrice(item.price)}</span>
        <span class="card-won">원</span>
      </div>
    `;
  }
}

/* ── 가격표 HTML 생성 ── */
function buildCardHTML(item, isPrint = false, withButtons = !isPrint) {
  const theme = state.theme;
  const cls   = isPrint ? 'price-card print-card' : 'price-card';

  let bgStyle = '';
  if (theme === 'custom' && state.bgImageUrl) {
    bgStyle = `style="background-image: url('${state.bgImageUrl}'); background-size: cover; background-position: center;"`;
  }

  // 인쇄 시 정확한 mm 크기 적용
  const sizeStyle = isPrint
    ? `style="width:${state.cardWidthMm}mm; height:${state.cardHeightMm}mm; ${theme === 'custom' && state.bgImageUrl ? `background-image:url('${state.bgImageUrl}');background-size:cover;background-position:center;` : ''}"`
    : bgStyle;

  const promoBadge = item.promo
    ? `<div class="card-promo">${escHtml(item.promo)}</div>`
    : '';

  const brandHtml = item.brand
    ? `<div class="card-brand" style="color:${escHtml(state.brandColor)}">${escHtml(item.brand)}</div>`
    : '';

  const copyBtn = !withButtons
    ? ''
    : `<button class="card-copy" data-id="${item.id}" title="복사">⧉</button>`;

  const deleteBtn = !withButtons
    ? ''
    : `<button class="card-delete" data-id="${item.id}" title="삭제">✕</button>`;

  const priceSection = buildPriceSection(item);

  // 상품명 영역: 다국어 양식이면 한글 밑에 영/중/일 줄 추가
  const nameColorStyle = `color:${escHtml(state.nameColor)}`;
  let nameBlock;
  if (state.template === 'multilang') {
    const subLine = (val, langCls) => val
      ? `<div class="card-name-sub ${langCls}" style="${nameColorStyle}">${escHtml(val)}</div>`
      : '';
    nameBlock = `
      <div class="card-top card-names-multi">
        ${promoBadge}
        <div class="card-name" style="${nameColorStyle}">${escHtml(item.name)}</div>
        ${subLine(item.nameEn, 'card-name-en')}
        ${subLine(item.nameZh, 'card-name-zh')}
        ${subLine(item.nameJa, 'card-name-ja')}
      </div>`;
  } else {
    nameBlock = `
      <div class="card-top">
        ${promoBadge}
        <div class="card-name" style="${nameColorStyle}">${escHtml(item.name)}</div>
      </div>`;
  }

  // 제품 설명: 상품명과 가격 사이
  const descBlock = item.desc
    ? `<div class="card-desc" style="color:${escHtml(state.descColor)}; -webkit-line-clamp:${descLines.get(String(item.id)) || 2}">${escHtml(item.desc)}</div>`
    : '';

  const editAttr = withButtons ? 'tabindex="0" title="클릭하면 수정할 수 있어요"' : '';

  return `
    <div class="${cls} theme-${escHtml(theme)}" data-id="${item.id}" ${editAttr} ${sizeStyle}>
      ${copyBtn}
      ${deleteBtn}
      <div class="card-inner">
        ${brandHtml}
        ${nameBlock}
        ${descBlock}
        ${priceSection}
      </div>
    </div>
  `;
}

/* ── 제품 설명 줄 수 맞춤 ──
   설명은 두 줄까지 보여주되, 인쇄 크기에서 가격이 밀려나면 한 줄로 줄인다.
   인쇄용 여백이 화면보다 넓으므로 화면 밖에서 인쇄 크기로 그려 보고 판단한다. */
const descLines = new Map();   // 가격표 id → 설명 줄 수 (1 또는 2)
const fitBox = document.createElement('div');
fitBox.className = 'fit-box';
fitBox.setAttribute('aria-hidden', 'true');
document.body.appendChild(fitBox);

// 설명이 있는데도 칸이 모자란 가격표의 id 목록을 돌려준다
function measureDescLines(items) {
  const targets = items.filter(i => i.desc);
  const overflowIds = new Set();
  targets.forEach(i => descLines.set(String(i.id), 2));
  if (targets.length === 0) return overflowIds;

  fitBox.innerHTML = targets.map(i => buildCardHTML(i, true)).join('');
  const rows = [...fitBox.querySelectorAll('.price-card')].map(card => ({
    id: card.dataset.id,
    inner: card.querySelector('.card-inner'),
    desc: card.querySelector('.card-desc'),
    price: card.querySelector('.card-price-section'),
  }));
  const isOver = (r) => {
    const limit = r.inner.getBoundingClientRect().bottom - parseFloat(getComputedStyle(r.inner).paddingBottom);
    return r.price.getBoundingClientRect().bottom > limit + 0.5;
  };
  const tight = rows.filter(isOver);
  tight.forEach(r => { r.desc.style.webkitLineClamp = '1'; descLines.set(r.id, 1); });
  tight.filter(isOver).forEach(r => overflowIds.add(r.id));
  fitBox.innerHTML = '';
  return overflowIds;
}

function fitDescriptions(root, items) {
  const overflowIds = measureDescLines(items);
  root.querySelectorAll('.price-card').forEach(card => {
    const desc = card.querySelector('.card-desc');
    if (desc) desc.style.webkitLineClamp = String(descLines.get(card.dataset.id) || 2);
    card.classList.toggle('desc-overflow', overflowIds.has(card.dataset.id));
  });
}

// 슬라이더를 끄는 동안 여러 번 불려도 화면 갱신마다 한 번만 계산
let fitQueued = false;
function queueFit() {
  if (fitQueued) return;
  fitQueued = true;
  requestAnimationFrame(() => {
    fitQueued = false;
    fitDescriptions(cardsGrid, state.items);
  });
}

/* ── CSS 변수 업데이트 (카드 크기 및 폰트) ── */
function updateCardSizeCss() {
  document.documentElement.style.setProperty('--card-width', state.cardWidthMm + 'mm');
  document.documentElement.style.setProperty('--card-height', state.cardHeightMm + 'mm');
  document.documentElement.style.setProperty('--name-size', state.nameSize + 'px');
  document.documentElement.style.setProperty('--brand-size', state.brandSize + 'px');
  document.documentElement.style.setProperty('--brand-name-gap', state.brandNameGap + 'px');
  document.documentElement.style.setProperty('--price-size', state.priceSize + 'px');
  document.documentElement.style.setProperty('--promo-badge-size', state.promoBadgeSize + 'px');
  document.documentElement.style.setProperty('--orig-price-size', state.origPriceSize + 'px');
  document.documentElement.style.setProperty('--sale-price-size', state.salePriceSize + 'px');
  document.documentElement.style.setProperty('--subname-size', state.subNameSize + 'px');
  document.documentElement.style.setProperty('--desc-size', state.descSize + 'px');
  document.documentElement.style.setProperty('--name-desc-gap', state.nameDescGap + 'px');
  queueFit();
}

/* ── 전체 렌더링 ── */
function renderAll() {
  updateCardSizeCss();
  $('editHint').style.display = state.items.length ? '' : 'none';

  if (state.items.length === 0) {
    emptyState.style.display       = 'flex';
    cardsPreviewWrap.style.display = 'none';
    printBtn.disabled = true;
    tagCount.textContent = '0개';
    return;
  }

  emptyState.style.display       = 'none';
  cardsPreviewWrap.style.display = 'block';
  printBtn.disabled = false;
  tagCount.textContent = `${state.items.length}개`;

  cardsGrid.innerHTML = state.items.map(item => buildCardHTML(item, false)).join('');

  // 삭제 버튼 이벤트
  cardsGrid.querySelectorAll('.card-delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      state.items = state.items.filter(i => String(i.id) !== id);
      if (state.items.length === 0) {
        uploadStatus.textContent = '';
        uploadStatus.className = 'upload-status';
        excelDropZone.classList.remove('success');
      }
      renderAll();
    });
  });

  // 복사 버튼 이벤트 (해당 카드 바로 뒤에 복제본 삽입)
  cardsGrid.querySelectorAll('.card-copy').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const idx = state.items.findIndex(i => String(i.id) === id);
      if (idx === -1) return;
      const clone = { ...state.items[idx], id: Date.now() + Math.random() };
      state.items.splice(idx + 1, 0, clone);
      renderAll();
    });
  });
}

/* ── 인쇄 ── */
function buildPrintPages() {
  let perPage = state.perPage;

  if (perPage === 'auto') {
    // 자동 채우기: 한 페이지(A4)에 들어갈 수 있는 개수를 카드 크기(mm)에 기반하여 동적으로 계산
    // A4 세로 297mm, 패딩 상하 24mm (가용 영역 약 273mm)
    // A4 가로 210mm, 패딩 좌우 20mm (가용 영역 약 190mm)
    const rows = Math.floor(273 / state.cardHeightMm);
    const cols = Math.floor(190 / state.cardWidthMm);
    perPage = Math.max(1, rows * cols);
  }

  const pages = [];
  for (let i = 0; i < state.items.length; i += perPage) {
    const chunk = state.items.slice(i, i + perPage);
    const tagsHtml = chunk.map(item => buildCardHTML(item, true)).join('');
    pages.push(`
      <div class="print-page fixed-page">
        <div class="print-grid">
          ${tagsHtml}
        </div>
      </div>
    `);
  }
  return pages.join('');
}

function doPrint() {
  measureDescLines(state.items);
  printArea.innerHTML = buildPrintPages();
  setTimeout(() => window.print(), 100);
}

/* ── 엑셀 템플릿 다운로드 ── */
function downloadTemplate() {
  if (typeof XLSX === 'undefined') {
    alert('엑셀 기능을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.');
    return;
  }
  const ws = XLSX.utils.aoa_to_sheet([
    ['상품명(한글)', '브랜드명', '가격', '할인문구', '행사가격', '영문상품명', '중국어상품명', '일본어상품명', '제품설명'],
    ['반달이 가방걸이', '골든베어상사', '10000', '이번주 특가', '', 'Bandal Bag Hanger', '半月熊包挂钩', 'バンダルバッグハンガー', '가방을 바닥에 두지 않는 휴대용 걸이'],
    ['해태 허니버터칩', '해태제과', '1500', '', '1200', 'Honey Butter Chip', '蜂蜜黄油薯片', 'ハニーバターチップ', ''],
    ['오징어 스낵', '농심', '1000', '2개 1500원', '', 'Squid Snack', '鱿鱼零食', 'イカスナック', ''],
    ['초코파이', '오리온', '3500', '행사상품', '2500', 'Choco Pie', '巧克力派', 'チョコパイ', ''],
  ]);
  ws['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 9 }, { wch: 16 }, { wch: 10 }, { wch: 20 }, { wch: 16 }, { wch: 22 }, { wch: 34 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '가격표 데이터');
  XLSX.writeFile(wb, '쇼카드_템플릿.xlsx');
}

/* ── 단일 입력 추가 ── */
function addSingleItem() {
  const name      = $('singleName').value.trim();
  const brand     = $('singleBrand').value.trim();
  const price     = $('singlePrice').value.trim().replace(/[^0-9]/g, '');
  const promo     = $('singlePromo').value.trim();
  const salePrice = $('singleSalePrice').value.trim().replace(/[^0-9]/g, '');
  const nameEn    = $('singleNameEn').value.trim();
  const nameZh    = $('singleNameZh').value.trim();
  const nameJa    = $('singleNameJa').value.trim();
  const desc      = $('singleDesc').value.trim();

  if (!name || !price) {
    if (!name) { const el = $('singleName'); el.style.borderColor = '#ff6b6b'; el.focus(); setTimeout(() => { el.style.borderColor = ''; }, 2000); }
    if (!price) { const el = $('singlePrice'); el.style.borderColor = '#ff6b6b'; el.focus(); setTimeout(() => { el.style.borderColor = ''; }, 2000); }
    return;
  }

  state.items.push({
    id: Date.now() + Math.random(),
    name, brand, price, promo, salePrice, nameEn, nameZh, nameJa, desc,
  });

  ['singleName', 'singleBrand', 'singlePrice', 'singlePromo', 'singleSalePrice',
   'singleNameEn', 'singleNameZh', 'singleNameJa', 'singleDesc']
    .forEach(id => { $(id).value = ''; });
  $('singleName').focus();

  renderAll();
}

/* ═══════════════════════════════════════
   가격표 클릭 → 수정 창
═══════════════════════════════════════ */
const editDialog = $('editDialog');
const EDIT_FIELDS = {
  name: 'editName', brand: 'editBrand', desc: 'editDesc', price: 'editPrice',
  salePrice: 'editSalePrice', promo: 'editPromo',
  nameEn: 'editNameEn', nameZh: 'editNameZh', nameJa: 'editNameJa',
};
let editingId = null;

function readEditForm() {
  const out = {};
  for (const [key, id] of Object.entries(EDIT_FIELDS)) out[key] = $(id).value.trim();
  out.price     = out.price.replace(/[^0-9]/g, '');
  out.salePrice = out.salePrice.replace(/[^0-9]/g, '');
  return out;
}

function renderEditPreview() {
  const draft = { ...readEditForm(), id: 'edit-draft' };
  $('editPreview').innerHTML = buildCardHTML(draft, false, false);
  fitDescriptions($('editPreview'), [draft]);
}

function openEdit(id) {
  const item = state.items.find(i => String(i.id) === id);
  if (!item) return;
  editingId = id;
  for (const [key, fieldId] of Object.entries(EDIT_FIELDS)) {
    $(fieldId).value = item[key] || '';
    $(fieldId).classList.remove('invalid');
  }
  $('editMultilang').style.display = state.template === 'multilang' ? 'flex' : 'none';
  editDialog.showModal();
  renderEditPreview();
}

function saveEdit() {
  const values = readEditForm();
  $('editName').classList.toggle('invalid', !values.name);
  $('editPrice').classList.toggle('invalid', !values.price);
  if (!values.name)  { $('editName').focus();  return; }
  if (!values.price) { $('editPrice').focus(); return; }

  const item = state.items.find(i => String(i.id) === editingId);
  if (item) Object.assign(item, values);
  editDialog.close();
  renderAll();
}

cardsGrid.addEventListener('click', (e) => {
  const card = e.target.closest('.price-card');
  if (card) openEdit(card.dataset.id);
});
cardsGrid.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.classList.contains('price-card')) {
    e.preventDefault();
    openEdit(e.target.dataset.id);
  }
});
$('editForm').addEventListener('input', renderEditPreview);
$('editForm').addEventListener('submit', (e) => { e.preventDefault(); saveEdit(); });
$('editCancelBtn').addEventListener('click', () => editDialog.close());

/* ═══════════════════════════════════════
   저장 / 불러오기 (브라우저 보관 + 파일 입출력)
═══════════════════════════════════════ */
const SAVE_KEY = 'showcard_saves_v1';

function getSaves() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'); }
  catch (e) { return []; }
}
function setSaves(arr) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(arr)); }
  catch (e) { alert('브라우저 저장공간에 쓸 수 없습니다. (시크릿 모드 등)'); }
}
function refreshSaveList() {
  const saves = getSaves();
  const sel = $('saveSlotSelect');
  sel.innerHTML = saves.length
    ? saves.map((s, i) => `<option value="${i}">${escHtml(s.name)} · ${s.items.length}개</option>`).join('')
    : '<option value="">저장된 목록 없음</option>';
  const has = saves.length > 0;
  $('loadSaveBtn').disabled = !has;
  $('deleteSaveBtn').disabled = !has;
}

// 불러온 데이터(저장 슬롯/파일 공통)를 상태에 반영
function applyLoadedData(data) {
  state.items = (data.items || []).map(it => ({ ...it, id: Date.now() + Math.random() }));
  // 양식을 고정해 두었으면 불러온 목록의 양식으로 바꾸지 않는다
  if (!('template' in getPins()) && (data.template === 'basic' || data.template === 'multilang')) {
    state.template = data.template;
    templateSelect.value = data.template;
    applyTemplateUI();
  }
  renderAll();
}

function saveCurrent() {
  if (state.items.length === 0) { alert('저장할 가격표가 없습니다.'); return; }
  const name = prompt('저장할 이름을 입력하세요', new Date().toLocaleString('ko-KR'));
  if (name == null) return;
  const saves = getSaves();
  saves.unshift({
    name: (name.trim() || '이름없음'),
    template: state.template,
    items: state.items,
    savedAt: Date.now(),
  });
  setSaves(saves);
  refreshSaveList();
}

function loadSave() {
  const saves = getSaves();
  const slot = saves[Number($('saveSlotSelect').value)];
  if (!slot) return;
  if (state.items.length && !confirm(`현재 목록을 「${slot.name}」(으)로 교체할까요?`)) return;
  applyLoadedData(slot);
}

function deleteSave() {
  const saves = getSaves();
  const idx = Number($('saveSlotSelect').value);
  const slot = saves[idx];
  if (!slot) return;
  if (!confirm(`저장된 「${slot.name}」을(를) 삭제할까요?`)) return;
  saves.splice(idx, 1);
  setSaves(saves);
  refreshSaveList();
}

function exportFile() {
  if (state.items.length === 0) { alert('내보낼 가격표가 없습니다.'); return; }
  const data = { app: 'showcard', version: 1, template: state.template, items: state.items, exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `쇼카드_${stamp}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data.items)) throw new Error('형식 오류');
      if (state.items.length && !confirm('현재 목록을 파일 내용으로 교체할까요?')) return;
      applyLoadedData(data);
    } catch (err) {
      alert('파일을 읽을 수 없습니다. 올바른 쇼카드 JSON 파일인지 확인하세요.');
    }
  };
  reader.readAsText(file);
}

/* ═══════════════════════════════════════
   이벤트 바인딩
═══════════════════════════════════════ */

// 엑셀 업로드
excelInput.addEventListener('change', (e) => {
  if (e.target.files[0]) parseExcel(e.target.files[0]);
  e.target.value = '';   // 고친 엑셀을 같은 이름으로 다시 골라도 변경 이벤트가 나도록 비운다
});

// 드래그 앤 드롭
excelDropZone.addEventListener('dragover', (e) => { e.preventDefault(); excelDropZone.classList.add('drag-over'); });
excelDropZone.addEventListener('dragleave', () => excelDropZone.classList.remove('drag-over'));
excelDropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  excelDropZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) parseExcel(file);
});
excelDropZone.addEventListener('click', (e) => {
  if (e.target.tagName !== 'BUTTON') excelInput.click();
});

// 테마 선택
document.querySelectorAll('input[name="theme"]').forEach(radio => {
  radio.addEventListener('change', (e) => {
    state.theme = e.target.value;
    customBgZone.style.display = state.theme === 'custom' ? 'flex' : 'none';
    renderAll();
  });
});

// 배경 이미지 업로드
bgImageInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  state.bgImageUrl = url;
  bgFilename.textContent = file.name;
  bgCustomThumb.style.backgroundImage = `url('${url}')`;
  bgCustomThumb.style.backgroundSize  = 'cover';
  bgCustomThumb.style.backgroundPosition = 'center';
  bgCustomThumb.innerHTML = '<span class="prev-emoji" style="text-shadow:0 1px 3px rgba(0,0,0,.8)">🖼️</span><span class="theme-label">내 이미지</span>';
  renderAll();
});

clearBgBtn.addEventListener('click', () => {
  state.bgImageUrl = null;
  bgFilename.textContent = '선택된 파일 없음';
  bgImageInput.value = '';
  bgCustomThumb.style.backgroundImage = '';
  bgCustomThumb.innerHTML = '<span class="prev-emoji">🖼️</span><span class="theme-label">내 이미지</span>';
  renderAll();
});

// 양식(템플릿) 변경 → 다국어 입력칸·번역명 슬라이더 표시 토글
function applyTemplateUI() {
  const isMulti = state.template === 'multilang';
  multilangFields.style.display = isMulti ? 'flex' : 'none';
  subNameSizeRow.style.display  = isMulti ? 'flex' : 'none';
}
templateSelect.addEventListener('change', (e) => {
  state.template = e.target.value;
  applyTemplateUI();
  renderAll();
});

// 설정 변경
colsSelect.addEventListener('change', (e) => { state.cols = Number(e.target.value); renderAll(); });
currencySelect.addEventListener('change', (e) => { state.currency = e.target.value; renderAll(); });
brandColorPicker.addEventListener('input', (e) => { state.brandColor = e.target.value; renderAll(); });
descColorPicker.addEventListener('input', (e) => { state.descColor = e.target.value; renderAll(); });
perPageSelect.addEventListener('change', (e) => { 
  const val = e.target.value;
  state.perPage = val === 'auto' ? 'auto' : Number(val); 
});

// 카드 크기 변경
cardWidthInput.addEventListener('change', (e) => {
  state.cardWidthMm = Math.max(50, Math.min(200, Number(e.target.value) || 95));
  e.target.value = state.cardWidthMm;
  renderAll();
});
cardHeightInput.addEventListener('change', (e) => {
  state.cardHeightMm = Math.max(15, Math.min(150, Number(e.target.value) || 35));
  e.target.value = state.cardHeightMm;
  renderAll();
});

// 인쇄
printBtn.addEventListener('click', doPrint);
downloadBtn.addEventListener('click', downloadTemplate);

// 전체 삭제
clearAllBtn.addEventListener('click', () => {
  if (state.items.length === 0) return;
  if (confirm(`가격표 ${state.items.length}개를 모두 삭제할까요?`)) {
    state.items = [];
    uploadStatus.textContent = '';
    uploadStatus.className = 'upload-status';
    excelDropZone.classList.remove('success');
    renderAll();
  }
});

// 단일 추가
addSingleBtn.addEventListener('click', addSingleItem);
$('singlePrice').addEventListener('keydown', (e) => { if (e.key === 'Enter') addSingleItem(); });
$('singleSalePrice').addEventListener('keydown', (e) => { if (e.key === 'Enter') addSingleItem(); });

// 폰트 및 간격 크기 변경 (값 표시 업데이트 포함)
nameSizeInput.addEventListener('input', (e) => { 
  state.nameSize = Number(e.target.value); 
  $('nameSizeVal').textContent = state.nameSize;
  updateCardSizeCss(); 
});
brandSizeInput.addEventListener('input', (e) => { 
  state.brandSize = Number(e.target.value); 
  $('brandSizeVal').textContent = state.brandSize;
  updateCardSizeCss(); 
});
brandNameGapInput.addEventListener('input', (e) => { 
  state.brandNameGap = Number(e.target.value); 
  $('brandNameGapVal').textContent = state.brandNameGap;
  updateCardSizeCss(); 
});
priceSizeInput.addEventListener('input', (e) => { 
  state.priceSize = Number(e.target.value); 
  $('priceSizeVal').textContent = state.priceSize;
  updateCardSizeCss(); 
});
promoBadgeSizeInput.addEventListener('input', (e) => { 
  state.promoBadgeSize = Number(e.target.value); 
  $('promoBadgeSizeVal').textContent = state.promoBadgeSize;
  updateCardSizeCss(); 
});
origPriceSizeInput.addEventListener('input', (e) => { 
  state.origPriceSize = Number(e.target.value); 
  $('origPriceSizeVal').textContent = state.origPriceSize;
  updateCardSizeCss(); 
});
salePriceSizeInput.addEventListener('input', (e) => {
  state.salePriceSize = Number(e.target.value);
  $('salePriceSizeVal').textContent = state.salePriceSize;
  updateCardSizeCss();
});
subNameSizeInput.addEventListener('input', (e) => {
  state.subNameSize = Number(e.target.value);
  $('subNameSizeVal').textContent = state.subNameSize;
  updateCardSizeCss();
});

descSizeInput.addEventListener('input', (e) => {
  state.descSize = Number(e.target.value);
  $('descSizeVal').textContent = state.descSize;
  updateCardSizeCss();
});
nameDescGapInput.addEventListener('input', (e) => {
  state.nameDescGap = Number(e.target.value);
  $('nameDescGapVal').textContent = state.nameDescGap;
  updateCardSizeCss();
});

// 저장 / 불러오기
$('saveCurrentBtn').addEventListener('click', saveCurrent);
$('loadSaveBtn').addEventListener('click', loadSave);
$('deleteSaveBtn').addEventListener('click', deleteSave);
$('exportFileBtn').addEventListener('click', exportFile);
$('importFileInput').addEventListener('change', (e) => {
  if (e.target.files[0]) importFile(e.target.files[0]);
  e.target.value = '';
});

// 초기 렌더링
nameColorPicker.addEventListener('input', (e) => { state.nameColor = e.target.value; renderAll(); });
priceColorPicker.addEventListener('input', (e) => { state.priceColor = e.target.value; renderAll(); });

/* ═══════════════════════════════════════
   레이아웃 값 고정 (체크하면 잠그고 브라우저에 보관)
═══════════════════════════════════════ */
const PIN_KEY = 'showcard_pins_v1';
const PIN_CONTROLS = {
  template: templateSelect,
  cols: colsSelect,
  currency: currencySelect,
  nameColor: nameColorPicker,
  descColor: descColorPicker,
  brandColor: brandColorPicker,
  priceColor: priceColorPicker,
  perPage: perPageSelect,
  cardWidth: cardWidthInput,
  cardHeight: cardHeightInput,
  nameSize: nameSizeInput,
  subNameSize: subNameSizeInput,
  descSize: descSizeInput,
  nameDescGap: nameDescGapInput,
  brandSize: brandSizeInput,
  brandNameGap: brandNameGapInput,
  priceSize: priceSizeInput,
  promoBadgeSize: promoBadgeSizeInput,
  origPriceSize: origPriceSizeInput,
  salePriceSize: salePriceSizeInput,
};

function getPins() {
  try {
    const pins = JSON.parse(localStorage.getItem(PIN_KEY) || '{}');
    return pins && typeof pins === 'object' ? pins : {};
  } catch (e) { return {}; }
}
function setPins(pins) {
  try { localStorage.setItem(PIN_KEY, JSON.stringify(pins)); return true; }
  catch (e) { alert('브라우저 저장공간에 쓸 수 없어 고정할 수 없습니다. (시크릿 모드 등)'); return false; }
}

function showPinned(control, checkbox, pinned) {
  checkbox.checked = pinned;
  control.disabled = pinned;
  control.closest('.setting-row').querySelectorAll('.step-btn').forEach(btn => { btn.disabled = pinned; });
  control.closest('.setting-row').classList.toggle('pinned', pinned);
}

function initPins() {
  const pins = getPins();
  for (const [key, control] of Object.entries(PIN_CONTROLS)) {
    const row = control.closest('.setting-row');
    const name = row.querySelector('.setting-label').textContent;
    const label = document.createElement('label');
    label.className = 'pin-check';
    label.innerHTML = '<input type="checkbox" autocomplete="off" />고정';
    row.appendChild(label);

    const checkbox = label.firstChild;
    checkbox.setAttribute('aria-label', `${name} 고정`);
    checkbox.addEventListener('change', () => {
      const current = getPins();
      if (checkbox.checked) current[key] = control.value;
      else delete current[key];
      const saved = setPins(current);
      showPinned(control, checkbox, saved ? checkbox.checked : !checkbox.checked);
    });

    if (key in pins) {
      control.value = pins[key];
      // 기존 변경 처리를 그대로 태워 화면과 상태를 함께 맞춘다
      control.dispatchEvent(new Event('input'));
      control.dispatchEvent(new Event('change'));
      showPinned(control, checkbox, true);
    }
  }
}

/* ═══════════════════════════════════════
   크기, 간격 미세조정 버튼 (− +)
   한 번 누르면 한 칸, 누르고 있으면 계속 바뀐다
═══════════════════════════════════════ */
const FINE_STEP = 0.5;

function nudge(control, dir) {
  const next = Math.min(Number(control.max), Math.max(Number(control.min), Number(control.value) + dir * FINE_STEP));
  if (next === Number(control.value)) return;
  control.value = next;
  // 슬라이더는 input, 숫자 칸은 change로 반영되므로 둘 다 알린다
  control.dispatchEvent(new Event('input'));
  control.dispatchEvent(new Event('change'));
}

function makeStepButton(control, dir, name) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'step-btn';
  btn.textContent = dir < 0 ? '−' : '+';
  btn.setAttribute('aria-label', `${name} ${dir < 0 ? '줄이기' : '늘리기'}`);

  let timer = null;
  let repeated = false;
  const stop = () => { clearTimeout(timer); timer = null; };
  const repeat = () => {
    if (btn.disabled) return;
    repeated = true;
    nudge(control, dir);
    timer = setTimeout(repeat, 80);
  };
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    stop();
    repeated = false;
    timer = setTimeout(repeat, 400);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(type => btn.addEventListener(type, stop));
  window.addEventListener('blur', stop);
  btn.addEventListener('click', () => {
    if (!repeated) nudge(control, dir);   // 길게 누른 뒤 손을 뗄 때 한 칸 더 가지 않게 한다
    repeated = false;
  });
  return btn;
}

function initStepButtons() {
  document.querySelectorAll('.setting-slider, .setting-input-num').forEach(control => {
    const row = control.closest('.setting-row');
    const name = row.querySelector('.setting-label').textContent;
    const valueEl = row.querySelector('.slider-val') || control;
    control.step = FINE_STEP;
    valueEl.before(makeStepButton(control, -1, name));
    valueEl.after(makeStepButton(control, 1, name));
  });
}

applyTemplateUI();
refreshSaveList();
initStepButtons();
initPins();
renderAll();
// 웹폰트가 늦게 뜨면 글자 폭이 달라지므로 설명 줄 수를 다시 맞춘다
if (document.fonts) document.fonts.addEventListener('loadingdone', queueFit);
