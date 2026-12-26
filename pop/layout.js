/**
 * 매장 POP 그리기 - layout.js
 * POP 내용(글자, 사진, 색)을 받아 A4 크기 SVG 그림으로 바꾼다. 단위는 모두 mm.
 * 화면 미리보기와 인쇄가 같은 그림을 쓰므로 보이는 그대로 나온다.
 */
(function (root) {
  const ICONS = (typeof module !== 'undefined' && module.exports) ? require('./icons.js') : root.PopIcons;

  const QR = (typeof module !== 'undefined' && module.exports) ? require('./qrcode.js') : root.qrcode;

  const STORES = {
    homecc: { name: '홈씨씨', color: '#CC6A45' },
    dobong: { name: '도봉점', color: '#14702F' },
  };
  const RED = '#D7141A';
  const INK = '#1A1A1A';
  const WHITE = '#FFFFFF';

  // 글자 높이 비율 (Pretendard 기준): 한글 위, 한글 아래, 숫자 위
  const UP = 0.81;
  const DOWN = 0.09;
  const NUM = 0.717;

  /* ── 작은 도구 ── */
  const esc = (s) => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const n2 = (v) => String(Math.round(v * 100) / 100);
  const digits = (v) => String(v == null ? '' : v).replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
  const won = (v) => Number(v).toLocaleString('ko-KR');

  function discountRate(price, sale) {
    const p = Number(digits(price)), s = Number(digits(sale));
    if (!p || !s || s >= p) return 0;
    return Math.floor((p - s) / p * 100);   // 할인율은 부풀리지 않게 내림
  }

  /* ── 그리기 판 ── */
  function createBoard(W, H, measure, uid) {
    const out = [];
    const warn = [];
    let clipNo = 0;

    const width = (str, weight, ls) => measure(str, weight) + (ls || 0) * [...str].length;

    // 한 문단을 정해진 폭(글자 크기 1 기준)에 맞게 줄로 나눈다
    function wrapWords(words, limit, weight, ls) {
      const lines = [];
      let cur = '';
      for (const w of words) {
        const next = cur ? cur + ' ' + w : w;
        if (!cur || width(next, weight, ls) <= limit) cur = next;
        else { lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
      return lines;
    }
    // 띄어쓰기로 안 나뉘는 긴 낱말은 글자 단위로 쪼갠다
    function chopWords(words, limit, weight, ls) {
      return words.flatMap((w) => {
        if (width(w, weight, ls) <= limit) return [w];
        const parts = [];
        let cur = '';
        for (const ch of w) {
          if (cur && width(cur + ch, weight, ls) > limit) { parts.push(cur); cur = ch; } else cur += ch;
        }
        parts.push(cur);
        return parts;
      });
    }
    // 줄 길이가 고르게 되도록 같은 줄 수 안에서 폭을 줄여 본다
    function balance(words, limit, count, weight, ls) {
      let lo = limit * 0.4, hi = limit;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        const got = wrapWords(words, mid, weight, ls);
        if (got.length <= count && got.every((l) => width(l, weight, ls) <= mid)) hi = mid; else lo = mid;
      }
      return wrapWords(words, hi, weight, ls);
    }

    /**
     * 글을 칸에 맞춘다. 가장 큰 글씨부터 줄여 가며 들어가는 크기를 찾는다.
     * 가장 작은 글씨로도 안 들어가면 over=true 와 함께 들어가는 만큼만 돌려준다.
     */
    function fit(text, o) {
      const weight = o.weight || 900, ls = o.ls == null ? -0.02 : o.ls, lh = o.lh || 1.18;
      const paras = String(text || '').split('\n').map((p) => p.trim().replace(/\s+/g, ' ')).filter(Boolean);
      if (!paras.length) return { lines: [], size: 0, h: 0, over: false, weight, ls, lh };
      const heightOf = (count, size) => size * (UP + DOWN + (count - 1) * lh);
      const layAt = (size, chop) => {
        const limit = o.w / size;
        const lines = [];
        paras.forEach((p, pi) => {
          let words = p.split(' ');
          if (chop) words = chopWords(words, limit, weight, ls);
          let got = wrapWords(words, limit, weight, ls);
          if (got.length > 1) got = balance(words, limit, got.length, weight, ls);
          got.forEach((t) => lines.push({ t, p: pi }));
        });
        return lines;
      };
      const fits = (lines, size) => lines.length <= o.lines
        && heightOf(lines.length, size) <= o.h + 0.01
        && lines.every((l) => width(l.t, weight, ls) * size <= o.w + 0.01);

      let best = null;
      for (let size = o.max; size >= o.min - 0.001; size -= 0.25) {
        const lines = layAt(size, false);
        if (fits(lines, size)) { best = { lines, size }; break; }
      }
      // 사용자가 나눈 줄 그대로 써도 글씨가 많이 작아지지 않으면 더 나누지 않는다
      if (best && best.lines.length > paras.length && paras.length <= o.lines) {
        const asIs = Math.min(o.max, o.h / (UP + DOWN + (paras.length - 1) * lh), ...paras.map((t) => o.w / width(t, weight, ls)));
        if (asIs >= Math.max(o.min, best.size * (o.keep || 0.78))) best = { lines: paras.map((t, i) => ({ t, p: i })), size: asIs };
      }
      let over = false;
      if (!best) {
        let lines = layAt(o.min, true);
        const room = Math.max(1, Math.min(o.lines, Math.floor((o.h / o.min - UP - DOWN) / lh + 1.001)));
        if (lines.length > room) {
          over = true;
          lines = lines.slice(0, room);
          const last = lines[room - 1];
          let t = last.t;
          while (t && width(t + '…', weight, ls) * o.min > o.w) t = [...t].slice(0, -1).join('');
          lines[room - 1] = { t: t + '…', p: last.p };
        }
        best = { lines, size: o.min };
      }
      if (over && o.name) warn.push({ f: o.f, msg: `${o.name} 글이 길어서 다 들어가지 않아요. 조금 줄여 주세요.` });
      return { ...best, h: heightOf(best.lines.length, best.size), over, weight, ls, lh };
    }

    // 강조할 낱말만 다른 색으로
    function paint(t, point, pointColor) {
      if (!point || !t.includes(point)) return esc(t);
      return t.split(point).map(esc).join(`<tspan fill="${pointColor}">${esc(point)}</tspan>`);
    }

    const api = {
      W, H, warn, width, fit,
      raw: (s) => out.push(s),
      rect: (x, y, w, h, fill, rx) => out.push(`<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" fill="${fill}"${rx ? ` rx="${n2(rx)}"` : ''}/>`),
      line: (x1, y1, x2, y2, color, sw) => out.push(`<line x1="${n2(x1)}" y1="${n2(y1)}" x2="${n2(x2)}" y2="${n2(y2)}" stroke="${color}" stroke-width="${n2(sw)}"/>`),
      text(x, base, t, size, o) {
        const ls = o.ls == null ? -0.02 : o.ls;
        out.push(`<text x="${n2(x)}" y="${n2(base)}" font-size="${n2(size)}" font-weight="${o.weight || 900}" letter-spacing="${n2(ls * size)}" text-anchor="${o.anchor || 'middle'}" fill="${o.fill}"${o.f ? ` data-f="${o.f}"` : ''}>${paint(t, o.point, o.pointColor)}</text>`);
      },
      // fit() 결과를 위에서부터 그린다
      block(x, top, r, o) {
        r.lines.forEach((l, i) => api.text(x, top + r.size * (UP + i * r.lh), l.t, r.size, { ...o, weight: r.weight, ls: r.ls }));
        return top + r.h;
      },
      icon(key, cx, cy, size, color) {
        const ic = ICONS[key];
        if (ic) out.push(`<path d="${ic.d}" fill="${color}" transform="translate(${n2(cx - size / 2)} ${n2(cy - size / 2)}) scale(${(size / 24).toFixed(4)})"/>`);
      },
      image(src, x, y, w, h, o) {
        const zoom = Math.max(1, (o && o.zoom || 100) / 100);
        const id = `clip-${uid}-${++clipNo}`;
        const zw = w * zoom, zh = h * zoom;
        const rx = o && o.round ? Math.min(8, h / 6) : 0;
        out.push(`<clipPath id="${id}"><rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="${n2(rx)}"/></clipPath>`
          + `<g clip-path="url(#${id})"${o && o.f ? ` data-f="${o.f}"` : ''}><image href="${esc(src)}" x="${n2(x - (zw - w) / 2)}" y="${n2(y - (zh - h) / 2)}" width="${n2(zw)}" height="${n2(zh)}" preserveAspectRatio="xMidYMid ${o && o.fill ? 'slice' : 'meet'}"/></g>`);
      },
      // 가격: 큰 숫자 + 작은 "원"
      priceWidth: (v) => width(won(v), 900, -0.03) + 0.05 + 0.5 * 0.864,
      price(cx, base, v, size, fill, f, anchor) {
        const total = api.priceWidth(v) * size;
        const x = anchor === 'end' ? cx - total : cx - total / 2;
        const nw = width(won(v), 900, -0.03) * size;
        api.text(x, base, won(v), size, { fill, f, anchor: 'start', ls: -0.03 });
        api.text(x + nw + 0.05 * size, base, '원', size * 0.5, { fill, f, anchor: 'start', ls: 0 });
        return { x, w: total };
      },
    };
    api.svg = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Pretendard, 'Malgun Gothic', 'Noto Sans KR', sans-serif">${out.join('')}</svg>`;
    return api;
  }

  /* ── 여러 틀이 같이 쓰는 조각 ── */

  // 맨 위 로고 그림이나 브랜드 글자. 차지한 높이를 돌려준다
  function brandHeight(p, h) { return p.logo || String(p.brand || '').trim() ? h : 0; }
  function drawBrand(b, p, top, h, color) {
    if (p.logo) b.image(p.logo, 55, top, b.W - 110, h, { f: 'logo' });
    else if (String(p.brand || '').trim()) {
      const r = b.fit(p.brand, { w: 150, h, max: h * 0.8, min: 4, lines: 1, f: 'brand', name: '브랜드' });
      b.block(b.W / 2, top + (h - r.h) / 2, r, { fill: color, f: 'brand' });
    }
  }

  function drawPhoto(b, p, x, y, w, h) {
    if (h < 30) b.warn.push({ f: 'photo', msg: '글이 많아서 사진이 작아졌어요. 글을 줄이면 사진이 커져요.' });
    h = Math.max(h, 12);
    if (p.photo) {
      if (p.photoFill) b.image(p.photo, x, y, w, h, { f: 'photo', fill: true, round: true, zoom: p.photoZoom });
      else b.image(p.photo, x, y, w, h, { f: 'photo', zoom: p.photoZoom });
      return;
    }
    // 아직 사진이 없을 때 자리 표시
    const pw = Math.min(w, h * 1.45), px = x + (w - pw) / 2;
    b.raw(`<g data-f="photo"><rect x="${n2(px)}" y="${n2(y)}" width="${n2(pw)}" height="${n2(h)}" rx="${n2(Math.min(9, h / 6))}" fill="#F0F0EE"/>`
      + `<text x="${n2(b.W / 2)}" y="${n2(y + h / 2 + 2.6)}" font-size="${n2(Math.min(7.5, h / 6))}" font-weight="700" text-anchor="middle" fill="#8A8A86">제품 사진 자리</text></g>`);
    b.warn.push({ f: 'photo', kind: 'photo', msg: '사진이 아직 없어요. 사진을 고르거나 "사진 없이 크게"를 체크하세요.' });
  }

  // 사진 비율을 알면 사진 크기에 꼭 맞는 칸을 만들어 모서리를 둥글린다
  function drawFramed(b, p, x, y, w, h) {
    if (!p.photo || p.photoFill || !p.photoRatio || h < 30) { drawPhoto(b, p, x, y, w, h); return; }
    const fw = Math.min(w, h * p.photoRatio), fh = fw / p.photoRatio;
    b.image(p.photo, x + (w - fw) / 2, y + (h - fh) / 2, fw, fh, { f: 'photo', fill: true, round: true, zoom: p.photoZoom });
  }

  function infoFit(b, p, w, h) {
    return b.fit(p.info, { w, h: h || 11, max: 4.6, min: 3.2, lines: 2, weight: 700, ls: -0.01, lh: 1.3, f: 'info', name: '맨 아래 작은 글' });
  }

  /* ── 1. 특가형 ── */
  function drawSale(b, p, c) {
    const { W, H } = b, cx = W / 2;
    const price = digits(p.price), sale = digits(p.salePrice);
    const rate = discountRate(price, sale);
    if (price && sale && Number(sale) >= Number(price)) b.warn.push({ f: 'salePrice', msg: '판매가가 정가보다 낮지 않아서 할인율을 뺐어요. 두 가격을 확인하세요.' });
    const main = sale || price;
    if (price && !sale) b.warn.push({ f: 'salePrice', msg: '판매가가 비어 있어서 정가만 크게 나와요.' });
    if (!main) b.warn.push({ f: 'salePrice', msg: '판매가를 적어 주세요.' });

    // 위쪽 색 띠
    const kick = b.fit(p.kicker, { w: 180, h: 32, max: 28, min: 9, lines: 1, f: 'kicker', name: '행사 문구' });
    const bandH = kick.lines.length ? 46 : 14;
    b.rect(0, 0, W, bandH, c);
    b.block(cx, (bandH - kick.h) / 2, kick, { fill: WHITE, f: 'kicker' });

    // 아래에서부터: 작은 글, 큰 판매가, 정가
    const info = infoFit(b, p, 186);
    let y = H - 10;
    if (info.lines.length) { b.block(cx, y - info.h, info, { fill: '#444444', f: 'info' }); y -= info.h; } else y += 4;
    if (main) {
      const size = Math.min(p.noPhoto ? 58 : 52, 182 / b.priceWidth(main));
      y -= size * 0.21 + 3;   // 쉼표가 아래로 내려오는 만큼 띄운다
      b.price(cx, y, main, size, c, sale ? 'salePrice' : 'price');
      y -= size * NUM + 8;
    }
    if (rate) {
      const s = 13.5, label = '정가 ';
      const t = `${won(price)}원`;
      const lw = b.width(label, 700, -0.02) * s, tw = b.width(t, 700, -0.02) * s;
      const x = cx - (lw + tw) / 2;
      b.text(x, y, label.trim(), s, { fill: '#444444', weight: 700, anchor: 'start', f: 'price' });
      b.text(x + lw, y, t, s, { fill: '#444444', weight: 700, anchor: 'start', f: 'price' });
      b.line(x + lw - 1.5, y - s * 0.34, x + lw + tw + 1, y - s * 0.34, c, 1.5);
    } else if (main) {
      b.text(cx, y, '판매가', 12, { fill: '#444444', weight: 700 });
    }
    const bottom = y - 13.5 * UP - 6;

    const brandH = brandHeight(p, 12);
    if (!p.noPhoto) {
      let top = bandH + 8;
      if (brandH) { drawBrand(b, p, top, brandH, c); top += brandH + 5; }
      const name = b.fit(p.name, { w: 188, h: 52, max: 27, min: 10, lines: 2, f: 'name', name: '상품명' });
      top = b.block(cx, top, name, { fill: INK, f: 'name' });
      const sub = b.fit(p.sub, { w: 180, h: 20, max: 9.5, min: 5.5, lines: 2, weight: 700, lh: 1.3, f: 'sub', name: '한 줄 설명' });
      if (sub.lines.length) top = b.block(cx, top + 4, sub, { fill: '#444444', f: 'sub' });
      top += 6;
      drawPhoto(b, p, 14, top, W - 28, bottom - top);
      if (rate) {
        const r = 24, bx = W - 11 - r, by = Math.min(top + r - 1, bottom - r);
        b.raw(`<circle cx="${n2(bx)}" cy="${n2(by)}" r="${r}" fill="${c}" stroke="#FFFFFF" stroke-width="2.4"/>`);
        b.text(bx, by + 3.4, `${rate}%`, 18, { fill: WHITE, ls: -0.04 });
        b.text(bx, by + 14, '할인', 10, { fill: WHITE });
      }
    } else {
      const sub = b.fit(p.sub, { w: 180, h: 28, max: 12, min: 6, lines: 2, weight: 700, lh: 1.3, f: 'sub', name: '한 줄 설명' });
      const pillH = rate ? 28 : 0;
      const fixed = (brandH ? brandH + 8 : 0) + (sub.h ? sub.h + 7 : 0) + (pillH ? pillH + 12 : 0);
      const name = b.fit(p.name, { w: 188, h: bottom - bandH - fixed - 14, max: 46, min: 12, lines: 3, f: 'name', name: '상품명' });
      let top = bandH + (bottom - bandH - fixed - name.h) / 2;
      if (brandH) { drawBrand(b, p, top, brandH, c); top += brandH + 8; }
      top = b.block(cx, top, name, { fill: INK, f: 'name' });
      if (sub.lines.length) top = b.block(cx, top + 7, sub, { fill: '#444444', f: 'sub' });
      if (rate) {
        const t = `${rate}% 할인`, s = 21, pw = b.width(t, 900, -0.02) * s + 26;
        b.rect(cx - pw / 2, top + 12, pw, pillH, c, pillH / 2);
        b.text(cx, top + 12 + pillH / 2 + s * 0.36, t, s, { fill: WHITE });
      }
    }
  }

  /* ── 2. 상품 소개형 ── */
  function drawIntro(b, p, c) {
    const { W, H } = b, cx = W / 2;
    const price = digits(p.price);
    const info = infoFit(b, p, 186);
    let y = H - 9;
    if (info.lines.length) { b.block(cx, y - info.h, info, { fill: '#444444', f: 'info' }); y -= info.h + 5; } else y -= 1;

    // 가격 띠
    const bandH = 42;
    y -= bandH;
    b.rect(0, y, W, bandH, c);
    const mid = y + bandH / 2;
    let priceW = 0;
    if (price) {
      const size = Math.min(37, 112 / b.priceWidth(price));
      priceW = b.price(W - 13, mid + size * NUM / 2, price, size, WHITE, 'price', 'end').w;
    } else b.warn.push({ f: 'price', msg: '판매가를 적어 주세요.' });
    const leftW = W - 26 - priceW - 8;
    const name = b.fit(p.name, { w: leftW, h: 21, max: 10.5, min: 5, lines: 2, f: 'name', name: '상품명' });
    const lab = 6.6, gap = name.h ? 3.4 : 0;
    const lt = mid - (name.h + gap + (price ? lab * 0.9 : 0)) / 2;
    b.block(13, lt, name, { fill: WHITE, f: 'name', anchor: 'start' });
    if (price) b.text(13, lt + name.h + gap + lab * UP, '판매가', lab, { fill: WHITE, weight: 700, anchor: 'start', f: 'price' });
    y -= 9;

    // 특장점 (적은 칸만)
    const feats = [1, 2, 3].map((i) => ({ i, icon: p['icon' + i], t: String(p['ft' + i] || '').trim(), d: String(p['fd' + i] || '').trim() }))
      .filter((f) => f.t || f.d);
    const k = p.noPhoto ? 1.3 : 1;
    let featTop = y;
    if (feats.length) {
      const cw = (W - 20) / feats.length, tw = Math.min(cw - 7, 84);
      const parts = feats.map((f) => ({
        ...f,
        tf: b.fit(f.t, { w: tw, h: 9 * k, max: 7.6 * k, min: 4.4, lines: 1, f: 'ft' + f.i, name: `특장점 ${f.i} 제목` }),
        df: b.fit(f.d, { w: tw, h: 13 * k, max: 5.1 * k, min: 3.7, lines: 2, weight: 700, ls: -0.02, lh: 1.32, f: 'fd' + f.i, name: `특장점 ${f.i} 설명` }),
      }));
      // 세 칸의 글씨 크기를 맞춘다
      const same = (key) => Math.min(...parts.filter((q) => q[key].lines.length).map((q) => q[key].size));
      const ts = same('tf'), ds = same('df');
      const icon = 15 * k, tH = isFinite(ts) ? ts * 0.9 : 0;
      const dLines = Math.max(...parts.map((q) => q.df.lines.length));
      const dH = dLines ? ds * (0.9 + (dLines - 1) * 1.32) : 0;
      const fh = icon + 4 + tH + (dH ? 3 + dH : 0);
      featTop = y - fh;
      parts.forEach((q, i) => {
        const fx = 10 + cw * (i + 0.5);
        b.raw(`<g data-f="icon${q.i}">`);
        b.icon(q.icon, fx, featTop + icon / 2, icon, c);
        b.raw('</g>');
        b.block(fx, featTop + icon + 4, { ...q.tf, size: isFinite(ts) ? ts : 0 }, { fill: INK, f: 'ft' + q.i });
        b.block(fx, featTop + icon + 4 + tH + 3, { ...q.df, size: isFinite(ds) ? ds : 0 }, { fill: '#444444', f: 'fd' + q.i });
        if (i) b.line(10 + cw * i, featTop + 1, 10 + cw * i, y - 1, '#CFCFCB', 0.4);
      });
    }

    // 위쪽: 로고와 큰 문구
    b.rect(0, 0, W, 5, c);
    const brandH = brandHeight(p, 14);
    const head = b.fit(p.headline, p.noPhoto
      ? { w: 186, h: 112, max: 38, min: 12, lines: 4, lh: 1.24, keep: 0.6, f: 'headline', name: '큰 문구' }
      : { w: 186, h: 54, max: 24, min: 10, lines: 2, lh: 1.22, keep: 0.6, f: 'headline', name: '큰 문구' });
    const bottom = featTop - 7;
    let top = 14;
    if (p.noPhoto) top = Math.max(14, 5 + (bottom - 5 - ((brandH ? brandH + 10 : 0) + head.h)) / 2);
    if (brandH) { drawBrand(b, p, top, brandH, c); top += brandH + (p.noPhoto ? 10 : 5); }
    top = b.block(cx, top, head, { fill: INK, f: 'headline', point: String(p.point || '').trim(), pointColor: c });
    if (!p.noPhoto) drawPhoto(b, p, 14, top + 7, W - 28, bottom - top - 7);
  }

  /* ── 3. 안내형 ── */
  function drawNotice(b, p, c) {
    const { W, H } = b, cx = W / 2;
    const bg = p.noticeBg === 'red' ? RED : p.noticeBg === 'store' ? c : WHITE;
    const onColor = bg !== WHITE;
    const fg = onColor ? WHITE : INK, bandFill = onColor ? WHITE : c, bandText = onColor ? bg : WHITE;
    if (onColor) b.rect(0, 0, W, H, bg);
    else { b.rect(0, 13, W, 3, c); b.rect(0, H - 16, W, 3, c); }

    const text = String(p.notice || '');
    const paras = text.split('\n').map((t) => t.trim()).filter(Boolean);
    if (!paras.length) { b.warn.push({ f: 'notice', msg: '안내 문구를 적어 주세요.' }); return; }
    const em = Number(p.noticeEm || 0) - 1;

    const foot = b.fit(p.noticeFoot, { w: W - 36, h: 24, max: 9, min: 5, lines: 2, weight: 700, lh: 1.3, f: 'noticeFoot', name: '아래 작은 글' });
    const land = W > H;
    const hasIcon = !!ICONS[p.noticeIcon];
    const topY = 24, botY = H - 24 - (foot.h ? foot.h + 8 : 0);
    const iconH = hasIcon ? (land ? 34 : 46) : 0;
    const room = botY - topY - (iconH ? iconH + 8 : 0);
    const r = b.fit(text, {
      w: W - 26 - (em >= 0 ? 16 : 0), h: room - (em >= 0 ? 12 : 0), max: land ? 58 : 54, min: 9, lines: land ? 5 : 7, lh: 1.34, keep: 0.45,
      f: 'notice', name: '안내 문구',
    });
    const total = (iconH ? iconH + 8 : 0) + r.h;
    let y = topY + (botY - topY - total) / 2;
    if (hasIcon) {
      b.raw('<g data-f="noticeIcon">');
      b.icon(p.noticeIcon, cx, y + iconH / 2, iconH, onColor ? WHITE : c);
      b.raw('</g>');
      y += iconH + 8;
    }
    // 강조할 줄에는 둥근 띠를 깐다
    r.lines.forEach((l, i) => {
      const base = y + r.size * (UP + i * r.lh);
      const isEm = l.p === em;
      if (isEm) {
        const lw = b.width(l.t, r.weight, r.ls) * r.size;
        const bh = r.size * 1.26, bw = Math.min(W - 14, lw + r.size * 0.8);
        b.rect(cx - bw / 2, base - r.size * 0.36 - bh / 2, bw, bh, bandFill, bh / 2);
      }
      b.text(cx, base, l.t, r.size, { fill: isEm ? bandText : fg, f: 'notice' });
    });
    if (foot.lines.length) b.block(cx, H - 23 - foot.h, foot, { fill: onColor ? WHITE : '#444444', f: 'noticeFoot' });
  }

  /* ── 4. 묶음 할인형 ── */
  function dealsOf(p) {
    return [1, 2, 3].map((i) => ({ i, q: digits(p['dq' + i]), v: digits(p['dp' + i]) })).filter((d) => d.q && d.v && Number(d.q) > 0);
  }
  function drawBundle(b, p, c) {
    const { W, H } = b, cx = W / 2;
    const unit = Number(digits(p.price));
    const deals = dealsOf(p);
    const main = deals[0], more = deals.slice(1);
    if (!main) b.warn.push({ f: 'dq1', msg: '묶음 1의 개수와 가격을 적어 주세요.' });
    deals.forEach((d) => {
      if (unit && Number(d.v) >= unit * Number(d.q)) b.warn.push({ f: 'dp' + d.i, msg: `${d.q}개 가격이 낱개로 살 때보다 싸지 않아요. 가격을 확인하세요.` });
    });

    // 아래 색 판의 높이를 먼저 잰다
    const big = p.noPhoto ? 1.12 : more.length ? 0.84 : 1;   // 줄이 늘면 사진 자리를 남긴다
    const qs = 24 * big;
    const ps = main ? Math.min(48 * big, 182 / b.priceWidth(main.v)) : 0;
    const showUnit = p.showUnit && main && Number(main.q) > 1;
    const info = infoFit(b, p, 182);
    const rowH = p.noPhoto ? 16 : 13.5;
    const panelH = 11 + (main ? qs * UP + 9 + ps * NUM : 20) + (main ? ps * 0.21 : 0) + (showUnit ? 2 + 15 : 0)
      + (more.length ? 6 + more.length * rowH : 0) + (info.h ? 6 + info.h : 0) + 10;
    const panelY = H - panelH;
    b.rect(0, panelY, W, panelH, c);
    let y = panelY + 11;
    if (main) {
      y += qs * UP;
      const q = `${won(main.q)}개`, tail = '구매 시', ts = qs * 0.62;
      const qw = b.width(q, 900, -0.02) * qs, tw = b.width(tail, 900, -0.02) * ts, g = qs * 0.2;
      const x = cx - (qw + g + tw) / 2;
      b.text(x, y, q, qs, { fill: WHITE, anchor: 'start', f: 'dq1' });
      b.text(x + qw + g, y, tail, ts, { fill: WHITE, anchor: 'start', f: 'dq1' });
      y += 9 + ps * NUM;
      b.price(cx, y, main.v, ps, WHITE, 'dp1');
      y += ps * 0.21;
      if (showUnit) {
        const each = Number(main.v) / Number(main.q), exact = Number.isInteger(each);
        const t = `1개에 ${exact ? '' : '약 '}${won(Math.round(each))}원${unit ? ` (낱개 ${won(unit)}원)` : ''}`;
        const s = Math.min(9, 166 / b.width(t, 900, -0.02)), pw = b.width(t, 900, -0.02) * s + 14;
        b.rect(cx - pw / 2, y + 2, pw, 15, WHITE, 7.5);
        b.text(cx, y + 2 + 7.5 + s * 0.36, t, s, { fill: c, f: 'price' });
        y += 17;
      }
      if (more.length) {
        y += 6;
        more.forEach((d) => {
          b.line(26, y, W - 26, y, WHITE, 0.4);
          b.text(28, y + rowH / 2 + 3.8, `${won(d.q)}개 구매 시`, 10.5, { fill: WHITE, anchor: 'start', f: 'dq' + d.i });
          b.price(W - 28, y + rowH / 2 + 3.8, d.v, 12, WHITE, 'dp' + d.i, 'end');
          y += rowH;
        });
      }
    }
    if (info.h) b.block(cx, H - 10 - info.h, info, { fill: WHITE, f: 'info' });

    // 위쪽: 행사 문구, 상품명, 사진
    const kick = b.fit(p.bundleKicker, { w: 150, h: 12, max: 11, min: 5, lines: 1, f: 'bundleKicker', name: '행사 문구' });
    const kickH = kick.h ? 19 : 0;
    const drawKick = (top) => {
      const kw = b.width(kick.lines[0].t, 900, kick.ls) * kick.size + 18;
      b.rect(cx - kw / 2, top, kw, kickH, c, kickH / 2);
      b.block(cx, top + (kickH - kick.h) / 2, kick, { fill: WHITE, f: 'bundleKicker' });
    };
    const brandH = brandHeight(p, 12);
    const areaBottom = panelY - 7;
    if (!p.noPhoto) {
      let top = 11;
      if (brandH) { drawBrand(b, p, top, brandH, c); top += brandH + 5; }
      if (kickH) { drawKick(top); top += kickH + 6; }
      const name = b.fit(p.name, { w: 188, h: 46, max: 25, min: 10, lines: 2, f: 'name', name: '상품명' });
      top = b.block(cx, top, name, { fill: INK, f: 'name' });
      const sub = b.fit(p.sub, { w: 180, h: 18, max: 9, min: 5.5, lines: 2, weight: 700, lh: 1.3, f: 'sub', name: '한 줄 설명' });
      if (sub.lines.length) top = b.block(cx, top + 4, sub, { fill: '#444444', f: 'sub' });
      drawPhoto(b, p, 14, top + 6, W - 28, areaBottom - top - 6);
    } else {
      const room = areaBottom - 10;
      const fixed = (brandH ? brandH + 8 : 0) + (kickH ? kickH + 10 : 0);
      const sub = b.fit(p.sub, { w: 180, h: 26, max: 11.5, min: 6, lines: 2, weight: 700, lh: 1.3, f: 'sub', name: '한 줄 설명' });
      const name = b.fit(p.name, { w: 188, h: Math.max(24, room - fixed - (sub.h ? sub.h + 7 : 0) - 6), max: 44, min: 12, lines: 3, f: 'name', name: '상품명' });
      let top = 10 + Math.max(0, (room - fixed - name.h - (sub.h ? sub.h + 7 : 0)) / 2);
      if (brandH) { drawBrand(b, p, top, brandH, c); top += brandH + 8; }
      if (kickH) { drawKick(top); top += kickH + 10; }
      top = b.block(cx, top, name, { fill: INK, f: 'name' });
      if (sub.lines.length) b.block(cx, top + 7, sub, { fill: '#444444', f: 'sub' });
    }
  }

  /* ── 5. 사진 중심형 ── */
  function drawCenter(b, p, c) {
    const { W, H } = b, cx = W / 2;
    const price = digits(p.price);
    b.rect(0, 0, W, 6, c);
    b.rect(0, H - 6, W, 6, c);

    // 아래쪽: 작은 글, 가격(선택), 설명
    const info = infoFit(b, p, 182);
    const brandH = brandHeight(p, 13);
    let bottom = H - 6 - 7;
    if (info.h) { b.block(cx, bottom - info.h, info, { fill: '#444444', f: 'info' }); bottom -= info.h + 6; }
    let top = 6 + 9;
    if (brandH) { drawBrand(b, p, top, brandH, c); top += brandH + 5; }

    // 사진 비율을 알면 종이에서 차지할 높이를 미리 안다. 가로로 긴 사진이면 남는 자리를 글에 준다
    const pw = 186;
    const ratio = p.photo ? Number(p.photoRatio) || 1.33 : 1.33;
    const wantH = p.photoFill && p.photo ? 999 : pw / ratio;
    const wide = p.noPhoto || wantH < 125;
    const ps = !price ? 0 : Math.min(p.noPhoto ? 54 : wide ? 42 : 32, 176 / b.priceWidth(price));
    const priceH = ps ? ps * NUM + ps * 0.21 : 0;

    const name = b.fit(p.name, p.noPhoto ? { w: 186, h: 116, max: 48, min: 12, lines: 3, f: 'name', name: '상품명' }
      : { w: 186, h: wide ? 64 : 46, max: wide ? 33 : 27, min: 10, lines: 2, f: 'name', name: '상품명' });
    const sub = b.fit(p.sub, { w: 182, h: wide ? 34 : 26, max: wide ? 14 : 11.5, min: 6, lines: 2, weight: 700, lh: 1.32, f: 'sub', name: '한 줄 설명' });

    const texts = name.h + sub.h + priceH;
    const parts = (name.h ? 1 : 0) + (sub.h ? 1 : 0) + (ps ? 1 : 0);
    const gapMin = 7;
    const room = bottom - top - texts - gapMin * parts;
    const photoH = p.noPhoto ? 0 : Math.min(room, wantH);
    // 남은 자리는 글과 사진 사이에 고르게 나눈다
    const gap = gapMin + Math.max(0, room - photoH) / (parts + (p.noPhoto ? 1 : 2));
    let y = top + (gap - gapMin);
    const next = (h) => { const at = y; y += h + gap; return at; };
    if (name.h) b.block(cx, next(name.h), name, { fill: INK, f: 'name' });
    if (!p.noPhoto) {
      const at = next(photoH);
      drawFramed(b, p, (W - pw) / 2, at, pw, photoH);
    }
    if (sub.h) b.block(cx, next(sub.h), sub, { fill: '#333333', f: 'sub' });
    if (ps) b.price(cx, next(priceH) + ps * NUM, price, ps, c, 'price');
  }

  /* ── 6. 신상품형 (왼쪽 맞춤) ── */
  function drawFresh(b, p, c) {
    const { W, H } = b, L = 14, w = W - 28;
    const price = digits(p.price);
    const left = { anchor: 'start' };
    b.rect(0, 0, 7, H, c);

    // 위: 큰 행사 문구와 브랜드
    const brand = p.logo ? null : b.fit(p.brand, { w: 66, h: 9, max: 8.5, min: 4, lines: 1, f: 'brand', name: '브랜드' });
    const hasBrand = p.logo || (brand && brand.h);
    const kick = b.fit(p.freshKicker, { w: hasBrand ? 116 : w, h: 42, max: 38, min: 10, lines: 1, f: 'freshKicker', name: '행사 문구' });
    let top = 15;
    if (p.logo) b.image(p.logo, W - 14 - 58, top + 2, 58, 16, { f: 'logo' });
    else if (hasBrand) b.block(W - 14, top + 3, brand, { fill: INK, f: 'brand', anchor: 'end' });
    b.block(L, top, kick, { ...left, fill: c, f: 'freshKicker' });
    top += Math.max(kick.h, hasBrand ? 18 : 0) + 8;

    // 아래에서부터: 작은 글, 가격, 설명, 상품명
    const info = infoFit(b, p, w);
    let y = H - 11;
    if (info.h) { b.block(L, y - info.h, info, { ...left, fill: '#444444', f: 'info' }); y -= info.h + 5; }
    if (price) {
      const size = Math.min(p.noPhoto ? 56 : 42, (w - 4) / b.priceWidth(price));
      y -= size * 0.21;
      b.price(L + (b.priceWidth(price) * size) / 2, y, price, size, c, 'price');
      y -= size * NUM + 8;
    }
    const sub = b.fit(p.sub, { w, h: p.noPhoto ? 34 : 26, max: p.noPhoto ? 13 : 10.5, min: 5.5, lines: 2, weight: 700, lh: 1.32, f: 'sub', name: '한 줄 설명' });
    if (sub.h) { b.block(L, y - sub.h, sub, { ...left, fill: '#333333', f: 'sub' }); y -= sub.h + 5; }
    const name = b.fit(p.name, p.noPhoto ? { w, h: Math.max(26, y - top - 4), max: 46, min: 12, lines: 4, f: 'name', name: '상품명' }
      : { w, h: 46, max: 25, min: 10, lines: 2, f: 'name', name: '상품명' });
    if (p.noPhoto) { b.block(L, top + (y - top - name.h) / 2, name, { ...left, fill: INK, f: 'name' }); return; }
    b.block(L, y - name.h, name, { ...left, fill: INK, f: 'name' });
    drawFramed(b, p, L, top, w, y - name.h - 8 - top);
  }

  /* ── 7. 베스트 순위형 ── */
  function drawRank(b, p, c) {
    const { W, H } = b, cx = W / 2;
    const rows = [1, 2, 3].map((i) => ({ i, n: String(p['rn' + i] || '').trim(), d: String(p['rd' + i] || '').trim(), v: digits(p['rp' + i]) })).filter((r) => r.n);
    const head = b.fit(p.rankTitle, { w: 182, h: 56, max: 27, min: 10, lines: 2, keep: 0.6, lh: 1.2, f: 'rankTitle', name: '제목' });
    const brandH = brandHeight(p, 12);
    const bandH = 14 + (head.h || 10) + 14;
    b.rect(0, 0, W, bandH, c);
    b.block(cx, (bandH - head.h) / 2, head, { fill: WHITE, f: 'rankTitle' });
    const info = infoFit(b, p, 186);
    let bottom = H - 10;
    if (info.h) { b.block(cx, bottom - info.h, info, { fill: '#444444', f: 'info' }); bottom -= info.h + 5; }
    if (brandH) { drawBrand(b, p, bottom - brandH, brandH, c); bottom -= brandH + 5; }
    if (!rows.length) { b.warn.push({ f: 'rn1', msg: '상품을 하나 이상 적어 주세요.' }); return; }
    const top = bandH + 4, rowH = Math.min(68, (bottom - top) / rows.length);
    const y0 = top + (bottom - top - rowH * rows.length) / 2;
    const x = 52, tw = W - 14 - x;
    const cells = rows.map((r) => ({
      ...r,
      nf: b.fit(r.n, { w: tw, h: rowH * 0.42, max: 15.5, min: 6.5, lines: 2, f: 'rn' + r.i, name: `${r.i}위 상품명` }),
      df: b.fit(r.d, { w: tw, h: 7, max: 6.4, min: 4, lines: 1, weight: 700, f: 'rd' + r.i, name: `${r.i}위 설명` }),
    }));
    cells.forEach((r, i) => {
      const ry = y0 + rowH * i, mid = ry + rowH / 2;
      if (i) b.line(14, ry, W - 14, ry, '#CFCFCB', 0.5);
      b.text(30, mid + 40 * NUM / 2, String(r.i), 40, { fill: c, f: 'rn' + r.i });
      const ps = r.v ? Math.min(17, tw / b.priceWidth(r.v)) : 0;
      const all = r.nf.h + (r.df.h ? 3 + r.df.h : 0) + (ps ? 5 + ps * NUM : 0);
      let y = mid - all / 2;
      y = b.block(x, y, r.nf, { fill: INK, f: 'rn' + r.i, anchor: 'start' });
      if (r.df.h) y = b.block(x, y + 3, r.df, { fill: '#444444', f: 'rd' + r.i, anchor: 'start' });
      if (ps) b.price(x + (b.priceWidth(r.v) * ps) / 2, y + 5 + ps * NUM, r.v, ps, c, 'rp' + r.i);
    });
  }

  /* ── 8. 가격표형 ── */
  const MAX_ITEMS = 24;
  // 한 줄에 "이름<탭>가격" 으로 보관한다
  function itemsOf(p) {
    return String(p.items || '').split('\n').map((line) => {
      const [n, v] = line.split('\t');
      return { n: String(n || '').trim(), v: digits(v) };
    });
  }
  function drawList(b, p, c) {
    const { W, H } = b, cx = W / 2;
    const rows = itemsOf(p).map((r, i) => ({ ...r, i })).filter((r) => r.n);
    const head = b.fit(p.listTitle, { w: 182, h: 40, max: 26, min: 9, lines: 2, keep: 0.6, lh: 1.2, f: 'listTitle', name: '제목' });
    const bandH = 12 + (head.h || 8) + 12;
    b.rect(0, 0, W, bandH, c);
    b.block(cx, (bandH - head.h) / 2, head, { fill: WHITE, f: 'listTitle' });
    const info = infoFit(b, p, 186);
    let bottom = H - 10;
    if (info.h) { b.block(cx, bottom - info.h, info, { fill: '#444444', f: 'info' }); bottom -= info.h + 5; }
    const brandH = brandHeight(p, 11);
    if (brandH) { drawBrand(b, p, bottom - brandH, brandH, c); bottom -= brandH + 4; }
    if (!rows.length) { b.warn.push({ f: 'item0', msg: '상품 이름과 가격을 적어 주세요.' }); return; }

    const top = bandH + 5, rowH = Math.min(38, (bottom - top) / rows.length);
    const size = Math.min(15, rowH * 0.56);
    const longest = Math.max(0, ...rows.filter((r) => r.v).map((r) => b.priceWidth(r.v)));
    const ps = Math.min(size * 1.12, 80 / (longest || 1));
    rows.forEach((r, k) => {
      const y = top + rowH * k, mid = y + rowH / 2;
      if (k) b.line(14, y, W - 14, y, '#CFCFCB', 0.4);
      const pw = r.v ? b.priceWidth(r.v) * ps + 6 : 0;
      const nf = b.fit(r.n, { w: W - 28 - pw, h: rowH * 0.86, max: size, min: Math.min(3.6, size), lines: rowH > 13 ? 2 : 1, keep: 0.6, lh: 1.15, f: 'item' + r.i, name: `${k + 1}번째 상품` });
      b.block(14, mid - nf.h / 2, nf, { fill: INK, f: 'item' + r.i, anchor: 'start' });
      if (r.v) b.price(W - 14, mid + ps * NUM / 2, r.v, ps, c, 'item' + r.i, 'end');
      else b.warn.push({ f: 'item' + r.i, msg: `${k + 1}번째 상품에 가격이 없어요.` });
    });
  }

  /* ── 9. QR 안내형 ── */
  // 적은 주소를 QR 에 넣을 주소로 다듬는다. 주소로 볼 수 없으면 빈 글자를 돌려준다
  function qrAddress(text) {
    let t = String(text || '').trim();
    if (!t || /\s/.test(t)) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = 'https://' + t;
    try {
      const u = new URL(t);
      return /^https?:$/.test(u.protocol) && /[^.]\.[^.]/.test(u.hostname) ? u.href : '';
    } catch (err) { return ''; }
  }
  function drawQrCode(b, address, x, y, size) {
    const qr = QR(0, 'M');
    qr.addData(address, 'Byte');
    qr.make();
    const n = qr.getModuleCount(), m = size / (n + 8);   // 둘레 여백 4칸은 QR 규격
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let q = 0; q < n; q++) {
        if (!qr.isDark(r, q)) continue;
        let run = 1;
        while (q + run < n && qr.isDark(r, q + run)) run++;
        d += `M${q + 4} ${r + 4}h${run}v1h-${run}z`;
        q += run;
      }
    }
    b.rect(x, y, size, size, WHITE);
    b.raw(`<path d="${d}" fill="#000000" shape-rendering="crispEdges" transform="translate(${n2(x)} ${n2(y)}) scale(${m.toFixed(5)})" data-f="qrUrl"/>`);
    return m;
  }
  function drawQr(b, p, c) {
    const { W, H } = b, cx = W / 2;
    const address = qrAddress(p.qrUrl);
    b.rect(0, 0, W, H, c);
    const brandH = brandHeight(p, 12);
    const head = b.fit(p.qrTitle, { w: 184, h: 66, max: 31, min: 10, lines: 2, keep: 0.6, lh: 1.2, f: 'qrTitle', name: '큰 문구' });
    const sub = b.fit(p.qrSub, { w: 180, h: 28, max: 11.5, min: 5.5, lines: 2, weight: 700, lh: 1.34, f: 'qrSub', name: '아래 설명' });
    const shown = p.qrShow && address ? address.replace(/^https?:\/\//, '').replace(/\/$/, '') : '';
    const link = b.fit(shown, { w: 176, h: 13, max: 7.5, min: 3.8, lines: 2, ls: 0, lh: 1.25, weight: 700, f: 'qrUrl', name: '주소' });

    // 가운데 흰 판 안에 QR 을 크게
    const foot = brandH ? brandH + 14 : 0;
    const other = head.h + 12 + (sub.h ? sub.h + 11 : 0) + (link.h ? link.h + 6 : 0);
    const size = Math.min(150, H - 36 - foot - other);
    let y = 18 + (H - 36 - foot - other - size) / 2;
    y = b.block(cx, y, head, { fill: WHITE, f: 'qrTitle' }) + 12;
    b.rect(cx - size / 2, y, size, size, WHITE, 7);
    if (address) {
      let m = 0;
      try { m = drawQrCode(b, address, cx - size / 2 + 3, y + 3, size - 6); } catch (err) { /* 너무 길면 아래에서 알린다 */ }
      if (m < 1.2) b.warn.push({ f: 'qrUrl', msg: '주소가 너무 길어서 QR이 잘 안 찍힐 수 있어요. 짧은 주소를 쓰세요.' });
    } else {
      b.text(cx, y + size / 2 + 4, 'QR 자리', 12, { fill: '#8A8A86', weight: 700, f: 'qrUrl' });
      b.warn.push({ f: 'qrUrl', msg: String(p.qrUrl || '').trim() ? '주소가 맞는지 확인하세요. 예: smartstore.naver.com/가게이름' : '열릴 주소를 넣으면 QR이 만들어져요.' });
    }
    y += size + 6;
    if (link.h) y = b.block(cx, y, link, { fill: WHITE, f: 'qrUrl' }) + 6;
    if (sub.h) b.block(cx, y + 5, sub, { fill: WHITE, f: 'qrSub' });
    if (brandH) {
      // 로고 그림은 색 바탕에 묻히지 않게 흰 띠 위에 놓는다
      if (p.logo) b.rect(50, H - 14 - brandH - 3, W - 100, brandH + 6, WHITE, 6);
      drawBrand(b, p, H - 14 - brandH, brandH, WHITE);
    }
  }

  const DRAW = { fresh: drawFresh, rank: drawRank, list: drawList, qr: drawQr, center: drawCenter, sale: drawSale, intro: drawIntro, notice: drawNotice, bundle: drawBundle };

  /** POP 하나를 그린다. measure(글, 굵기) 는 글자 크기 1일 때의 폭을 돌려주는 함수 */
  function renderPop(pop, measure, uid) {
    const land = pop.type === 'notice' && pop.noticeLand;
    const W = land ? 297 : 210, H = land ? 210 : 297;
    const b = createBoard(W, H, measure, uid || 'a');
    b.rect(0, 0, W, H, WHITE);
    const store = STORES[pop.store] || STORES.homecc;
    (DRAW[pop.type] || drawSale)(b, pop, store.color);
    return { svg: b.svg(), warn: b.warn, W, H, land };
  }

  const api = { renderPop, STORES, MAX_ITEMS, itemsOf, qrAddress, discountRate, digits, won, dealsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PopLayout = api;
})(this);
