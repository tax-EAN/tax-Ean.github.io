/* 화면 처리: 왼쪽 메뉴, 입력 읽기, 결과(문서 모델 → 화면/이미지), 링크·이미지 공유 */
(function () {
  'use strict';
  var C = window.PayCalc, R = C.RATES;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* ---------- 숫자 ---------- */
  function won(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function wonD(n) { return (Math.round(n * 100) / 100).toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }
  function kr(n) {
    n = Math.round(n); if (!n) return '';
    var eok = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4, s = [];
    if (eok) s.push(eok.toLocaleString('ko-KR') + '억');
    if (man) s.push(man.toLocaleString('ko-KR') + '만');
    if (rest) s.push(rest.toLocaleString('ko-KR'));
    return s.join(' ') + '원';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(v) { v = String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''); var n = parseFloat(v); return isNaN(n) ? 0 : n; }
  function pc(x) { return +(x * 100).toFixed(3) + '%'; }
  // 요율 연도: 급여 화면은 [요율 적용 연도], 그 밖에는 입력한 날짜 중 가장 늦은 날의 연도, 날짜가 없으면 오늘
  function rateYear(o) {
    if (o.ry === '2026' || o.ry === '2027') return +o.ry;
    var y = 0; Object.keys(o).forEach(function (k) { var v = o[k]; if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) y = Math.max(y, +v.slice(0, 4)); });
    return y || new Date().getFullYear();
  }
  function md(d) { return (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); }
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var ROUNDNOTE = '끝전 절사로 인해 실제 금액과 단수 차이가 발생할 수 있어요.';

  /* ---------- 공통 입력 묶음 ---------- */
  var COMMON = {
    nontax:
      '<div class="fs"><h3>비과세 수당(월)</h3><div class="g2">' +
      '<label class="f"><span>식대</span><div class="in"><input type="text" inputmode="numeric" class="money" data-k="meal" value="200000"><em>원</em></div><small>월 20만원까지 비과세</small></label>' +
      '<label class="f"><span>자가운전보조금</span><div class="in"><input type="text" inputmode="numeric" class="money" data-k="car"><em>원</em></div><small>본인 차로 업무 시 월 20만원까지</small></label>' +
      '<label class="f"><span>출산·보육수당</span><div class="in"><input type="text" inputmode="numeric" class="money" data-k="child"><em>원</em></div><small>6세 이하 자녀 1명당 월 20만원까지</small></label>' +
      '<label class="f"><span>6세 이하 자녀 수</span><div class="in"><input type="text" inputmode="numeric" class="int" data-k="childKids" value="1"><em>명</em></div></label></div></div>',
    person:
      '<div class="fs"><h3>가족 · 세금</h3><div class="g2">' +
      '<label class="f"><span>공제대상 가족 수(본인 포함)</span><div class="in"><input type="text" inputmode="numeric" class="int" data-k="fam" value="1"><em>명</em></div><small>본인과 배우자도 각각 1명</small></label>' +
      '<label class="f"><span>그중 8세~20세 자녀 수</span><div class="in"><input type="text" inputmode="numeric" class="int" data-k="kids" value="0"><em>명</em></div></label>' +
      '<label class="f"><span>소득세 원천징수 비율</span><select data-k="ratio"><option value="100" selected>100%(기본)</option><option value="80">80%</option><option value="120">120%</option></select><small>직원이 신청한 경우에만 80%·120%</small></label>' +
      '<label class="f"><span>요율 적용 연도</span><select data-k="ry"><option value="auto" selected>자동(오늘 날짜 기준)</option><option value="2026">2026년</option><option value="2027">2027년</option></select><small>2027년 1월 급여부터 2027년 요율 · 고용보험 2.0%는 법 개정 중 · 산재는 12월 말 고시 후 반영</small></label>' +
      '<div class="f" style="justify-content:center;gap:6px"><label class="chk"><input type="checkbox" data-k="noNP">국민연금 제외(만 60세 이상 등)</label><label class="chk"><input type="checkbox" data-k="noEI">고용보험 제외(65세 이후 새로 고용 등)</label></div></div></div>',
    employer: function () {
      var opts = C.INDUSTRY.map(function (g) {
        return '<optgroup label="' + esc(g[0]) + '">' + g[1].map(function (it) {
          return '<option value="' + it[1] + '"' + (it[0] === '도소매·음식·숙박업' ? ' selected' : '') + ' data-name="' + esc(it[0]) + '">' + esc(it[0]) + ' (' + it[1] + '‰)</option>';
        }).join('') + '</optgroup>';
      }).join('');
      return '<div class="fs"><h3>회사 부담 계산</h3><div class="g2">' +
        '<label class="f"><span>상시 근로자 수</span><select data-k="size"><option value="s150" selected>150인 미만</option><option value="p150">150인 이상 우선지원대상기업</option><option value="u1000">150인 이상 1,000인 미만</option><option value="o1000">1,000인 이상·국가 등</option></select><small>고용보험 회사 부담률이 달라져요</small></label>' +
        '<label class="f"><span>산재보험 업종</span><select data-k="ind">' + opts + '</select><small>업종별 요율은 <a href="#rates" data-goto="rates">요율표</a>에서 확인</small></label></div></div>';
    },
    round:
      '<div class="fs"><label class="f"><span>시급·일급 끝전 처리</span><select data-k="round"><option value="round" selected>원 미만 반올림(일반적)</option><option value="floor">원 미만 버림</option><option value="none">끝전 그대로 계산</option></select><small>시급·1일 임금 같은 단가의 원 미만 처리 방법이에요. 마지막 지급액은 원 미만을 버려요.</small></label></div>'
  };
  $$('[data-common]').forEach(function (el) { var c = COMMON[el.getAttribute('data-common')]; el.outerHTML = typeof c === 'function' ? c() : c; });

  /* ---------- 입력 읽기 ---------- */
  function read(pane) {
    var o = {};
    $$('[data-k]', pane).forEach(function (el) {
      var k = el.getAttribute('data-k');
      if (el.type === 'radio') { if (el.checked) o[k] = el.value; }
      else if (el.type === 'checkbox') o[k] = el.checked;
      else if (el.classList.contains('money') || el.classList.contains('int') || el.classList.contains('dec')) o[k] = num(el.value);
      else o[k] = el.value;
    });
    return o;
  }
  function setK(pane, k, v) { var el = $('[data-k="' + k + '"]', pane); if (el) el.value = v; }
  function selName(pane, k) { var s = $('[data-k="' + k + '"]', pane); return s && s.selectedOptions[0] ? (s.selectedOptions[0].getAttribute('data-name') || s.selectedOptions[0].textContent) : ''; }
  function setLabel(pane, key, text) { var l = $('[data-lbl="' + key + '"]', pane); if (l) l.textContent = text; }
  function showIf(pane, o) { $$('[data-show]', pane).forEach(function (el) { var p = el.getAttribute('data-show').split('='); el.hidden = String(o[p[0]]) !== p[1]; }); }
  function hints(pane) { $$('input.money', pane).forEach(function (el) { var f = el.closest('.f'), h = f && $('.kr', f); if (h) h.textContent = kr(num(el.value)); }); }

  /* ======================================================================
     결과 문서 모델
     doc = { title, cond, sum:[{k,v,u,acc}], blocks:[...], notes:[[text, cls]] }
     block: {t:'slip', left:{head, rows, foot}, right:{...}, fin:[label, value]}
            {t:'table', title, head:[], rows:[{c:[...], cls}], num:[열 번호]}
            {t:'calc', title, lines:[]}
            {t:'text', text, cls}
     ====================================================================== */
  function S(k, v, u, acc) { return { k: k, v: v, u: u == null ? '원' : u, acc: acc }; }

  function html(doc) {
    var h = '<div class="r-head"><h3>' + esc(doc.title) + '</h3><span class="stamp">' + R.asOf + ' 기준 · 참고용</span></div>';
    if (doc.cond) h += '<p class="r-cond">' + esc(doc.cond) + '</p>';
    if (doc.sum) h += '<div class="sum">' + doc.sum.map(function (s) { return '<div' + (s.acc ? ' class="acc"' : '') + '><span class="k">' + esc(s.k) + '</span><span class="v">' + esc(s.v) + (s.u ? '<small>' + esc(s.u) + '</small>' : '') + '</span></div>'; }).join('') + '</div>';
    (doc.blocks || []).forEach(function (b) {
      if (b.t === 'sec') { // 두 번째 결과 머리 (예: 만근 급여 예시) · 인쇄하면 새 쪽에서 시작
        h += '<div class="blk sec"><div class="r-head"><h3>' + esc(b.title) + '</h3>' + (b.sub ? '<span class="stamp">' + esc(b.sub) + '</span>' : '') + '</div>' + (b.cond ? '<p class="r-cond">' + esc(b.cond) + '</p>' : '') +
          (b.sum ? '<div class="sum">' + b.sum.map(function (s) { return '<div' + (s.acc ? ' class="acc"' : '') + '><span class="k">' + esc(s.k) + '</span><span class="v">' + esc(s.v) + (s.u ? '<small>' + esc(s.u) + '</small>' : '') + '</span></div>'; }).join('') + '</div>' : '') + '</div>';
        return;
      }
      h += '<div class="blk">' + (b.title ? '<h4>' + esc(b.title) + '</h4>' : '');
      if (b.t === 'slip') {
        var n = Math.max(b.left.rows.length, b.right.rows.length);
        var side = function (p, cls) {
          var t = '<table class="' + cls + '"><thead><tr><th>' + esc(p.head[0]) + '</th><th>' + esc(p.head[1]) + '</th></tr></thead><tbody>';
          for (var i = 0; i < n; i++) { var r = p.rows[i]; t += r ? '<tr><td>' + esc(r[0]) + '</td><td class="n">' + esc(r[1]) + '</td></tr>' : '<tr class="pad"><td>-</td><td></td></tr>'; }
          return t + '<tr class="tot"><td>' + esc(p.foot[0]) + '</td><td class="n">' + esc(p.foot[1]) + '</td></tr></tbody></table>';
        };
        h += '<div class="slip">' + side(b.left, 'l') + side(b.right, 'r') + '<div class="fin"><b>' + esc(b.fin[0]) + '</b><span>' + esc(b.fin[1]) + '</span></div></div>';
      } else if (b.t === 'table') {
        var isN = function (i) { return (b.num || []).indexOf(i) >= 0; };
        h += '<div class="tw"><table class="t' + (b.cls ? ' ' + b.cls : '') + '">' + (b.cols ? '<colgroup>' + b.cols.map(function (w) { return '<col style="width:' + w + '%">'; }).join('') + '</colgroup>' : '') + '<thead><tr>' + b.head.map(function (x, i) { return '<th' + (isN(i) ? ' class="n"' : '') + '>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>';
        b.rows.forEach(function (r) {
          h += '<tr' + (r.cls ? ' class="' + r.cls + '"' : '') + '>' + r.c.map(function (x, i) {
            // 칸 = 글자 | [글자, 작은 글씨, 색(ok 초록 · w 빨강)] | {bar:[달마다 0 계약 전 · 1 아님 · 2 해당]}
            if (x && x.bar) return '<td><div class="mbar">' + x.bar.map(function (v, k) { return '<i class="' + (v === 2 ? 'y' : v === 3 ? 'k' : v === 0 ? 'x' : '') + '" title="' + (k + 1) + '월"></i>'; }).join('') + '</div></td>';
            var main = Array.isArray(x) ? x[0] : x, sub = Array.isArray(x) ? x[1] : '', cc = Array.isArray(x) ? x[2] || '' : '';
            var cl = [isN(i) ? 'n' : '', cc].join(' ').trim();
            return '<td' + (cl ? ' class="' + cl + '"' : '') + '>' + esc(main) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</td>';
          }).join('') + '</tr>';
        });
        h += '</tbody></table></div>';
      } else if (b.t === 'legend') h += '<div class="lgd">' + b.items.map(function (it) { return '<p><i class="sw ' + it[0] + '"></i>' + esc(it[1]) + '</p>'; }).join('') + '</div>'; // 색 칸 설명 [종류 y 진한 · k 연한, 글]
      else if (b.t === 'calc') h += '<div class="calc">' + esc(b.lines.join('\n')) + '</div>';
      else if (b.t === 'text') h += '<p class="' + (b.cls || 'muted') + '" style="font-size:.88rem">' + esc(b.text) + '</p>';
      h += '</div>';
    });
    if (doc.notes && doc.notes.length) h += '<ul class="notes">' + doc.notes.map(function (n) { return '<li' + (n[1] ? ' class="' + n[1] + '"' : '') + '>' + esc(n[0]) + '</li>'; }).join('') + '</ul>';
    h += '<div class="acts noprint"><button class="btn main" type="button" data-act="img">이미지로 보내기</button>' + (doc.nolink ? '' : '<button class="btn" type="button" data-act="link">링크 복사</button>') + '<button class="btn" type="button" data-act="print">인쇄</button>' + (doc.xlsx ? '<button class="btn" type="button" data-act="xlsx">엑셀로 저장</button>' : '') + '</div>';
    return h;
  }

  /* ---------- 이미지: 캔버스에 직접 그림(외부 라이브러리 없음) ---------- */
  var IMG = { ink: '#1d2024', muted: '#5f646b', line: '#dcdcd5', soft: '#f0f1ec', acc: '#1f5a6e', accSoft: '#e4eef1', warn: '#b13b1f', ok: '#2e6b3c', bg: '#ffffff' };
  var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif';
  function paint(ctx, doc, W) {
    var P = 28, x0 = P, x1 = W - P, y = P, cw = x1 - x0;
    function font(sz, b) { ctx.font = (b ? '700 ' : '400 ') + sz + 'px ' + FONT; }
    function txt(s, x, yy, col, al) { ctx.fillStyle = col || IMG.ink; ctx.textAlign = al || 'left'; ctx.fillText(s, x, yy); }
    function hl(yy, w, col, xa, xb) { ctx.fillStyle = col || IMG.line; ctx.fillRect(xa == null ? x0 : xa, yy, (xb == null ? x1 : xb) - (xa == null ? x0 : xa), w || 1); }
    function box(xa, yy, w, h, col) { ctx.fillStyle = col; ctx.fillRect(xa, yy, w, h); }
    function wrap(s, maxW) {
      var out = [], line = '';
      String(s).split(' ').forEach(function (w) {
        var t = line ? line + ' ' + w : w;
        if (ctx.measureText(t).width <= maxW) line = t;
        else { if (line) out.push(line); line = w; while (ctx.measureText(line).width > maxW) { var k = line.length; while (k > 1 && ctx.measureText(line.slice(0, k)).width > maxW) k--; out.push(line.slice(0, k)); line = line.slice(k); } }
      });
      if (line) out.push(line); return out;
    }
    ctx.textBaseline = 'alphabetic';
    // 머리
    hl(y, 3, IMG.ink); y += 34;
    font(21, true); txt(doc.title, x0, y);
    font(12); txt(R.asOf + ' 기준 · 참고용', x1, y, IMG.muted, 'right'); y += 10;
    if (doc.cond) { font(12.5); wrap(doc.cond, cw).forEach(function (l) { y += 19; txt(l, x0, y, IMG.muted); }); }
    y += 16;
    // 요약
    function sumRow(sum) {
      var n = sum.length, sw = cw / n, sh = 64;
      hl(y, 1); hl(y + sh, 1);
      sum.forEach(function (s, i) {
        var sx = x0 + sw * i;
        if (s.acc) box(sx, y + 1, sw, sh - 1, IMG.accSoft);
        if (i) box(sx, y, 1, sh, IMG.line);
        font(11.5, true); txt(s.k, sx + 12, y + 22, IMG.muted);
        var vs = s.v, sz = s.acc ? 22 : 19; font(sz, true);
        while (ctx.measureText(vs + ' ' + s.u).width > sw - 20 && sz > 13) { sz--; font(sz, true); }
        txt(vs, sx + 12, y + 50, s.acc ? IMG.acc : IMG.ink);
        var vw = ctx.measureText(vs).width; font(12); txt(s.u, sx + 14 + vw, y + 50, IMG.muted);
      });
      y += sh + 18;
    }
    if (doc.sum) sumRow(doc.sum);
    (doc.blocks || []).forEach(function (b) {
      if (b.t === 'sec') {
        y += 10; hl(y, 3, IMG.ink); y += 30;
        font(18, true); txt(b.title, x0, y);
        if (b.sub) { font(12); txt(b.sub, x1, y, IMG.muted, 'right'); }
        y += 8;
        if (b.cond) { font(12.5); wrap(b.cond, cw).forEach(function (l) { y += 19; txt(l, x0, y, IMG.muted); }); }
        y += 14;
        if (b.sum) sumRow(b.sum);
        return;
      }
      if (b.title) { font(13.5, true); y += 6; txt(b.title, x0, y + 12); y += 22; }
      if (b.t === 'slip') {
        var n = Math.max(b.left.rows.length, b.right.rows.length), half = cw / 2, rh = 27;
        hl(y, 2, IMG.ink); box(x0, y + 2, cw, 28, IMG.soft); font(12, true);
        txt(b.left.head[0], x0 + half * 0.32, y + 21, IMG.muted, 'center'); txt(b.left.head[1], x0 + half * 0.78, y + 21, IMG.muted, 'center');
        txt(b.right.head[0], x0 + half + half * 0.32, y + 21, IMG.muted, 'center'); txt(b.right.head[1], x0 + half + half * 0.78, y + 21, IMG.muted, 'center');
        y += 30; hl(y, 1, IMG.ink);
        var top = y;
        for (var i = 0; i < n; i++) {
          font(13);
          [[b.left, x0], [b.right, x0 + half]].forEach(function (pr) { var r = pr[0].rows[i]; if (r) { txt(r[0], pr[1] + 10, y + 19); txt(r[1], pr[1] + half - 10, y + 19, IMG.ink, 'right'); } });
          y += rh; hl(y, 1);
        }
        hl(y, 2, IMG.ink); font(13, true);
        txt(b.left.foot[0], x0 + 10, y + 21); txt(b.left.foot[1], x0 + half - 10, y + 21, IMG.ink, 'right');
        txt(b.right.foot[0], x0 + half + 10, y + 21); txt(b.right.foot[1], x1 - 10, y + 21, IMG.ink, 'right');
        box(x0 + half, top, 1, y + 30 - top, IMG.line);
        y += 30; hl(y, 2, IMG.ink);
        box(x0, y + 2, cw, 44, IMG.accSoft); font(14, true); txt(b.fin[0], x0 + 12, y + 30);
        font(22, true); txt(b.fin[1], x1 - 12, y + 32, IMG.acc, 'right');
        y += 46; hl(y, 2, IMG.ink); y += 18;
      } else if (b.t === 'table') {
        var cols = b.head.length, isN = function (i) { return (b.num || []).indexOf(i) >= 0; };
        font(12.5);
        var widths = b.head.map(function (hd, i) { var m = 0; ctx.font = '700 12px ' + FONT; m = ctx.measureText(hd).width; font(12.5); b.rows.forEach(function (r) { var c = r.c[i]; if (c && c.bar) { m = Math.max(m, 150); return; } var s = Array.isArray(c) ? c[0] : c; m = Math.max(m, ctx.measureText(String(s)).width); if (Array.isArray(c) && c[1]) m = Math.max(m, ctx.measureText(String(c[1])).width * 0.86); }); return m + 18; });
        var tot = widths.reduce(function (a, c) { return a + c; }, 0), scale = cw / tot;
        if (scale < 1) { var fs = Math.max(9.5, 12.5 * scale); widths = widths.map(function (w) { return w * scale; }); font(fs); } else widths = widths.map(function (w, i) { return i === 0 ? w + (cw - tot) : w; });
        var fsz = scale < 1 ? Math.max(9.5, 12.5 * scale) : 12.5;
        var xs = [x0]; widths.forEach(function (w, i) { xs.push(xs[i] + w); });
        hl(y, 2, IMG.ink); box(x0, y + 2, cw, 26, IMG.soft);
        ctx.font = '700 ' + Math.min(12, fsz) + 'px ' + FONT;
        b.head.forEach(function (hd, i) { txt(hd, isN(i) ? xs[i + 1] - 8 : xs[i] + 8, y + 19, IMG.muted, isN(i) ? 'right' : 'left'); });
        y += 28;
        b.rows.forEach(function (r) {
          var hasSub = r.c.some(function (c) { return Array.isArray(c) && c[1]; }), rh = hasSub ? 40 : 26;
          if (r.cls === 'tot') hl(y - 1, 2, IMG.ink); else if (r.cls === 'hl') box(x0, y, cw, rh, IMG.accSoft);
          r.c.forEach(function (c, i) {
            if (c && c.bar) { // 달 막대: 청년 = 강조색 · 아님 = 연한 칸 · 계약 전 = 테두리만
              var bw = xs[i + 1] - xs[i] - 16, cw2 = (bw - 22) / 12;
              c.bar.forEach(function (v, k) { var bx = xs[i] + 8 + k * (cw2 + 2); if (v === 2) box(bx, y + 8, cw2, 10, IMG.acc); else if (v === 3) { box(bx, y + 8, cw2, 10, IMG.accSoft); ctx.strokeStyle = IMG.acc; ctx.strokeRect(bx + 0.5, y + 8.5, cw2 - 1, 9); } else if (v === 1) box(bx, y + 8, cw2, 10, IMG.soft); else { ctx.strokeStyle = IMG.line; ctx.strokeRect(bx + 0.5, y + 8.5, cw2 - 1, 9); } });
              return;
            }
            var main = Array.isArray(c) ? c[0] : c, sub = Array.isArray(c) ? c[1] : '', cc = Array.isArray(c) ? c[2] : '';
            ctx.font = (r.cls === 'tot' || r.cls === 'grp' || cc ? '700 ' : '400 ') + fsz + 'px ' + FONT;
            txt(String(main), isN(i) ? xs[i + 1] - 8 : xs[i] + 8 + (r.cls === 'ind' && i === 0 ? 12 : 0), y + 18, cc === 'ok' ? IMG.ok : cc === 'w' ? IMG.warn : IMG.ink, isN(i) ? 'right' : 'left');
            if (sub) { ctx.font = '400 ' + (fsz - 2) + 'px ' + FONT; txt(String(sub), isN(i) ? xs[i + 1] - 8 : xs[i] + 8, y + 33, IMG.muted, isN(i) ? 'right' : 'left'); }
          });
          y += rh; hl(y, 1);
        });
        y += 16;
      } else if (b.t === 'legend') {
        font(12);
        b.items.forEach(function (it) {
          var ls = wrap(it[1], cw - 40);
          y += 4; if (it[0] === 'y') box(x0, y + 4, 30, 10, IMG.acc); else { box(x0, y + 4, 30, 10, IMG.accSoft); ctx.strokeStyle = IMG.acc; ctx.strokeRect(x0 + 0.5, y + 4.5, 29, 9); }
          ls.forEach(function (l, k) { txt(l, x0 + 38, y + 13 + k * 18, IMG.ink); });
          y += ls.length * 18;
        });
        y += 10;
      } else if (b.t === 'calc') {
        ctx.font = '400 12.5px ui-monospace,Menlo,Consolas,' + FONT;
        var lh = 21, bh = b.lines.length * lh + 16; box(x0, y, cw, bh, IMG.soft);
        b.lines.forEach(function (l, i) { txt(l, x0 + 12, y + 22 + i * lh); });
        y += bh + 14;
      } else if (b.t === 'text') {
        font(13, b.cls === 'w' || b.cls === 'ok');
        wrap(b.text, cw).forEach(function (l) { y += 19; txt(l, x0, y, b.cls === 'w' ? IMG.warn : b.cls === 'ok' ? IMG.ok : IMG.muted); }); y += 12;
      }
    });
    if (doc.notes && doc.notes.length) {
      font(12);
      doc.notes.forEach(function (nn) { ctx.font = (nn[1] ? '700 ' : '400 ') + '12px ' + FONT; wrap('· ' + nn[0], cw).forEach(function (l) { y += 18; txt(l, x0, y, nn[1] === 'w' ? IMG.warn : nn[1] === 'ok' ? IMG.ok : IMG.muted); }); });
      y += 10;
    }
    y += 14; hl(y, 1); y += 20; font(11);
    txt('급여·노무 계산기 · tax-ean.github.io/tools/salary-calculator', x0, y, IMG.muted);
    return y + P;
  }
  function docImage(doc) {
    var W = 720, sc = 2, m = document.createElement('canvas').getContext('2d');
    var H = Math.ceil(paint(m, doc, W));
    var cv = document.createElement('canvas'); cv.width = W * sc; cv.height = H * sc;
    var ctx = cv.getContext('2d'); ctx.scale(sc, sc); ctx.fillStyle = IMG.bg; ctx.fillRect(0, 0, W, H);
    paint(ctx, doc, W); return cv;
  }

  /* ---------- 결과 넣기 ---------- */
  var DOCS = {};
  function show(pane, doc) { DOCS[pane.id] = doc; $('[data-out]', pane).innerHTML = html(doc); }
  function err(pane, title, msg) { DOCS[pane.id] = null; $('[data-out]', pane).innerHTML = '<div class="r-head"><h3>' + esc(title) + '</h3></div><p class="err">' + esc(msg) + '</p>'; }

  /* ---------- 급여 ---------- */
  function salaryInput(o, gross) {
    return { gross: gross, nontax: { meal: o.meal, car: o.car, child: o.child, childKids: o.childKids }, fam: Math.max(1, o.fam | 0), kids: Math.max(0, o.kids | 0), ratio: +o.ratio || 100, noNP: o.noNP, noEI: o.noEI, size: o.size, indRate: +o.ind, npBase: o.npBase, hiBase: o.hiBase };
  }
  function personCond(o) { return '가족 ' + (o.fam || 1) + '명' + (o.kids ? '(8~20세 자녀 ' + o.kids + '명)' : '') + (o.ratio && o.ratio !== '100' ? ' · 원천징수 ' + o.ratio + '%' : ''); }
  function ntCond(o) { var a = []; if (o.meal) a.push('식대 ' + won(o.meal)); if (o.car) a.push('자가운전 ' + won(o.car)); if (o.child) a.push('보육수당 ' + won(o.child)); return a.length ? '비과세 ' + a.join(', ') : '비과세 없음'; }
  function salaryDoc(s, pane, o, title, cond, extraNotes) {
    var e = s.emp, r = s.er, ntPaid = (o.meal || 0) + (o.car || 0) + (o.child || 0);
    var left = [['기본급 등(과세)', won(s.gross - ntPaid)]];
    if (o.meal) left.push(['식대', won(o.meal)]);
    if (o.car) left.push(['자가운전보조금', won(o.car)]);
    if (o.child) left.push(['출산·보육수당', won(o.child)]);
    var right = [['국민연금', won(e.np)], ['건강보험', won(e.hi)], ['장기요양보험', won(e.ltc)], ['고용보험', won(e.ei)], ['소득세', won(e.tax)], ['지방소득세', won(e.local)]];
    var eiRate = o.noEI ? '제외' : pc(R.ei.emp) + ' / ' + ((R.ei.er + R.ei.extra[o.size || 's150']) * 100).toFixed(2).replace(/0$/, '') + '%';
    var ins = [
      { c: [['국민연금', '기준 ' + won(s.npBase) + '원'], o.noNP ? '제외' : pc(R.np.rate) + ' / ' + pc(R.np.rate), won(e.np), won(r.np), won(e.np + r.np)] },
      { c: [['건강보험', '기준 ' + won(s.hiBase) + '원'], '3.595% / 3.595%', won(e.hi), won(r.hi), won(e.hi + r.hi)] },
      { c: [['장기요양보험', '건강보험료의 ' + pc(R.ltc.ofHi)], '반씩', won(e.ltc), won(r.ltc), won(e.ltc + r.ltc)] },
      { c: [['고용보험', '회사분에 고용안정·직업능력개발 포함'], eiRate, won(e.ei), won(r.ei), won(e.ei + r.ei)] },
      { c: [['산재보험', selName(pane, 'ind') + ' ' + o.ind + '‰ + 출퇴근 0.6‰'], '회사 전액', '0', won(r.ind), won(r.ind)] },
      { c: ['합계', '', won(e.ins), won(r.sum), won(e.ins + r.sum)], cls: 'tot' }
    ];
    var notes = (extraNotes || []).slice();
    if (s.nontax.excess > 0) notes.push(['비과세 한도를 넘는 ' + won(s.nontax.excess) + '원은 과세 급여로 계산했어요.', 'w']);
    if (!o.npBase && s.taxable > R.np.max) notes.push(['국민연금은 기준소득월액 상한 ' + won(R.np.max) + '원까지만 매겨요(' + R.np.period + ').']);
    if (R.year === 2027) notes.push(['2027년 요율(국민연금 10% · 장기요양 13.9% · 고용보험 2.0%)로 계산했어요. 고용보험 2.0%는 법 개정 중이라 바뀔 수 있어요.', 'w']);
    notes.push(['소득세는 근로소득 간이세액표(2026.3.1 시행)로 계산했어요. 연말정산 결과와 다를 수 있어요.']);
    notes.push([ROUNDNOTE]);
    return {
      title: title, cond: cond,
      sum: [S('세전 급여', won(s.gross)), S('공제 합계', won(e.sum)), S('실수령액', won(s.net), '원', true), S('회사 월 인건비', won(s.cost))],
      blocks: [
        { t: 'slip', title: '급여명세서(참고용)', left: { head: ['지급 내역', '지급액'], rows: left, foot: ['지급액 계', won(s.gross)] }, right: { head: ['공제 내역', '공제액'], rows: right, foot: ['공제액 계', won(e.sum)] }, fin: ['차인지급액(실수령액)', won(s.net) + '원'] },
        { t: 'table', title: '4대보험 부담 내역(근로자 / 회사)', head: ['구분', '요율(근로자/회사)', '근로자', '회사', '합계'], num: [2, 3, 4], rows: ins },
        { t: 'table', title: '회사가 쓰는 돈(월)', head: ['항목', '금액'], num: [1], rows: [
          { c: ['세전 급여', won(s.gross)] }, { c: ['회사 부담 4대보험', won(r.sum)] }, { c: ['월 인건비 합계', won(s.cost)], cls: 'tot' },
          { c: [['퇴직금 적립 참고(월급의 1/12)', '1년 이상 근무하면 퇴직금이 생겨요'], won(s.severanceMonthly)] }] }
      ],
      notes: notes
    };
  }

  var CALC = {
    pay: function (pane, o) {
      showIf(pane, o);
      setLabel(pane, 'amount', o.basis === 'year' ? '연봉(세전)' : '월급(세전)');
      var ntPaid = (o.meal || 0) + (o.car || 0) + (o.child || 0), s, cond, notes = [];
      if (o.mode === 'net') {
        if (o.target <= 0) return err(pane, '급여 계산 결과', '월 실수령액을 입력해주세요.');
        s = C.salaryReverse(salaryInput(o, 0), o.target, 1);
        cond = '실수령액 ' + won(o.target) + '원으로 계산 · ' + ntCond(o) + ' · ' + personCond(o);
        var diff = s.net - o.target;
        notes.push(diff ? ['실수령액 ' + won(o.target) + '원 이상이 되는 가장 작은 세전 급여예요. 간이세액표 구간 때문에 실수령액이 ' + won(diff) + '원 많아요.'] : ['세전 급여 ' + won(s.gross) + '원이면 실수령액이 정확히 ' + won(o.target) + '원이에요.', 'ok']);
        notes.push(['세전 연봉으로는 ' + won(s.gross * 12) + '원(퇴직금 별도)이에요.']);
      } else {
        var monthly = o.basis === 'month' ? o.amount : o.amount / (o.sev13 ? 13 : 12);
        var gross = Math.round(o.inclNT ? monthly : monthly + ntPaid);
        if (gross <= 0) return err(pane, '급여 계산 결과', '금액을 입력해주세요.');
        if (o.inclNT && ntPaid > gross) return err(pane, '급여 계산 결과', '비과세 수당이 월급보다 커요. 금액을 확인해주세요.');
        s = C.salary(salaryInput(o, gross));
        cond = (o.basis === 'month' ? '월급 ' : '연봉 ') + won(o.amount) + '원' + (o.basis === 'year' ? (o.sev13 ? '(퇴직금 포함 ÷13)' : '(÷12)') : '') + ' · ' + ntCond(o) + ' · ' + personCond(o);
        notes.push(['연간 실수령액 약 ' + won(s.net * 12) + '원 · 회사 연간 인건비 약 ' + won(s.cost * 12) + '원(퇴직금 제외)']);
      }
      if (o.npBase || o.hiBase) notes.push(['국민연금·건강보험은 직접 넣은 신고 금액으로 계산했어요.']);
      var sdoc = salaryDoc(s, pane, o, '급여 계산 결과', cond, notes);
      sdoc.xlsx = function () { return payXlsx(o, s); };
      show(pane, sdoc);
    },

    hiset: function (pane, o) {
      showIf(pane, o);
      var mm = C.hiMonths(o.join, o.retire);
      var info = $('.hmh', pane);
      if (!mm) { info.textContent = '보수총액을 나누는 달 수(입사한 달 포함). 비워두면 자동 계산'; $('.hch', pane).textContent = '보험료를 매기는 달 수. 비워두면 자동 계산'; return err(pane, '건강보험 퇴직정산 결과', (o.join && o.retire) ? '퇴직일이 입사일보다 빨라요. 날짜를 확인해주세요.' : '입사일과 퇴직일을 넣어주세요.'); }
      if (mm.year < 2026 || mm.year > 2027) return err(pane, '건강보험 퇴직정산 결과', '이 계산기는 2026 · 2027년 요율만 있어서 2026 · 2027년 퇴직만 계산할 수 있어요.');
      var midJoin = C.D(o.join).getUTCFullYear() === mm.year && C.D(o.join).getUTCDate() !== 1;
      info.textContent = '자동: ' + (mm.workStart + 1) + '월 ~ ' + (mm.endMonth + 1) + '월, ' + mm.workMonths + '개월';
      $('.hch', pane).textContent = '자동: ' + (mm.startMonth + 1) + '월 ~ ' + (mm.endMonth + 1) + '월, ' + mm.months + '개월' + (midJoin ? ' (1일이 아닌 날 입사해 입사한 달은 보험료를 매기지 않아요)' : '');
      var months = o.monthsOv > 0 ? o.monthsOv : mm.workMonths;
      var charge = o.chargeOv > 0 ? o.chargeOv : mm.months;
      if (!(months > 0)) return err(pane, '건강보험 퇴직정산 결과', '근무월수를 확인해주세요.');
      if (!(charge > 0)) return err(pane, '건강보험 퇴직정산 결과', '보험료 부과 월수가 0개월이에요. 입사한 달에 퇴사하면 정산할 보험료가 없을 수 있어요.');
      if (!(o.total > 0)) return err(pane, '건강보험 퇴직정산 결과', '퇴직 연도 보수총액을 넣어주세요.');
      var paidHi, paidLtc, pm;
      if (o.paidMode === 'direct') { paidHi = o.paidHi || 0; paidLtc = o.paidLtc || 0; }
      else { pm = C.hiMonthlyPaid(o.base || 0); paidHi = pm.hi * charge; paidLtc = pm.ltc * charge; }
      var r = C.hiSettle({ total: o.total, months: months, chargeMonths: charge, paidHi: paidHi, paidLtc: paidLtc });
      var sign = function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + won(Math.abs(v)); };
      var verdict = r.diff > 0 ? '추가로 낼 금액' : r.diff < 0 ? '돌려받을 금액' : '정산 차액';
      var rows = [
        { c: ['건강보험료', won(r.hiDue), won(r.paidHi), sign(r.hiDiff)] },
        { c: ['장기요양보험료', won(r.ltcDue), won(r.paidLtc), sign(r.ltcDiff)] },
        { c: ['합계', won(r.hiDue + r.ltcDue), won(r.paidHi + r.paidLtc), sign(r.diff)], cls: 'tot' }];
      var notes = [];
      notes.push([r.diff > 0 ? '퇴사 달 급여에서 근로자분 ' + won(r.diff) + '원을 추가로 떼고, 회사도 같은 금액을 추가로 내요.' : r.diff < 0 ? '근로자에게 ' + won(-r.diff) + '원을 돌려주고, 회사분도 같은 금액을 돌려받아요.' : '정산할 차액이 없어요.', r.diff > 0 ? 'w' : 'ok']);
      if (r.diff > 0) notes.push(['추가로 낼 근로자분이 보수월액보험료 하한액 이상이면 회사 신청으로 12회 이내 분할납부할 수 있어요.']);
      notes.unshift(['모의계산은 실제 퇴직정산 금액이 아니라 모의계산이니, 꼭 참고 정도만 하시길 바랍니다.', 'w']);
      notes.push(['정산 보수월액은 보수총액 ÷ 근무월수, 내야 할 보험료는 월 보험료(10원 미만 버림) × 부과월수로 계산했어요.']);
      notes.push([ROUNDNOTE]);
      show(pane, { title: '건강보험 퇴직정산 모의계산 결과', cond: o.join + ' 입사 · ' + o.retire + ' 퇴직 · 근무월수 ' + months + '개월 · 부과월수 ' + charge + '개월 · 보수총액 ' + won(o.total) + '원',
        sum: [S('정산 보수월액', won(r.monthly)), S('근무 / 부과월수', months + ' / ' + charge, '개월'), S(verdict + '(근로자)', sign(r.diff), '원', true), S('총 정산(회사 부담 포함)', sign(r.diff * 2))],
        blocks: [
          { t: 'table', title: '1. 정산 보수월액', head: ['항목', '금액'], num: [1], rows: [
            { c: ['퇴직 연도 보수총액', won(o.total)] }, { c: ['근무월수', months + '개월'] },
            { c: [['정산 보수월액', '보수총액 ÷ 근무월수'], won(r.monthly)], cls: 'tot' }] },
          { t: 'table', title: '2. 내야 할 보험료(근로자분)', head: ['항목', '월 보험료', '부과월수', '합계'], num: [1, 2, 3], rows: [
            { c: [['건강보험료', '정산 보수월액 × 3.595%'], won(r.hiM), charge, won(r.hiDue)] },
            { c: [['장기요양보험료', '건강보험료 × ' + pc(R.ltc.ofHi)], won(r.ltcM), charge, won(r.ltcDue)] }] },
          { t: 'table', title: '3. 정산(근로자분)', head: ['항목', '내야 할 보험료', '이미 낸 보험료', '차액'], num: [1, 2, 3], rows: rows }],
        notes: notes,
        xlsx: function () { return hisXlsx(o, mm, r, { months: months, charge: charge, pm: pm }); } });
    },

    table: function (pane, o) {
      var rg = (o.range || '20-100').split('-'), lo = +rg[0], hi = +rg[1], meal = +o.meal || 0, rows = [];
      for (var m = lo; m <= hi; m++) {
        var g = Math.round(m * 1e6 / 12), s = C.salary({ gross: g, nontax: { meal: Math.min(meal, g) }, fam: +o.fam, kids: +o.kids, ratio: 100 }), e = s.emp;
        rows.push({ c: [won(m * 100) + '만', won(g), won(e.np), won(e.hi + e.ltc), won(e.ei), won(e.tax + e.local), won(s.net)], cls: m % 10 === 0 ? 'hl' : '' });
      }
      show(pane, { title: '연봉별 월 실수령액', cond: '가족 ' + o.fam + '명' + (+o.kids ? '(8~20세 자녀 ' + o.kids + '명)' : '') + ' · ' + (meal ? '비과세 식대 월 20만원 포함' : '비과세 없음') + ' · 퇴직금 별도 연봉 ÷ 12',
        blocks: [{ t: 'table', head: ['연봉', '월 세전', '국민연금', '건강+요양', '고용보험', '소득세+지방', '월 실수령액'], num: [0, 1, 2, 3, 4, 5, 6], rows: rows }], notes: [[ROUNDNOTE]] });
    },

    day: function (pane, o) {
      setLabel(pane, 'dayAmount', o.mode === 'net' ? '1일 실지급액' : '세전 일당');
      var picked = dayPicker(pane, o);
      var days = picked ? picked.length : Math.max(1, o.days | 0);
      if (picked) setK(pane, 'days', days);
      if (o.amount <= 0) return err(pane, '일용직 계산 결과', '금액을 입력해주세요.');
      if (!days) return err(pane, '일용직 계산 결과', '근무한 날을 하루 이상 골라주세요.');
      var opt = { days: days, noEI: o.o65 };
      var wage = o.mode === 'net' ? C.dailyReverse({ days: 1, noEI: o.o65 }, o.amount).wage : o.amount; // 1일 기준으로 일당을 정하고
      var one = C.daily({ wage: wage, days: 1, noEI: o.o65 });
      var d = o.pay === 'lump' ? C.daily(Object.assign({ wage: wage }, opt)) // 여러 날을 한 번에 지급
        : { wage: wage, days: days, total: one.total * days, ei: one.ei * days, tax: one.tax * days, local: one.local * days, small: one.small, ded: one.ded * days, net: one.net * days }; // 매일 지급
      var blocks = [{ t: 'table', title: '공제 내역', head: ['항목', '1일 기준', days + '일 합계'], num: [1, 2], rows: [
        { c: ['세전 일당 / 지급총액', won(one.total), won(d.total)] },
        { c: [['고용보험', o.o65 ? '65세 이상 제외' : pc(R.ei.emp)], won(one.ei), won(d.ei)] },
        { c: [['소득세', '(일당 − 15만원) × 6% × 45%'], won(one.tax), won(d.tax)] },
        { c: [['지방소득세', '소득세의 10%'], won(one.local), won(d.local)] },
        { c: ['공제 합계', won(one.ded), won(d.ded)], cls: 'tot' },
        { c: ['실지급액', won(one.net), won(d.net)], cls: 'tot' }] }];
      if (picked) blocks.push({ t: 'text', text: '근무일(' + days + '일): ' + picked.map(function (x) { return md(x) + '(' + WD[x.getUTCDay()] + ')'; }).join(', ') });
      var notes = [];
      if (d.small) notes.push([o.pay === 'lump' ? '소득세가 1천원 미만이라 떼지 않았어요(소액부징수).' : '하루 소득세가 1천원 미만이라 떼지 않았어요(소액부징수).']);
      notes.push([o.pay === 'lump' ? '여러 날 일당을 한 번에 지급하는 것으로 계산했어요. 소득세 1천원 미만 여부도 지급액 전체로 판단해요.' : '일당을 매일 지급하는 것으로 계산했어요. 하루 소득세가 1천원 미만(일당 약 187,000원 이하)이면 떼지 않아요.']);
      if (days >= 8 || d.total >= 2200000) notes.push(['한 달 8일 이상 또는 220만원 이상이에요. 국민연금·건강보험 확인 대상의 경우, 지급하기 전 꼭 확인하시길 바랍니다.', 'w']);
      else notes.push(['국민연금·건강보험은 넣지 않았어요. 한 달 8일·60시간·220만원 이상이면 국민연금·건강보험 확인 대상이니, 지급하기 전 꼭 확인하시길 바랍니다.', 'w']);
      notes.push(['같은 회사에 3개월 이상(건설공사는 1년 이상) 계속 고용되면 상용직으로 전환해야 해요.', 'w']);
      notes.push([ROUNDNOTE]);
      show(pane, { title: '일용직 계산 결과', cond: (o.ws && o.we ? '근무 ' + o.ws + ' ~ ' + o.we + ' · ' : '') + days + '일' + (o.o65 ? ' · 65세 이상' : '') + (o.pay === 'lump' ? ' · 한 번에 지급' : ' · 매일 지급') + ' · ' + (o.mode === 'net' ? '1일 실지급액 ' + won(o.amount) + '원 기준' : '세전 일당 ' + won(o.amount) + '원 기준'),
        sum: [S('세전 일당', won(d.wage), '원', o.mode === 'net'), S('근무일수', days, '일'), S('1일 실지급액', won(one.net), '원', o.mode !== 'net'), S(days + '일 실지급액', won(d.net))], blocks: blocks, notes: notes });
    },

    dins: function (pane, o) {
      var endEl = $('[data-k="end"]', pane); endEl.disabled = !!o.ongoing;
      var months = buildDinsRows(pane, o);
      var T = '일용직 국민연금·건강보험 판단 결과';
      if (!months) { $('.wlabel', pane).textContent = ''; return err(pane, T, o.start ? '근로 종료일을 넣거나 "아직 근로 중"을 체크해주세요.' : '근로 시작일과 종료일을 넣어주세요.'); }
      // 첫 달 최초 근로일 = 근로 시작일, 마지막 달 최종 근로일 = 근로 종료일(자동, 고칠 수 없음)
      $$('.dinswrap input[data-k$="f"], .dinswrap input[data-k$="l"]', pane).forEach(function (el) { if (el.readOnly) { el.readOnly = false; el.value = ''; } });
      var sD = C.D(o.start), eD = o.ongoing ? null : C.D(o.end);
      function fix(key, s, v) { var el = $('[data-k="r' + key + s + '"]', pane); if (el) { el.value = v; el.readOnly = true; } }
      function daysOf(key) { return num(($('[data-k="r' + key + 'd"]', pane) || {}).value); }
      var fk = months[0].key, lk = months[months.length - 1].key, sDay = sD.getUTCDate();
      fix(fk, 'f', sDay);                                                          // 첫 달 최초 근로일 = 근로 시작일
      var sMonthEnd = new Date(Date.UTC(sD.getUTCFullYear(), sD.getUTCMonth() + 1, 0)).getUTCDate();
      if (sDay === sMonthEnd || daysOf(fk) === 1) fix(fk, 'l', sDay);              // 말일 시작이거나 그 달 1일만 일하면 최종 = 시작일
      if (eD) {
        var eDay = eD.getUTCDate();
        fix(lk, 'l', eDay);                                                        // 마지막 달 최종 근로일 = 근로 종료일
        if (fk === lk) fix(fk, 'l', eDay);
        else if (eDay === 1 || daysOf(lk) === 1) fix(lk, 'f', eDay);               // 1일 종료이거나 그 달 1일만 일하면 최초 = 종료일
      }
      o = read(pane);
      var rows = months.map(function (mm) { var k = 'r' + mm.key; return { y: mm.y, m: mm.m, days: o[k + 'd'] || 0, first: o[k + 'f'] || 0, last: o[k + 'l'] || 0, hours: o[k + 'h'] || 0, income: o[k + 'i'] || 0 }; });
      var r = C.dailyInsurance({ start: o.start, end: o.end, ongoing: o.ongoing, cons: o.kind === 'cons', birth: o.birth, rows: rows, manHI: o.manHI, npWish: o.npWish });
      var fmt = function (d) { return d ? C.ymd(d).replace(/-/g, '.') : '-'; };
      var w0 = r.wins && r.wins[0];
      $('.wlabel', pane).textContent = w0 ? '[' + fmt(C.D(o.start)).slice(2) + ' ~ ' + fmt(w0.wEnd).slice(2) + ']' : '';
      if (r.error) return err(pane, T, r.error);
      var res = [];
      function lines(name, list, exempt) {
        if (exempt) return res.push({ c: [name, '제외', '-', '-', exempt] });
        if (!list.length) {
          var why = '1개월 이상 근로하면서 8일 이상 일한 달이 없음';
          if (name === '국민연금') {
            var m0 = r.months[0], m1 = r.months[1];
            why = m0 && m0.np ? '근로 시작 월(시작일~말일)은 충족했지만 다음 달' + (m1 ? '(' + m1.y + '.' + (m1.m + 1) + '월)' : '') + ' 1일~말일 요건(8일·' + (o.kind === 'cons' ? '' : '60시간·') + '220만원) 미충족 → 1개월 이상 계속 근로 요건 미충족'
              : '근로 시작 월과 그 뒤 어느 달에도 요건(8일·' + (o.kind === 'cons' ? '' : '60시간·') + '220만원)을 채우지 않음';
          }
          return res.push({ c: [name, '비대상', '-', '-', why] });
        }
        list.forEach(function (x, n) {
          if (x.unknown) return res.push({ c: [name, '판단 필요', '-', '-', '첫 1개월이 두 달에 걸쳐 자동 판단이 안 돼요. 위 3번에서 예/아니오를 골라주세요.'], cls: 'hl' });
          res.push({ c: [n ? name + '(' + (n + 1) + ')' : name, n ? '재취득' : '대상', fmt(x.acq), x.lost ? fmt(x.lost) : '근로 중', x.basis] });
        });
      }
      lines('건강보험', r.hi); lines('국민연금', r.np, r.npExempt);
      var taxLabel = { daily: '일용', regular: '상용 전환', watch: '일용(확인)' }[r.tax.status];
      res.push({ c: ['소득세', taxLabel, '-', '-', r.tax.basis], cls: r.tax.status === 'regular' ? 'hl' : '' });
      var mrows = [];
      r.wins.forEach(function (w, n) {
        var st = r.episodes[n].start;
        mrows.push({ c: [['건강보험 첫 1개월' + (n ? '(재근로)' : ''), fmt(st).slice(2) + '~' + fmt(w.wEnd).slice(2) + (w.amb ? ' · 일부 판단 불가' : '') + (w.how === '직접 선택' ? ' · 직접 선택' : '')], w.sure + (w.amb ? '+' + w.maybe : '') + '일', '', '', '', '', w.v === null ? '?' : w.v ? '충족' : '미충족', '—'] });
      });
      r.months.forEach(function (x, n) {
        var first = x.y === C.D(o.start).getUTCFullYear() && x.m === C.D(o.start).getUTCMonth();
        mrows.push({ c: [[x.y + '.' + ('0' + (x.m + 1)).slice(-2), first ? '시작일~말일' : ''], (x.r.days || 0) + '일', x.r.first ? x.r.first + '일' : '-', x.r.last ? x.r.last + '일' : '-', wonD(x.r.hours || 0), won(x.r.income || 0), x.hi ? '8일 이상' : '8일 미만', x.np ? '충족' : '미충족'] });
      });
      var notes = [];
      var hiOn = r.hi.some(function (x) { return x.acq; }), npOn = !r.npExempt && r.np.some(function (x) { return x.acq; });
      var target = hiOn || npOn;
      notes.push([hiOn && npOn ? '건강보험과 국민연금 모두 가입 대상이에요.' : hiOn ? '건강보험만 가입 대상이에요. 국민연금은 대상이 아니에요.' : npOn ? '국민연금만 가입 대상이에요. 건강보험은 대상이 아니에요.' : '건강보험·국민연금 모두 가입 대상이 아니에요.', target ? 'w' : 'ok']);
      notes.push([target ? '국민연금·건강보험 확인 대상이에요. 지급하기 전 꼭 확인하시길 바랍니다.' : '국민연금·건강보험 확인 대상의 경우, 지급하기 전 꼭 확인하시길 바랍니다.', 'w']);
      if (r.tax.status === 'regular') notes.push(['같은 회사에 ' + (o.kind === 'cons' ? '1년' : '3개월') + ' 이상 계속 고용됐어요. 일용직이 아니라 상용직으로 전환해야 해요.', 'w']);
      if (r.age60 && !r.npExempt && r.age60 > C.D(o.start) && (!e2() || r.age60 <= e2())) notes.push(['근로기간 중 ' + fmt(r.age60) + '에 만 60세가 돼요. 국민연금 상실 여부를 확인해주세요.']);
      function e2() { return o.ongoing ? null : C.D(o.end); }
      if (r.episodes.length > 1) notes.push(['한 달(1일~말일) 동안 전혀 일하지 않은 달이 있어서, 그 뒤 첫 근로일을 새 최초 근로일로 보고 다시 판단했어요.']);
      if (o.kind === 'cons') notes.push(['건설 일용근로자는 건설현장별로 먼저 판단하고, 현장별로 빠지는 사람은 건설사업장 기준 합산(월 8일·220만원)으로 판단해요. 여러 현장에서 일했다면 합산 기준도 확인해주세요.']);
      notes.push(['국민연금 소득 기준 220만원은 보건복지부장관이 고시하는 금액이에요.']);
      notes.push(['취득·상실일은 참고값이에요. 실제 신고 전에는 세무사무실에 공유해 확인해주세요.']);
      show(pane, { title: T, cond: o.start + ' ~ ' + (o.ongoing ? '근로 중' : o.end) + ' · ' + (o.kind === 'cons' ? '건설' : '일반') + (o.birth ? ' · 생년월일 입력' : ''),
        blocks: [
          { t: 'table', title: '판단 결과', head: ['구분', '판단', '취득일', '상실일', '근거'], num: [], rows: res },
          { t: 'table', title: '달마다 일한 내용과 요건', head: ['근로월', '근로일수', '최초', '최종', '근로시간', '소득', '건강보험', '국민연금'], num: [1, 2, 3, 4, 5], rows: mrows }],
        notes: notes });
    },

    biz: function (pane, o) {
      setLabel(pane, 'bizAmount', o.mode === 'net' ? '실지급액(3.3% 뗀 후)' : '세전 지급액');
      if (o.amount <= 0) return err(pane, '사업소득 계산 결과', '금액을 입력해주세요.');
      var b = o.mode === 'net' ? C.bizReverse(o.amount) : C.biz(o.amount);
      show(pane, { title: '3.3% 사업소득 계산 결과', cond: (o.mode === 'net' ? '실지급액 ' : '세전 지급액 ') + won(o.amount) + '원 기준',
        sum: [S('세전 지급액', won(b.gross), '원', o.mode === 'net'), S('공제 합계', won(b.ded)), S('실지급액', won(b.net), '원', o.mode !== 'net')],
        blocks: [{ t: 'table', head: ['항목', '금액'], num: [1], rows: [{ c: ['세전 지급액', won(b.gross)] }, { c: [['소득세', '3%'], won(b.tax)] }, { c: [['지방소득세', '소득세의 10%'], won(b.local)] }, { c: ['공제 합계', won(b.ded)], cls: 'tot' }, { c: ['실지급액', won(b.net)], cls: 'tot' }] }],
        notes: [['원천징수한 세금은 지급한 달의 다음 달 10일까지 신고·납부해요.'], [ROUNDNOTE]] });
    },

    etc: function (pane, o) {
      setLabel(pane, 'etcAmount', o.mode === 'net' ? '실지급액(세금 뗀 후)' : '세전 지급액');
      if (o.amount <= 0) return err(pane, '기타소득 계산 결과', '금액을 입력해주세요.');
      var b = o.mode === 'net' ? C.etcReverse(o.amount) : C.etc(o.amount);
      var notes = [];
      if (b.exempt) notes.push(['지급액이 125,000원 이하(기타소득금액 5만원 이하)라 과세최저한으로 세금을 떼지 않아요.', 'ok']);
      notes.push(['원천징수한 세금은 지급한 달의 다음 달 10일까지 신고·납부해요.']);
      notes.push([ROUNDNOTE]);
      show(pane, { title: '기타소득 계산 결과', cond: (o.mode === 'net' ? '실지급액 ' : '세전 지급액 ') + won(o.amount) + '원 기준 · 필요경비 60%',
        sum: [S('세전 지급액', won(b.gross), '원', o.mode === 'net'), S('세금 합계', won(b.ded)), S('실지급액', won(b.net), '원', o.mode !== 'net')],
        blocks: [{ t: 'table', head: ['항목', '금액'], num: [1], rows: [
          { c: ['세전 지급액', won(b.gross)] },
          { c: [['필요경비', '지급액의 60%'], won(b.cost)] },
          { c: [['기타소득금액', '지급액 − 필요경비'], won(b.income)] },
          { c: [['소득세', b.exempt ? '과세최저한' : '기타소득금액 × 20%'], won(b.tax)] },
          { c: [['지방소득세', '소득세의 10%'], won(b.local)] },
          { c: ['세금 합계', won(b.ded)], cls: 'tot' }, { c: ['실지급액', won(b.net)], cls: 'tot' }] }],
        notes: notes });
    },

    hol: function (pane, o) {
      showIf(pane, o);
      if (!(o.hourly > 0)) return err(pane, '주휴수당 계산 결과', '시급을 입력해주세요.');
      if (o.unit === 'month') {
        var weeks = [], total = 0, sumH = 0, n = 0;
        for (var w = 1; w <= 5; w++) {
          var hh = (o['w' + w + 'h'] || 0) + (+o['w' + w + 'm'] || 0) / 60;
          if (!(hh > 0)) continue;
          n++; sumH += Math.min(40, hh);
          weeks.push({ w: w, h: hh, att: o['w' + w + 'a'] });
        }
        if (!n) return err(pane, '주휴수당 계산 결과', '주차별 근무시간을 넣어주세요.');
        var avg = sumH / n, rows = [];
        weeks.forEach(function (x, idx) {
          var last = idx === weeks.length - 1;
          var r = C.holidayPay({ hourly: o.hourly, weekHOv: x.h, attended: x.att, continuing: last ? o.cont : true });
          var why = !r.eligibleHours ? '15시간 미만' : !x.att ? '결근 있음' : (last && !o.cont) ? '그 주 퇴사' : '';
          total += r.pay;
          rows.push({ c: [[x.w + '주차', why ? '미발생: ' + why : ''], [wonD(Math.min(40, x.h)) + '시간', x.h > 40 ? '입력 ' + wonD(x.h) + '시간 중 40시간' : ''], wonD(r.ok ? r.holidayH : 0) + '시간', won(r.pay)] });
        });
        rows.push({ c: ['합계', wonD(sumH) + '시간', '', won(total)], cls: 'tot' });
        var notes = [['주별로 15시간 이상·개근이면 그 주 주휴수당이 생겨요. 주휴시간 = 주 소정근로시간 ÷ 40 × 8(최대 8시간).']];
        notes.push(['15시간 기준은 원칙적으로 4주 평균으로 판단해요. 이번 입력의 주 평균은 ' + wonD(avg) + '시간이에요.' + (avg >= 15 ? '' : ' 평균이 15시간 미만이면 주휴수당 대상이 아닐 수 있어요.'), avg >= 15 ? '' : 'w']);
        notes.push([ROUNDNOTE]);
        return show(pane, { title: '주휴수당 계산 결과(월단위)', cond: '시급 ' + won(o.hourly) + '원 · ' + n + '주',
          sum: [S('주 평균 근무시간', wonD(avg), '시간'), S('한 달 주휴수당', won(total), '원', true)],
          blocks: [{ t: 'table', head: ['주차', '소정근로시간', '주휴시간', '주휴수당'], num: [1, 2, 3], rows: rows }], notes: notes });
      }
      var r = C.holidayPay({ hourly: o.hourly, dayH: o.dayH, wdays: o.wdays, weekHOv: o.weekHOv, attended: o.att, continuing: o.cont });
      if (!(r.raw > 0)) return err(pane, '주휴수당 계산 결과', '근무시간을 입력해주세요.');
      var reasons = [];
      if (!r.eligibleHours) reasons.push('주 소정근로시간이 15시간 미만');
      if (!o.att) reasons.push('개근하지 않음');
      if (!o.cont) reasons.push('그 주에 퇴사');
      var notes2 = [r.ok ? ['주휴수당 요건을 갖췄어요.', 'ok'] : ['주휴수당이 생기지 않아요: ' + reasons.join(', '), 'w']];
      if (r.over40) notes2.push(['주 소정근로시간 ' + wonD(r.raw) + '시간 중 40시간만 반영했어요. 넘는 시간은 연장근로수당으로 따로 계산해요.', 'w']);
      notes2.push(['월 환산은 1년 365일 ÷ 7일 ÷ 12개월(약 4.345주)로 계산했어요.']);
      notes2.push([ROUNDNOTE]);
      show(pane, { title: '주휴수당 계산 결과', cond: '시급 ' + won(o.hourly) + '원 · 주 ' + wonD(r.raw) + '시간' + (o.weekHOv > 0 ? '' : '(1일 ' + wonD(o.dayH) + '시간 × ' + wonD(o.wdays) + '일)'),
        sum: [S('주휴시간', wonD(r.ok ? r.holidayH : 0), '시간'), S('1주 주휴수당', won(r.pay), '원', true), S('월 환산 주휴수당', won(r.ok ? r.monthHoliday : 0))],
        blocks: [{ t: 'table', head: ['항목', '금액'], num: [1], rows: [
          { c: [['1주 근로 임금', '시급 × ' + wonD(r.weekH) + '시간'], won(r.weekWage)] },
          { c: [['1주 주휴수당', r.eligibleHours ? '시급 × 주휴 ' + wonD(r.holidayH) + '시간(주 소정 ÷ 40 × 8)' : '주 15시간 미만이라 없음'], won(r.pay)] },
          { c: ['1주 합계(주급)', won(r.weekTotal)], cls: 'tot' }] }],
        notes: notes2 });
    },

    hours: function (pane, o) {
      var r = C.holidayPay({ hourly: R.minWage[2026], dayH: o.dayH, wdays: o.wdays, weekHOv: o.weekHOv });
      if (!(r.raw > 0)) return err(pane, '근로시간 계산 결과', '근무시간을 입력해주세요.');
      var notes = [];
      if (r.over40) notes.push(['주 ' + wonD(r.raw) + '시간 중 40시간만 소정근로시간으로 봤어요. 넘는 시간은 연장근로예요.', 'w']);
      if (!r.eligibleHours) notes.push(['주 15시간 미만이라 주휴시간이 없어요(주휴수당·연차 미적용).', 'w']);
      notes.push(['월 소정근로시간 = (주 소정근로시간 + 주휴시간) × 365 ÷ 7 ÷ 12, 소수점은 반올림했어요.']);
      show(pane, { title: '근로시간 계산 결과', cond: '주 ' + wonD(r.raw) + '시간' + (o.weekHOv > 0 ? '' : '(1일 ' + wonD(o.dayH) + '시간 × ' + wonD(o.wdays) + '일)'),
        sum: [S('주 소정근로시간', wonD(r.weekH), '시간'), S('주휴시간', wonD(r.holidayH), '시간'), S('월 소정근로시간', r.monthHR, '시간', true)],
        blocks: [
          { t: 'table', head: ['항목', '시간'], num: [1], rows: [
            { c: [['주 소정근로시간', r.over40 ? '최대 40시간' : ''], wonD(r.weekH) + '시간'] },
            { c: [['주휴시간', r.eligibleHours ? '주 소정 ÷ 40 × 8' : '주 15시간 미만'], wonD(r.holidayH) + '시간'] },
            { c: [['주 유급시간', '주 소정 + 주휴'], wonD(r.weekH + r.holidayH) + '시간'] },
            { c: [['월 소정근로시간(유급)', wonD(r.monthH) + '시간 → 반올림'], r.monthHR + '시간'], cls: 'tot' },
            { c: [['연간 유급시간', '주 유급시간 × 365 ÷ 7'], wonD(Math.round((r.weekH + r.holidayH) * 365 / 7 * 100) / 100) + '시간'] }] },
          { t: 'table', title: '이 근로시간의 최저임금 월급', head: ['연도', '최저시급', '월급(최저)'], num: [1, 2], rows: [
            { c: ['2026년', won(R.minWage[2026]), won(R.minWage[2026] * r.monthHR)] },
            { c: ['2027년', won(R.minWage[2027]), won(R.minWage[2027] * r.monthHR)] }] }],
        notes: notes });
    },

    annual: function (pane, o) {
      var asof = o.asof || C.ymd(new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())));
      var r = C.annualLeave(o.join, asof, o.basis);
      if (r.error) return err(pane, '연차 발생일수 계산 결과', r.error);
      var ST = { active: '사용 가능', expired: '기간 지남', future: '발생 예정' };
      var rows = r.rows.filter(function (x) { return x.status !== 'future' || x === r.next; }).map(function (x) {
        return { c: [[x.kind, x.note], C.ymd(x.when), wonD(x.days) + '일', C.ymd(x.until), ST[x.status]], cls: x.status === 'active' ? 'hl' : '' };
      });
      var notes = [];
      if (C.D(o.join) < C.D('2017-05-30')) notes.push(['2017년 5월 29일 이전 입사자는 1년 미만 연차를 1년차 연차에서 빼던 옛 규정이 적용될 수 있어요. 세무사무실이나 노무 사무실에 확인해주세요.', 'w']);
      if (o.basis === 'fiscal') notes.push(['입사 연도 비례 연차는 소수점까지 표시했어요. 소수점은 회사 규정에 따르되, 근로자에게 유리하게 올려 주는 경우가 많아요.']);
      notes.push(['표의 "사용 기한"까지 쓰지 않은 연차는 회사가 사용 촉진을 하지 않았다면 연차수당으로 정산해요.']);
      notes.push(['실제로 사용한 연차는 빼지 않았어요.']);
      show(pane, { title: '연차 발생일수 계산 결과', cond: o.join + ' 입사 · ' + asof + ' 기준 · ' + (o.basis === 'fiscal' ? '회계연도(1월 1일) 기준' : '입사일 기준'),
        sum: [S('근무일수', won(r.workDays), '일'), S('근속', r.years + '년 ' + r.months, '개월'), S('지금 사용 가능한 연차', wonD(r.active), '일', true), S('다음 발생', r.next ? C.ymd(r.next.when).slice(2).replace(/-/g, '.') : '-', r.next ? ' ' + wonD(r.next.days) + '일' : '')],
        blocks: [{ t: 'table', title: '연차 발생표', head: ['구분', '발생일', '일수', '사용 기한', '상태'], num: [2], rows: rows }],
        notes: notes });
    },

    age: function (pane, o) {
      var T = '청년 · 60세 나이 요건 판정 결과';
      var r = C.ageReq({ birth: o.birth, base: o.base, ms: o.ms, me: o.me, keepYears: o.size });
      if (r.empty) { DOCS[pane.id] = null; $('[data-out]', pane).innerHTML = '<div class="r-head"><h3>' + T + '</h3></div><p class="muted">생년월일과 기준일을 넣어주세요.</p>'; return; }
      if (r.error) return err(pane, T, r.error);
      var OK = ['해당', '', 'ok'], NO = ['해당 없음', '', 'w'], LATE = ['취업 기한 지남', '', 'w'];
      var ym = function (d) { return d.getUTCFullYear() + '년 ' + (d.getUTCMonth() + 1) + '월분까지'; };
      var lateTxt = r.empEnd.replace(/-/g, '.') + '까지 취업분만';
      var rows = [
        { c: [['창업중소기업 감면 · 청년창업', '조특법 §6① · 시행령 §5①'], '창업 당시 15~34세 (병역 6년 한도 차감)', r.youth ? OK : NO, '법인은 대표자가 최대주주'] },
        { c: [['중소기업 취업자 감면 · 청년', '조특법 §30① · 시행령 §27①1'], '계약일 15~34세 (병역 6년 한도 차감)', r.youth ? (r.empLate ? LATE : OK) : NO, r.youth ? (r.empLate ? lateTxt : '90% · ' + ym(r.empYouthEnd)) : ''] },
        { c: [['중소기업 취업자 감면 · 60세 이상', '조특법 §30① · 시행령 §27①2'], '계약일 60세 이상 (병역 차감 없음)', r.old ? (r.empLate ? LATE : OK) : NO, r.old ? (r.empLate ? lateTxt : '70% · ' + ym(r.empOldEnd)) : ''] },
        { c: [['통합고용세액공제 · 청년', '조특법 §29의8① · 시행령 §26의8④1'], '매월 말 15~34세 (병역 차감) · 계약 때 34세 이하면 ' + r.keep + '년간', r.youth ? OK : NO, r.youth ? C.ymd(r.tgUntil) + '까지 청년' + (r.tgExt ? ' (' + r.keep + '년 특례)' : '') : ''] },
        { c: [['통합고용세액공제 · 60세 이상', '조특법 §29의8① · 시행령 §26의8④3'], '계약일 60세 이상', r.old ? OK : NO, ''] }
      ];
      var blocks = [{ t: 'table', title: '감면 · 공제별 판정', cls: 'fix', cols: [33, 34, 13, 20], head: ['감면 · 공제', '나이 요건', '판정', '참고'], rows: rows }];
      if (r.youth) blocks.push({ t: 'table', title: '통합고용 연도별 청년 인정 (매월 말 현재)', cls: 'fix', cols: [12, 52, 14, 22], head: ['연도', '1월 ~ 12월', '청년 개월', '달'], num: [2],
        rows: r.years.map(function (x) { return { c: [x.year + '년', { bar: x.st }, x.months + '개월', !x.months ? '-' : x.from === x.to ? x.from + '월' : x.from + '~' + x.to + '월'] }; }) });
      if (r.youth) blocks.push({ t: 'legend', items: [
        ['y', '= 34세 이하(병역 뺀 나이) ' + C.ymd(r.youthLast) + '까지'],
        ['k', r.tgExt ? '= 34세를 넘었지만 계약 당시 34세 이하라 계약일부터 ' + r.keep + '년간(' + C.ymd(r.tgUntil) + '까지) 청년으로 봄 (조특법 시행령 §26의8④1 후단)'
          : '= 해당 없음 · 34세 이하 기간이 계약일부터 ' + r.keep + '년보다 길어 ' + r.keep + '년 특례 없이 나이로 청년']] });
      var notes = [];
      if (r.milErr) notes.push([r.milErr, 'w']);
      if (r.capped) notes.push(['병역 기간 6년 초과 · 6년까지만 차감', 'w']);
      if (r.empLate && (r.youth || r.old)) notes.push(['중소기업 취업자 감면은 ' + lateTxt + ' (연장 개정 여부 확인)', 'w']);
      notes.push(['취업자 감면 연 200만원 한도 · 감면 기간은 처음 감면받은 취업일부터']);
      if (r.youth) notes.push(['청년 상시근로자 수 = 청년 개월 ÷ 그해 개월 수 · 매월 말 근무 중인 달만 셈']);
      show(pane, { title: T, nolink: true,
        cond: '생년월일 ' + o.birth + ' · 기준일 ' + o.base + (r.mil ? ' · 병역 ' + o.ms + ' ~ ' + o.me + ' · 병역 뺀 생일 ' + C.ymd(r.adjBirth) : ''),
        sum: [S('만 나이', r.real, '세'), S('차감 병역 기간', won(r.mil), '일'), S('병역 뺀 나이', r.adj, '세', true), S('34세 이하 마지막 날', C.ymd(r.youthLast), ''), S('60세 되는 날', C.ymd(r.at60), '')],
        blocks: blocks, notes: notes });
    },

    ord: function (pane, o) {
      var dayH = o.dayH || 8, wdays = o.wdays || 5, weekH = dayH * wdays;
      var holiday = weekH >= 15 ? Math.min(8, weekH / 40 * 8) : 0;
      var auto = C.monthlyHours(weekH), hours = o.hoursOv > 0 ? o.hoursOv : auto;
      var mh = $('.mh', pane); if (mh) mh.textContent = '비워두면 자동 계산: 주 ' + wonD(weekH) + '시간 + 주휴 ' + wonD(holiday) + '시간 → 월 ' + auto + '시간';
      var bonusM = (o.bonusY || 0) / 12, ordM = (o.base || 0) + (o.fixed || 0) + bonusM;
      if (ordM <= 0) return err(pane, '통상임금 계산 결과', '월 기본급을 입력해주세요.');
      var hourly = C.unit(ordM / hours, o.round), daily = C.unit(hourly * dayH, o.round);
      var rows = [{ c: ['월 기본급', won(o.base || 0)] }, { c: ['월 고정수당', won(o.fixed || 0)] }];
      if (o.bonusY) rows.push({ c: [['정기상여금 월 환산', '연 ' + won(o.bonusY) + ' ÷ 12'], won(bonusM)] });
      rows.push({ c: ['월 통상임금', won(ordM)], cls: 'tot' });
      show(pane, { title: '통상임금 계산 결과', cond: '1일 ' + wonD(dayH) + '시간 · 주 ' + wonD(wdays) + '일',
        sum: [S('시간당 통상임금', wonD(hourly), '원', true), S('1일 통상임금', wonD(daily)), S('월 통상임금', won(ordM))],
        blocks: [
          { t: 'table', title: '근로시간', head: ['항목', '시간'], num: [1], rows: [{ c: ['주 소정근로시간', wonD(weekH) + '시간'] }, { c: [['주휴시간', '주 15시간 이상이면 생겨요'], wonD(holiday) + '시간'] }, { c: [['월 소정근로시간', o.hoursOv > 0 ? '직접 입력' : '(주 소정 + 주휴) × 365 ÷ 7 ÷ 12'], wonD(hours) + '시간'], cls: 'tot' }] },
          { t: 'table', title: '월 통상임금', head: ['항목', '금액'], num: [1], rows: rows },
          { t: 'calc', title: '계산식', lines: ['시간당 통상임금 = ' + won(ordM) + ' ÷ ' + wonD(hours) + '시간 = ' + wonD(hourly) + '원', '1일 통상임금   = ' + wonD(hourly) + ' × ' + wonD(dayH) + '시간 = ' + wonD(daily) + '원'] }],
        notes: [['통상시급은 연장·야간·휴일수당, 1일 통상임금은 연차수당 계산에 써요.'], [ROUNDNOTE]] });
    },

    sev: function (pane, o) {
      var a = C.D(o.join), b = C.D(o.last);
      var info = $('.svcinfo', pane);
      if (a && b && b >= a) { var dd = C.daysBetween(a, b) - (o.excl | 0), mm = C.monthsDiff(a, b) + 1; info.textContent = '재직일수 ' + won(dd) + '일 (약 ' + Math.floor(mm / 12) + '년 ' + (mm % 12) + '개월)'; }
      var p = buildSegs(pane, o);
      if (!p) return err(pane, '퇴직금 계산 결과', '입사일과 마지막 근무일을 확인해주세요.');
      o = read(pane);
      var amts = p.segs.map(function (s, i) { return (o['s' + i + 'b'] || 0) + (o['s' + i + 'o'] || 0); });
      if (!amts.some(function (x) { return x > 0; })) return err(pane, '평균임금 · 퇴직금 계산 결과', '퇴직 전 3개월 동안 받은 임금을 넣어주세요.');
      var ord = o.ord || 0;
      var s = C.severance({ join: o.join, lastDay: o.last, excludeDays: o.excl | 0, segAmounts: amts, bonus: o.bonus, leavePay: o.leaveP, ordinaryMonthly: ord, hours: 209, dayHours: 8, round: o.round });
      if (s.error) return err(pane, '퇴직금 계산 결과', s.error);
      var aw = s.aw, t = s.rt;
      var segRows = p.segs.map(function (sg, i) {
        return { c: [[C.ymd(sg.start).slice(2).replace(/-/g, '.') + ' ~ ' + C.ymd(sg.end).slice(5).replace('-', '.'), sg.full ? '' : '한 달이 안 되는 기간'], sg.days + '일', won(o['s' + i + 'b'] || 0), won(o['s' + i + 'o'] || 0), won(amts[i])] };
      });
      var sumB = p.segs.reduce(function (x, sg, i) { return x + (o['s' + i + 'b'] || 0); }, 0), sumO = p.segs.reduce(function (x, sg, i) { return x + (o['s' + i + 'o'] || 0); }, 0);
      segRows.push({ c: ['3개월 합계', p.days + '일', won(sumB), won(sumO), won(aw.wages)], cls: 'tot' });
      var avgRows = [{ c: ['3개월 임금총액', won(aw.wages)] }];
      if (o.bonus) avgRows.push({ c: [['상여금 3/' + aw.bonusMonths, (aw.bonusMonths < 12 ? '근무 ' + aw.bonusMonths + '개월 동안 ' : '1년 ') + won(o.bonus) + ' × 3/' + aw.bonusMonths], won(o.bonus * 3 / aw.bonusMonths)] });
      if (o.leaveP) avgRows.push({ c: [['연차수당 3/12', '1년 ' + won(o.leaveP) + ' × 3/12'], won(o.leaveP * 3 / 12)] });
      avgRows.push({ c: [['1일 평균임금', won(aw.wages + aw.add) + ' ÷ ' + p.days + '일'], wonD(aw.avg)], cls: 'tot' });
      if (ord) avgRows.push({ c: [['1일 통상임금(비교)', won(ord) + ' ÷ 209 × 8'], wonD(aw.ordDay)] });
      avgRows.push({ c: [['퇴직금에 쓸 1일 임금', aw.usedOrdinary ? '평균임금이 적어서 통상임금 적용' : '평균임금 적용'], wonD(aw.applied)], cls: 'tot' });
      var notes = [];
      if (s.under1y) notes.push(['재직기간이 1년 미만이라 퇴직금 지급 대상이 아닐 수 있어요.', 'w']);
      notes.push(['퇴직금에서 건강보험·고용보험 정산분은 빼지 않았어요. 퇴사 달 급여에서 따로 정산해요.']);
      notes.push([ROUNDNOTE]);
      show(pane, { title: '평균임금 · 퇴직금 계산 결과', cond: o.join + ' 입사 ~ ' + o.last + ' 퇴사 · 재직 ' + won(s.days) + '일',
        xlsx: function () { return sevXlsx(o, p, s, amts, notes); },
        sum: [S(aw.usedOrdinary ? '적용 1일 임금(통상)' : '1일 평균임금', wonD(aw.applied)), S('퇴직금(세전)', won(s.pay)), S('퇴직소득세+지방세', won(t.tax + t.local)), S('실지급액', won(s.net), '원', true)],
        blocks: [
          { t: 'table', title: '1. 퇴직 전 3개월 임금', head: ['기간', '일수', '기본급', '기타수당', '합계'], num: [1, 2, 3, 4], rows: segRows },
          { t: 'table', title: '2. 1일 평균임금', head: ['항목', '금액'], num: [1], rows: avgRows },
          { t: 'table', title: '3. 퇴직금', head: ['항목', '금액'], num: [1], rows: [
            { c: [['재직일수', o.join + ' ~ ' + o.last + (o.excl ? ', 제외 ' + o.excl + '일' : '')], won(s.days) + '일'] },
            { c: [['퇴직금', wonD(aw.applied) + ' × ' + won(s.days) + '일 × 30 ÷ 365'], won(s.pay)], cls: 'tot' }] },
          { t: 'table', title: '4. 퇴직소득세', head: ['항목', '금액'], num: [1], rows: [
            { c: [['근속연수', '1년 미만 끝수는 1년'], t.years + '년'] }, { c: ['근속연수공제', won(t.serviceDed)] },
            { c: [['환산급여', '(퇴직금 − 근속연수공제) × 12 ÷ 근속연수'], won(t.conv)] }, { c: ['환산급여공제', won(t.convDed)] },
            { c: ['과세표준', won(t.base)] }, { c: ['환산산출세액', won(t.convTax)] },
            { c: [['퇴직소득세', '환산산출세액 × 근속연수 ÷ 12'], won(t.tax)] }, { c: [['지방소득세', '소득세의 10%'], won(t.local)] },
            { c: ['세금 합계', won(t.tax + t.local)], cls: 'tot' }, { c: ['퇴직금 실지급액', won(s.net)], cls: 'tot' }] }],
        notes: notes });
    },

    leave: function (pane, o) {
      if (o.ord <= 0) return err(pane, '연차수당 계산 결과', '월 통상임금을 입력해주세요.');
      var l = C.leavePay({ ordinaryMonthly: o.ord, hours: o.hours || 209, dayHours: o.dayH || 8, days: o.days, round: o.round });
      show(pane, { title: '연차수당 계산 결과', cond: '월 통상임금 ' + won(o.ord) + '원 · 남은 연차 ' + o.days + '일',
        sum: [S('통상시급', wonD(l.hourly)), S('1일 통상임금', wonD(l.daily)), S('연차수당', won(l.pay), '원', true)],
        blocks: [{ t: 'calc', title: '계산식', lines: ['시급        = ' + won(o.ord) + ' ÷ ' + (o.hours || 209) + ' = ' + wonD(l.hourly) + '원', '1일 통상임금 = ' + wonD(l.hourly) + ' × ' + (o.dayH || 8) + ' = ' + wonD(l.daily) + '원', '연차수당    = ' + wonD(l.daily) + ' × ' + o.days + '일 = ' + won(l.pay) + '원'] }],
        notes: [['연차수당도 근로소득이라, 지급하는 달 급여에 더해서 4대보험·소득세를 계산해요.'], [ROUNDNOTE]] });
    },

    prorate: function (pane, o) {
      // 중도입사 → 종료일 = 그 달 말일 · 중도퇴사 → 시작일 = 그 달 1일 (자동 칸은 고칠 수 없게)
      var sEl = $('[data-k="s"]', pane), eEl = $('[data-k="e"]', pane);
      sEl.readOnly = o.ins === 'out'; eEl.readOnly = o.ins === 'in';
      if (o.ins === 'in' && o.s) { var sd0 = C.D(o.s); o.e = new Date(Date.UTC(sd0.getUTCFullYear(), sd0.getUTCMonth() + 1, 0)).toISOString().slice(0, 10); eEl.value = o.e; }
      if (o.ins === 'out' && o.e) { o.s = o.e.slice(0, 8) + '01'; sEl.value = o.s; }
      if (!o.s || !o.e) return err(pane, '일할계산 결과', o.ins === 'in' ? '근무 시작일(입사일)을 넣어주세요.' : o.ins === 'out' ? '근무 종료일(퇴사일)을 넣어주세요.' : '근무 시작일과 종료일을 넣어주세요.');
      var p = C.prorate(o.s, o.e, o.method);
      if (p.error) return err(pane, '일할계산 결과', p.error);
      var items = [{ n: '기본급', tax: true, a: o.i_base || 0, pr: true }, { n: '식대', tax: false, a: o.i_meal || 0, pr: true }];
      for (var i = 0; i < (+o.xc || 0); i++) items.push({ n: (o['x' + i + 'n'] || '').trim() || '수당', tax: o['x' + i + 't'] !== '0', a: o['x' + i + 'a'] || 0, pr: o['x' + i + 'p'] !== false });
      var rows = [], tm = 0, tp = 0, taxP = 0, taxM = 0, fixed = false;
      items.forEach(function (it) {
        it.v = it.pr ? Math.floor(it.a * p.ratio + 1e-7) : it.a;
        if (!it.a) return;
        var v = it.v;
        tm += it.a; tp += v; if (it.tax) { taxP += v; taxM += it.a; } if (!it.pr) fixed = true;
        rows.push({ c: [[it.n, (it.tax ? '과세' : '비과세') + (it.pr ? '' : ' · 일할 제외')], won(it.a), won(v)] });
      });
      rows.push({ c: ['합계', won(tm), won(tp)], cls: 'tot' });
      // 비과세 한도 (엑셀 proXlsx 와 같게): 식대 · 자가운전(그 밖의 비과세) 월 한도 · 출산·보육 자녀 1명분 → 넘는 돈은 과세 (이번 달은 일할된 금액 기준)
      var ntL = { meal: R.nontax.meal, car: R.nontax.car, child: R.nontax.childPer }, ntP = { meal: 0, car: 0, child: 0 }, ntM = { meal: 0, car: 0, child: 0 };
      items.forEach(function (it, i) { if (!it.a || it.tax) return; var k = i === 1 ? 'meal' : /보육|출산/.test(it.n) ? 'child' : 'car'; ntP[k] += it.v; ntM[k] += it.a; });
      var overP = 0, overM = 0;
      ['meal', 'car', 'child'].forEach(function (k) { overP += Math.max(0, ntP[k] - ntL[k]); overM += Math.max(0, ntM[k] - ntL[k]); });
      taxP += overP; taxM += overM;

      // 4대보험 구분: 1일 시작 + 말일 전 종료 = 중도퇴사, 그 밖에 중간 시작 = 중도입사
      // 국민연금·건강보험: 취득일(1일 제외)이 속한 달 다음 달부터 상실일 전날이 속한 달까지 → 중도입사 달은 없음, 퇴사 달은 보수월액 기준 한 달치(일할 없음)
      var sd = C.D(o.s).getUTCDate(), ed = C.D(o.e).getUTCDate(), kind = o.ins;
      if (kind !== 'in' && kind !== 'out') kind = sd === 1 ? (ed === p.monthDays ? 'full' : 'out') : 'in';
      if (kind === 'in' && sd === 1) kind = 'full'; // 1일 입사 = 그 달부터 국민연금 · 건강보험 부과 (한 달 전체)
      var kindName = { in: '중도입사', out: '중도퇴사', full: '한 달 전체 근무' }[kind];
      var on = kind !== 'in', base = o.ib > 0 ? o.ib : taxM;
      var ibh = $('.ibh', pane); if (ibh) ibh.textContent = o.ib > 0 ? '직접 넣은 보수월액으로 계산' : '비워두면 월 과세 금액 합계(' + won(taxM) + '원)로 계산';
      var npB = on && base > 0 ? Math.min(R.np.max, Math.max(R.np.min, Math.floor(base / 1000) * 1000)) : 0;
      var np = C.floor10(npB * R.np.rate);
      // 건강보험: 퇴사 달은 이번 달 과세 지급액(일할)으로 공제 · 차이는 퇴직정산에서 (하한 적용 안 함)
      var hiOut = kind === 'out', hiB = !on ? 0 : hiOut ? taxP : base;
      var hi = hiB > 0 ? Math.min(R.hi.capEach, hiOut ? C.floor10(hiB * R.hi.rate) : Math.max(C.floor10(hiB * R.hi.rate), R.hi.floorTotal / 2)) : 0;
      var ltc = C.floor10(hi * R.ltc.incomeRate / R.hi.total);
      var ei = C.floor10(taxP * R.ei.emp), ins = np + hi + ltc + ei;
      var off = on ? null : '미부과';
      var irows = [
        { c: [['국민연금', on ? '보수월액 기준 한 달치' : '입사한 달 없음'], off ? '—' : won(npB), off ? '—' : pc(R.np.rate), off || won(np)] },
        { c: [['건강보험', !on ? '입사한 달 없음' : hiOut ? '이번 달 과세 지급액 · 퇴직정산 따로' : '보수월액 기준 한 달치'], off ? '—' : won(hiB), off ? '—' : pc(R.hi.rate), off || won(hi)] },
        { c: ['장기요양보험', off ? '—' : won(hi), off ? '—' : [(R.ltc.ofHi * 100).toFixed(2) + '%', '건강보험료 대비'], off || won(ltc)] },
        { c: [['고용보험', '이번 달 과세 지급액'], won(taxP), pc(R.ei.emp), won(ei)] },
        { c: ['공제 합계', '', '', won(ins)], cls: 'tot' }];
      // 소득세: 이번 달 실제 과세 지급액(일할 금액)으로 간이세액표 (급여 계산과 같은 calc.js incomeTax)
      // 중도퇴사 달은 중도퇴사 연말정산으로 떼므로 계산 안 함 (소득세 칸도 숨김)
      var noTax = kind === 'out', tfs = $('.itfs', pane); if (tfs) tfs.hidden = noTax;
      var fam = Math.max(1, +o.fam || 1), kids = Math.max(0, +o.kids || 0), ratio = +o.ratio || 100;
      var it = noTax ? { tax: 0, local: 0 } : C.incomeTax(taxP, fam, kids, ratio), itx = it.tax + it.local, ded = ins + itx;
      var famTxt = '가족 ' + fam + '명' + (kids ? ' · 자녀 ' + kids + '명' : '') + (ratio !== 100 ? ' · ' + ratio + '%' : '');
      var trows = [
        { c: [['소득세', '간이세액표 · ' + famTxt], won(taxP), won(it.tax)] },
        { c: [['지방소득세', '소득세의 10%'], won(it.tax), won(it.local)] },
        { c: ['합계', '', won(itx)], cls: 'tot' }];
      var notes = [[noTax ? '원 단위 미만은 버렸어요. 4대보험은 10원 미만을 버렸어요.' : '원 단위 미만은 버렸어요. 4대보험 · 소득세는 10원 미만을 버렸어요.']];
      if (fixed) notes.push(['일할 체크를 푼 수당은 월 금액 그대로 넣었어요.']);
      if (overP) notes.push(['비과세 한도(식대 · 자가운전 월 ' + won(ntL.meal / 10000) + '만원, 출산·보육 자녀 1명당 월 ' + won(ntL.child / 10000) + '만원)를 넘는 ' + won(overP) + '원은 과세로 보고 계산했어요.', 'w']);
      if (noTax) notes.push(['퇴사한 달 소득세는 중도퇴사 연말정산 결과(결정세액 − 이미 뗀 세액)로 떼요. 그래서 여기서는 소득세를 계산하지 않았어요.', 'w']);
      else notes.push(['소득세는 이번 달 실제 과세 지급액(일할한 금액)으로 간이세액표를 봤어요. 과세 지급액이 77만원 미만이면 0원이에요.']);
      notes.push(['국민연금은 보수월액(신고 금액) 기준 한 달치, 고용보험은 이번 달 과세 지급액(비과세 제외)으로 계산했어요.'],
        ['건강보험·장기요양은 퇴사한 달은 이번 달 과세 지급액으로, 그 밖의 달은 보수월액 기준 한 달치로 계산했어요. 퇴사한 달 공단 고지(한 달치)와의 차이는 퇴직정산에서 맞춰요.'],
        ['국민연금·건강보험은 1일 입사가 아니면 입사한 달에는 부과하지 않아요.']);
      if (kind === 'in' && ed !== p.monthDays && o.ins !== 'in') notes.push(['같은 달에 입사하고 퇴사했다면 국민연금 부과 여부를 공단에 확인해주세요.', 'w']);
      // 중도입사: 다음 달부터 한 달 다 근무하면 (만근 급여 예시) – 다음 달이 새해면 새해 요율
      var mk = null;
      if (kind === 'in') {
        var sd1 = C.D(o.s), nm = new Date(Date.UTC(sd1.getUTCFullYear(), sd1.getUTCMonth() + 1, 1)), ny = nm.getUTCFullYear(), cy = R.year;
        C.useYear(ny);
        var npB2 = base > 0 ? Math.min(R.np.max, Math.max(R.np.min, Math.floor(base / 1000) * 1000)) : 0, np2 = C.floor10(npB2 * R.np.rate);
        var hi2 = base > 0 ? Math.min(R.hi.capEach, Math.max(C.floor10(base * R.hi.rate), R.hi.floorTotal / 2)) : 0;
        var ltc2 = C.floor10(hi2 * R.ltc.incomeRate / R.hi.total), ei2 = C.floor10(taxM * R.ei.emp), it2 = C.incomeTax(taxM, fam, kids, ratio);
        mk = { y: ny, m: nm.getUTCMonth() + 1, npB: npB2, np: np2, hi: hi2, ltc: ltc2, ei: ei2, tax: it2.tax, local: it2.local, npR: R.np.rate, hiR: R.hi.rate, ltcR: R.ltc.ofHi, eiR: R.ei.emp };
        mk.ded = np2 + hi2 + ltc2 + ei2 + it2.tax + it2.local;
        C.useYear(cy);
        var yTxt = ny !== cy ? ' (' + ny + '년)' : '';
        var mpay = items.filter(function (x) { return x.a; }).map(function (x) { return { c: [[x.n, x.tax ? '과세' : '비과세'], won(x.a)] }; });
        mpay.push({ c: ['합계', won(tm)], cls: 'tot' });
        var mded = [
          { c: [['국민연금', '보수월액 ' + won(npB2) + ' × ' + pc(mk.npR) + yTxt], won(np2)] },
          { c: [['건강보험', '보수월액 ' + won(base) + ' × ' + pc(mk.hiR)], won(hi2)] },
          { c: [['장기요양보험', '건강보험료 × ' + (mk.ltcR * 100).toFixed(2) + '%' + yTxt], won(ltc2)] },
          { c: [['고용보험', '과세 급여 ' + won(taxM) + ' × ' + pc(mk.eiR) + yTxt], won(ei2)] },
          { c: [['소득세', '간이세액표 · ' + famTxt], won(it2.tax)] },
          { c: [['지방소득세', '소득세의 10%'], won(it2.local)] },
          { c: ['공제 합계', won(mk.ded)], cls: 'tot' }];
        notes.push(['만근 급여 예시는 다음 달부터 한 달 다 근무했을 때 참고 금액이에요. 입사한 달에 없던 국민연금 · 건강보험이 다음 달부터 빠져요.']);
        if (ny !== cy) notes.push(['다음 달이 ' + ny + '년이라 만근 급여 예시는 ' + ny + '년 요율로 계산했어요.' + (ny === 2027 ? ' 고용보험 2027년 요율은 법 개정 중이라 바뀔 수 있어요.' : ''), 'w']);
      }
      notes.push([ROUNDNOTE]);
      var blocks = [{ t: 'table', title: '지급 내역', head: ['항목', '월 금액', '지급 금액'], num: [1, 2], rows: rows },
          { t: 'table', title: '4대보험 공제(근로자 부담) · ' + kindName, head: ['항목', '기준 금액', '요율', '공제액'], num: [1, 2, 3], rows: irows },
          noTax ? null : { t: 'table', title: '소득세 · 지방소득세', head: ['항목', '기준 금액', '공제액'], num: [1, 2], rows: trows }].filter(Boolean);
      if (mk) blocks.push({ t: 'sec', title: '만근 급여 예시', sub: mk.y + '년 ' + mk.m + '월부터 한 달 다 근무하면 · ' + mk.y + '년 요율',
          cond: '월 금액 그대로(일할 없음) · 국민연금 · 건강보험은 보수월액 기준 한 달치',
          sum: [S('지급액(세전)', won(tm)), S('공제 합계(4대보험 + 세금)', won(mk.ded)), S('실수령액', won(tm - mk.ded), '원', true)] },
        { t: 'table', title: '지급 내역', head: ['항목', '지급 금액'], num: [1], rows: mpay },
        { t: 'table', title: '공제 내역', head: ['항목', '공제액'], num: [1], rows: mded });
      show(pane, { title: '일할계산 결과', cond: o.s + ' ~ ' + o.e + ' · ' + p.label + ' · ' + p.num + ' / ' + p.den + (o.method === 'weekday' ? '일(평일)' : '일') + ' (' + (p.ratio * 100).toFixed(2) + '%)',
        sum: noTax ? [S('이번 달 지급액(세전)', won(tp)), S('4대보험 공제', won(ins)), S('공제 후 금액(소득세 전)', won(tp - ins), '원', true)]
          : [S('이번 달 지급액(세전)', won(tp)), S('공제 합계(4대보험 + 세금)', won(ded)), S('실수령액', won(tp - ded), '원', true)],
        blocks: blocks,
        notes: notes,
        xlsx: function () { return proXlsx(o, p, items, kind); } });
    },

    ot: function (pane, o) {
      var auto = o.ord > 0 ? C.unit(o.ord / (o.hours || 209), o.round) : 0;
      var hh = $('.hh', pane); if (hh) hh.textContent = auto ? '통상시급 ' + wonD(auto) + '원' : '';
      var hourly = o.hourly > 0 ? o.hourly : auto;
      if (!hourly) return err(pane, '수당 계산 결과', '통상시급이나 월 통상임금을 입력해주세요.');
      var r = C.overtime(hourly, { ot: o.h_ot, otn: o.h_otn, n: o.h_n, h8: o.h_h8, h8n: o.h_h8n, ho: o.h_ho, hon: o.h_hon }, o.five);
      var rows = r.rows.filter(function (x) { return x.hours; }).map(function (x) { return { c: [x.name, wonD(x.hours) + '시간', Math.round(x.rate * 100) + '%', won(x.amount)] }; });
      rows.push({ c: ['합계', '', '', won(r.total)], cls: 'tot' });
      var notes = [];
      if (!o.five) notes.push(['5인 미만 사업장이라 가산 없이 100%로 계산했어요. 소정근로 중 야간근로는 추가 지급이 없어요.', 'w']);
      notes.push([ROUNDNOTE]);
      show(pane, { title: '연장·야간·휴일수당 계산 결과', cond: (o.five ? '5인 이상' : '5인 미만') + ' 사업장',
        sum: [S('통상시급', wonD(hourly)), S('수당 합계', won(r.total), '원', true)],
        blocks: [{ t: 'table', head: ['구분', '시간', '지급률', '금액'], num: [1, 2, 3], rows: rows }], notes: notes });
    },

    min: function (pane, o) {
      var hours = C.monthlyHours(o.weekH || 40);
      var mh = $('.mh', pane); if (mh) mh.textContent = '월 소정근로시간 ' + hours + '시간(주휴 포함)';
      setLabel(pane, 'minAmount', o.mode === 'hour' ? '시급' : '월 급여(최저임금에 들어가는 임금)');
      var mw = R.minWage[o.year], minMonth = mw * hours;
      if (o.amount <= 0) return err(pane, '최저임금 확인 결과', '금액을 입력해주세요.');
      var hourly = o.mode === 'hour' ? o.amount : o.amount / hours, ok = hourly + 1e-9 >= mw;
      show(pane, { title: '최저임금 확인 결과', cond: o.year + '년 · 주 ' + (o.weekH || 40) + '시간 · ' + (o.mode === 'hour' ? '시급 ' : '월 ') + won(o.amount) + '원',
        sum: [S('환산 시급', wonD(hourly), '원', true), S(o.year + '년 최저시급', won(mw)), S('최저 월급(' + hours + '시간)', won(minMonth))],
        blocks: [{ t: 'text', cls: ok ? 'ok' : 'w', text: ok ? '최저임금(' + won(mw) + '원) 이상이에요.' : '최저임금(' + won(mw) + '원)보다 시급이 ' + wonD(mw - hourly) + '원 적어요. 월 ' + won(Math.ceil((mw - hourly) * hours)) + '원 이상 올려야 해요.' }],
        notes: [[ROUNDNOTE]] });
    }
  };

  /* ---------- 일용직: 근무일 고르기 ---------- */
  function dayPicker(pane, o) {
    var wrap = $('.dayswrap', pane), daysIn = $('[data-k="days"]', pane), hint = $('.dayhint', pane);
    var a = C.D(o.ws), b = C.D(o.we);
    if (!a || !b || b < a || C.daysBetween(a, b) > 62) {
      wrap.innerHTML = ''; daysIn.readOnly = false;
      hint.textContent = a && b && b >= a ? '기간이 62일을 넘어서 근무일수를 직접 넣어주세요.' : '근무 시작일·종료일을 넣으면 날짜를 눌러 쉰 날을 뺄 수 있어요.';
      return null;
    }
    var off = (o.off || '').split(',').filter(Boolean), list = [], h = WD.map(function (w) { return '<span class="wd">' + w + '</span>'; }).join('');
    for (var i = 0; i < a.getUTCDay(); i++) h += '<span></span>';
    for (var d = a; d <= b; d = new Date(d.getTime() + 864e5)) {
      var key = C.ymd(d), on = off.indexOf(key) < 0;
      if (on) list.push(d);
      h += '<button type="button" data-day="' + key + '" aria-pressed="' + on + '">' + d.getUTCDate() + '<small>' + (d.getUTCMonth() + 1) + '월</small></button>';
    }
    wrap.innerHTML = '<div class="days">' + h + '</div>';
    daysIn.readOnly = true; hint.textContent = '색이 칠해진 날이 근무일이에요. 쉰 날은 눌러서 빼주세요.';
    return list;
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-day]'); if (!btn) return;
    var pane = btn.closest('.pane'), offEl = $('[data-k="off"]', pane), off = offEl.value.split(',').filter(Boolean), k = btn.getAttribute('data-day'), i = off.indexOf(k);
    if (i >= 0) off.splice(i, 1); else off.push(k);
    offEl.value = off.join(','); run(pane);
  });

  /* ---------- 일용직 판단: 달별 입력 표 ---------- */
  var dinsKey = '';
  function buildDinsRows(pane, o) {
    var wrap = $('.dinswrap', pane), a = C.D(o.start), e = o.ongoing ? null : C.D(o.end);
    if (!a || (!o.ongoing && (!e || e < a))) { wrap.innerHTML = ''; dinsKey = ''; return null; }
    if (!e) { var t = new Date(); e = new Date(Date.UTC(t.getFullYear(), t.getMonth(), 1)); if (e < a) e = a; }
    var months = [], y = a.getUTCFullYear(), m = a.getUTCMonth();
    while ((y < e.getUTCFullYear() || (y === e.getUTCFullYear() && m <= e.getUTCMonth())) && months.length < 24) {
      months.push({ y: y, m: m, key: y + ('0' + (m + 1)).slice(-2) }); m++; if (m > 11) { m = 0; y++; }
    }
    var key = months.map(function (x) { return x.key; }).join(',');
    if (key !== dinsKey) {
      var old = {}; $$('[data-k^="r"]', wrap).forEach(function (el) { old[el.getAttribute('data-k')] = el.value; });
      var inp = function (k, cls, w) { return '<td><input type="text" inputmode="numeric" class="' + cls + '" data-k="' + k + '" value="' + esc(old[k] || '') + '"' + (w ? ' style="min-width:' + w + 'px"' : '') + '></td>'; };
      var h = '<div class="tw"><table class="segin"><thead><tr><th>근로월</th><th>근로일수</th><th>최초 근로일</th><th>최종 근로일</th><th>근로시간</th><th>소득(원)</th></tr></thead><tbody>';
      months.forEach(function (x) { var k = 'r' + x.key; h += '<tr><td>' + x.y + '.' + ('0' + (x.m + 1)).slice(-2) + '</td>' + inp(k + 'd', 'int') + inp(k + 'f', 'int') + inp(k + 'l', 'int') + inp(k + 'h', 'dec') + inp(k + 'i', 'money', 96) + '</tr>'; });
      wrap.innerHTML = h + '</tbody></table></div>';
      $$('input.money', wrap).forEach(bindMoney);
      dinsKey = key;
    }
    return months;
  }

  /* ---------- 일할계산: 추가 수당 줄 ---------- */
  function proRowsGet(pane) {
    return $$('.xwrap tr[data-i]', pane).map(function (tr) {
      return { n: $('[data-f="n"]', tr).value, t: $('[data-f="t"]', tr).value, a: $('[data-f="a"]', tr).value, p: $('[data-f="p"]', tr).checked };
    });
  }
  function proRows(pane, list) {
    var wrap = $('.xwrap', pane);
    setK(pane, 'xc', list.length);
    if (!list.length) { wrap.innerHTML = ''; return; }
    var h = '<div class="tw"><table class="segin"><thead><tr><th>항목명</th><th>구분</th><th>월 금액</th><th style="text-align:center">일할</th><th></th></tr></thead><tbody>';
    list.forEach(function (r, i) {
      var k = 'x' + i;
      h += '<tr data-i="' + i + '"><td><input type="text" data-f="n" data-k="' + k + 'n" placeholder="직책수당" value="' + esc(r.n) + '" style="text-align:left;min-width:90px"></td>' +
        '<td><select data-f="t" data-k="' + k + 't" style="height:36px;min-width:84px;padding:4px 26px 4px 8px"><option value="1"' + (r.t !== '0' ? ' selected' : '') + '>과세</option><option value="0"' + (r.t === '0' ? ' selected' : '') + '>비과세</option></select></td>' +
        '<td><input type="text" inputmode="numeric" class="money" data-f="a" data-k="' + k + 'a" value="' + esc(r.a) + '" style="min-width:96px"></td>' +
        '<td style="text-align:center"><input type="checkbox" data-f="p" data-k="' + k + 'p" aria-label="일할 적용"' + (r.p ? ' checked' : '') + ' style="width:17px;height:17px;accent-color:var(--accent)"></td>' +
        '<td><button class="btn" type="button" data-act="xdel" aria-label="이 수당 지우기" style="padding:4px 9px">×</button></td></tr>';
    });
    wrap.innerHTML = h + '</tbody></table></div>';
    $$('input.money', wrap).forEach(bindMoney);
  }

  /* ---------- 평균임금: 달별 입력 표 ---------- */
  var segKey = '';
  function buildSegs(pane, o) {
    var p = C.avgSegments(o.last); var wrap = $('.segwrap', pane);
    if (!p || !C.D(o.join) || C.D(o.join) > C.D(o.last)) { wrap.innerHTML = ''; segKey = ''; return null; }
    var key = p.segs.map(function (s) { return C.ymd(s.start) + s.days; }).join('|');
    if (key !== segKey) {
      var old = {}; $$('[data-k^="s"]', wrap).forEach(function (el) { old[el.getAttribute('data-k')] = el.value; });
      var h = '<table class="segin"><thead><tr><th>기간</th><th>기본급</th><th>기타수당</th></tr></thead><tbody>';
      p.segs.forEach(function (s, i) {
        h += '<tr><td>' + md(s.start) + ' ~ ' + md(s.end) + '<small>' + s.days + '일' + (s.full ? '' : ' · 일부') + '</small></td>' +
          '<td><input type="text" inputmode="numeric" class="money" data-k="s' + i + 'b" value="' + esc(old['s' + i + 'b'] || '') + '"></td>' +
          '<td><input type="text" inputmode="numeric" class="money" data-k="s' + i + 'o" value="' + esc(old['s' + i + 'o'] || '') + '"></td></tr>';
      });
      wrap.innerHTML = h + '</tbody></table>';
      var empty = !$$('[data-k^="s"]', wrap).some(function (el) { return el.value; });
      if (!segKey && empty || key !== segKey && empty) fillSegs(pane, p, o);
      segKey = key;
      $$('input.money', wrap).forEach(bindMoney);
    }
    return p;
  }
  function fillSegs(pane, p, o) {
    p = p || C.avgSegments(o.last); if (!p) return;
    p.segs.forEach(function (s, i) {
      var r = s.days / s.monthDays;
      setK(pane, 's' + i + 'b', o.qB ? won(Math.floor(o.qB * r + 1e-7)) : '');
      setK(pane, 's' + i + 'o', o.qO ? won(Math.floor(o.qO * r + 1e-7)) : '');
    });
  }

  /* ---------- 요율표 ---------- */
  function ratesHtml() {
    var ex = R.ei.extra, Y = C.RATES_Y, a = Y[2026], b = Y[2027], h = '';
    function p1(x) { return (x * 100).toFixed(1) + '%'; }
    // 월급 300만원 예시: 엔진으로 2026 · 2027년을 각각 계산
    var inp = { gross: 3000000, nontax: { meal: 0, car: 0, child: 0, childKids: 1 }, fam: 1, kids: 0, ratio: 100, size: 's150', indRate: 8 };
    C.useYear(2026); var s6 = C.salary(inp); C.useYear(2027); var s7 = C.salary(inp); C.useYear(2026);
    function d(x, y) { var v = y - x; return v ? (v > 0 ? '+' : '−') + won(Math.abs(v)) : '—'; }
    function exRows(p, q, er) {
      var rows = [], t6 = 0, t7 = 0;
      [['국민연금', 'np'], ['건강보험', 'hi'], ['장기요양보험', 'ltc'], ['고용보험', 'ei']].forEach(function (x) { var v6 = p[x[1]], v7 = q[x[1]]; t6 += v6; t7 += v7; rows.push({ c: [x[0], won(v6), won(v7), d(v6, v7)] }); });
      if (er) rows.push({ c: [['산재보험', '업종마다 다름 · 출퇴근 0.6‰ 포함'], '업종별', '업종별', '고시 전'] });
      rows.push({ c: [er ? ['합계', '산재보험 빼고'] : '합계', won(t6), won(t7), d(t6, t7)], cls: 'tot' });
      return rows;
    }
    var doc = {
      title: '2027년 4대보험 요율 (2026년과 비교)',
      cond: '2027년 1월 급여부터 · 고용보험 2.0%는 법 개정 중 · 업종별 산재보험료율은 12월 말 고시 후 반영 예정',
      sum: [S('국민연금', pc(a.np.rate * 2) + ' → ' + pc(b.np.rate * 2), '', true), S('장기요양보험', pc(a.ltc.ofHi) + ' → ' + pc(b.ltc.ofHi), ''), S('고용보험(실업급여)', p1(a.ei.emp * 2) + ' → ' + p1(b.ei.emp * 2), '')],
      blocks: [
        { t: 'table', title: '4대보험 요율 (월 보수 기준)', head: ['구분', '2026년', '2027년', '누가 내나', '변동'], num: [1, 2], rows: [
          { c: [['국민연금', '기준소득월액 ' + won(R.np.min) + '원 ~ ' + won(R.np.max) + '원 (7월에 바뀜)'], pc(a.np.rate * 2), pc(b.np.rate * 2), '반씩 (각 ' + pc(b.np.rate) + ')', '인상'] },
          { c: [['건강보험', '근로자 월 상한 ' + won(R.hi.capEach) + '원'], pc(R.hi.total), pc(R.hi.total), '반씩 (각 ' + pc(R.hi.rate) + ')', '동결'] },
          { c: [['장기요양보험', '건강보험료 × 비율'], pc(a.ltc.ofHi), pc(b.ltc.ofHi), '반씩', '인상'] },
          { c: ['고용보험(실업급여)', p1(a.ei.emp * 2), p1(b.ei.emp * 2), '반씩 (각 ' + p1(b.ei.emp) + ')', '개정 중'] },
          { c: ['고용보험(고용안정·직업능력개발)', '0.25~0.85%', '0.25~0.85%', '회사만 · 규모별', '변동 없음'] },
          { c: [['산재보험', '업종 요율 + 출퇴근 0.6‰'], '업종별', '업종별', '회사만', '고시 전'] }] },
        { t: 'table', title: '월급 300만원이면 · 근로자가 내는 돈 (월급에서 빠짐)', head: ['구분', '2026년', '2027년', '차이'], num: [1, 2, 3], rows: exRows(s6.emp, s7.emp, false) },
        { t: 'table', title: '월급 300만원이면 · 회사가 내는 돈', head: ['구분', '2026년', '2027년', '차이'], num: [1, 2, 3], rows: exRows(s6.er, s7.er, true) },
        { t: 'text', text: '비과세 없음 · 10원 미만 버림. 회사 부담 고용보험은 150인 미만 회사(고용안정·직업능력개발 0.25%) 기준이에요. 산재보험료는 업종마다 요율이 달라서 합계에서 뺐어요. 예: 도소매·음식·숙박업은 8‰ + 출퇴근 0.6‰ → 월급 300만원에 ' + won(s6.er.ind) + '원(2026년 기준).' }
      ]
    };
    DOCS.rates = doc;
    h += '<div class="result">' + html(doc) + '</div><div class="noprint" style="display:flex;flex-direction:column;gap:22px">';
    h += '<div class="blk"><h4>근로소득 비과세 한도(월)</h4><div class="tw"><table class="t"><tbody>' +
      '<tr><td>식대(식사를 따로 제공받지 않는 경우)</td><td class="n">20만원</td></tr><tr><td>자가운전보조금(본인 차량으로 업무 수행, 실제 여비 대신 받는 경우)</td><td class="n">20만원</td></tr><tr><td>출산·보육수당(6세 이하 자녀)</td><td class="n">자녀 1명당 20만원</td></tr></tbody></table></div></div>';
    h += '<div class="blk"><h4>고용보험 회사 추가 부담(고용안정·직업능력개발)</h4><div class="tw"><table class="t"><thead><tr><th>상시 근로자 수</th><th class="n">요율</th></tr></thead><tbody>' +
      '<tr><td>150인 미만</td><td class="n">' + pc(ex.s150) + '</td></tr><tr><td>150인 이상 우선지원대상기업</td><td class="n">' + pc(ex.p150) + '</td></tr>' +
      '<tr><td>150인 이상 1,000인 미만(우선지원대상기업 아님)</td><td class="n">' + pc(ex.u1000) + '</td></tr><tr><td>1,000인 이상·국가·지방자치단체</td><td class="n">' + pc(ex.o1000) + '</td></tr></tbody></table></div></div>';
    h += '<div class="blk"><h4>사업종류별 산재보험료율 (2026년 기준 · 2027년 고시 후 반영 예정)</h4><p class="muted" style="font-size:.88rem">단위 ‰(천분율), 1,000원당 내는 금액이에요. 예: 8‰이면 월급 300만원에 24,000원. 모든 업종에 출퇴근재해 요율 0.6‰을 더하고, 회사가 전액 부담해요.</p><div class="tw"><table class="t"><thead><tr><th>사업 종류</th><th class="n">요율</th></tr></thead><tbody>';
    C.INDUSTRY.forEach(function (g) {
      if (g[1].length === 1 && g[1][0][0] === g[0]) h += '<tr class="grp"><td>' + esc(g[0]) + '</td><td class="n">' + g[1][0][1] + '‰</td></tr>';
      else { h += '<tr class="grp"><td colspan="2">' + esc(g[0]) + '</td></tr>'; g[1].forEach(function (it) { h += '<tr><td style="padding-left:22px">' + esc(it[0]) + '</td><td class="n">' + it[1] + '‰</td></tr>'; }); }
    });
    h += '</tbody></table></div><p class="muted" style="font-size:.84rem">우리 회사가 어느 사업 종류인지는 근로복지공단의 사업종류 예시표로 정해져요. 사업장 가입 때 받은 산재보험 요율을 확인해주세요.</p></div>';
    h += '<details class="law"><summary>근거</summary><p><b>국민연금법</b> 보험료율 2026년 9.5% · 2027년 10%(해마다 0.5%p 인상) · <b>보건복지부고시 제2026-31호</b> 국민연금 기준소득월액 하한액과 상한액 · 2026 · 2027년 건강보험료율 7.19%(2027년 동결) · 장기요양보험료율 건강보험료의 2026년 13.14%, 2027년 13.90%(소득 대비 0.9994%) · 고용보험 실업급여 보험료율 2027년 2.0%(정부 개편안, 법 개정 중) · <b>고용노동부고시 제2025-91호</b> 2026년도 사업종류별 산재보험료율 · <b>소득세법 제12조제3호러목</b> 식대 · <b>제12조제3호머목</b> 출산·보육수당 · <b>소득세법 시행령 제12조제3호</b> 자가운전보조금</p></details>';
    h += '</div>';
    return h;
  }
  $('#ratesOut').innerHTML = ratesHtml();

  /* ---------- 메뉴 ---------- */
  var links = $$('.side a[data-tab]'), side = $('#side'), picker = $('.picker');
  var ALIAS = { rev: ['pay', 'mode=net'], wage: ['ord', ''] };
  function activate(id) {
    if (!document.getElementById(id) || !$('.pane#' + id)) id = 'pay';
    links.forEach(function (a) { if (a.getAttribute('data-tab') === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $$('.pane').forEach(function (p) { p.hidden = p.id !== id; });
    var pane = document.getElementById(id);
    var name = pane.getAttribute('data-title') || '급여·노무 계산기';
    document.title = name + ' · 급여·노무 계산기';
    $('.cur', picker).textContent = name;
    side.classList.remove('open'); picker.setAttribute('aria-expanded', 'false');
    run(pane);
  }
  links.forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault(); var id = a.getAttribute('data-tab');
      history.replaceState(null, '', '#' + id); activate(id);
      var top = $('.layout').getBoundingClientRect().top + scrollY - 8; if (scrollY > top) scrollTo({ top: top });
    });
  });
  picker.addEventListener('click', function () { var o = !side.classList.contains('open'); side.classList.toggle('open', o); picker.setAttribute('aria-expanded', o); });
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-goto]'); if (!g) return;
    e.preventDefault(); history.replaceState(null, '', '#' + g.getAttribute('data-goto')); activate(g.getAttribute('data-goto'));
    scrollTo({ top: $('.layout').getBoundingClientRect().top + scrollY - 8 });
  });

  /* ---------- 실행 ---------- */
  function run(pane) { if (CALC[pane.id]) { hints(pane); var o = read(pane); C.useYear(rateYear(o)); CALC[pane.id](pane, o); } }
  // 금액 칸에서 + 키 = 000 (허브와 같게): 숫자만 들어 있는 금액 칸에서만
  document.addEventListener('keydown', function (e) {
    if (e.key !== '+' || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    var el = e.target; if (!el || el.tagName !== 'INPUT' || !el.classList.contains('money') || el.readOnly || el.disabled) return;
    var v = String(el.value); if (!/^[0-9,]*[0-9][0-9,]*$/.test(v)) return;
    e.preventDefault();
    var s = el.selectionStart, t = el.selectionEnd; if (s == null) { s = t = v.length; }
    var nv = v.slice(0, s) + '000' + v.slice(t), comma = v.indexOf(',') >= 0;
    if (comma) nv = won(num(nv));
    el.value = nv;
    try { if (comma) el.setSelectionRange(nv.length, nv.length); else el.setSelectionRange(s + 3, s + 3); } catch (er) {}
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  function bindMoney(el) {
    el.addEventListener('blur', function () { var n = num(el.value); el.value = n ? won(n) : ''; });
    if (el.value) el.value = won(num(el.value));
  }
  $$('.pane').forEach(function (pane) {
    pane.addEventListener('input', function () { run(pane); });
    pane.addEventListener('change', function () { run(pane); });
    $$('input.money', pane).forEach(bindMoney);
  });

  /* ---------- 공유 ---------- */
  var toastT;
  function toast(msg) { var t = $('.toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 2600); }
  function stateUrl(pane) {
    var q = [];
    $$('[data-k]', pane).forEach(function (el) {
      var k = el.getAttribute('data-k');
      if (el.type === 'radio') { if (el.checked) q.push(k + '=' + encodeURIComponent(el.value)); }
      else if (el.type === 'checkbox') q.push(k + '=' + (el.checked ? 1 : 0));
      else if (el.value !== '') q.push(k + '=' + encodeURIComponent(el.classList.contains('money') ? num(el.value) : el.value));
    });
    return location.origin + location.pathname + '#' + pane.id + '?' + q.join('&');
  }
  function applyState(pane, qs) {
    qs.split('&').forEach(function (pair) {
      var kv = pair.split('='), k = decodeURIComponent(kv[0] || ''), v = decodeURIComponent(kv[1] || '');
      $$('[data-k="' + k + '"]', pane).forEach(function (el) {
        if (el.type === 'radio') el.checked = el.value === v;
        else if (el.type === 'checkbox') el.checked = v === '1';
        else el.value = el.classList.contains('money') && v ? won(num(v)) : v;
      });
    });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok) { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); ok(); });
  }

  // 이미지 미리보기 창
  var dlg = $('dialog.imgdlg'), cur = { blob: null, url: '', name: '' };
  function openImage(pane) {
    var doc = DOCS[pane.id]; if (!doc) return toast('먼저 금액을 입력해주세요.');
    var cv; try { cv = docImage(doc); } catch (e) { return toast('이미지를 만들지 못했어요. 화면을 캡처해서 보내주세요.'); }
    cur.name = doc.title.replace(/\s+/g, '') + '.png';
    if (cur.url) URL.revokeObjectURL(cur.url);
    cv.toBlob(function (blob) {
      cur.blob = blob; cur.url = URL.createObjectURL(blob);
      $('img', dlg).src = cur.url;
      var file = new File([blob], cur.name, { type: 'image/png' });
      $('[data-dlg="share"]', dlg).hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
      $('[data-dlg="copy"]', dlg).hidden = !(navigator.clipboard && window.ClipboardItem && window.isSecureContext);
      if (dlg.showModal) dlg.showModal(); else window.open(cur.url, '_blank');
    }, 'image/png');
  }
  dlg.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dlg]'); if (e.target === dlg) return dlg.close(); if (!b) return;
    var act = b.getAttribute('data-dlg');
    if (act === 'close') dlg.close();
    else if (act === 'copy') navigator.clipboard.write([new ClipboardItem({ 'image/png': cur.blob })]).then(function () { toast('이미지를 복사했어요. 카카오톡 채팅창에 붙여넣기(Ctrl+V) 해주세요.'); }, function () { toast('복사가 안 되면 이미지 저장을 눌러주세요.'); });
    else if (act === 'save') { var a = document.createElement('a'); a.href = cur.url; a.download = cur.name; document.body.appendChild(a); a.click(); a.remove(); toast('이미지를 저장했어요.'); }
    else if (act === 'share') navigator.share({ files: [new File([cur.blob], cur.name, { type: 'image/png' })], title: cur.name }).catch(function () {});
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var pane = b.closest('.pane'), act = b.getAttribute('data-act');
    if (act === 'link') copyText(stateUrl(pane)).then(function () { toast('이 조건이 담긴 링크를 복사했어요.'); });
    else if (act === 'print') window.print();
    else if (act === 'img') openImage(pane);
    else if (act === 'xlsx') { var xd = DOCS[pane.id]; if (!xd || !xd.xlsx) return toast('먼저 금액을 입력해주세요.');
      try { var xf = xd.xlsx(), xa = document.createElement('a'); xa.href = URL.createObjectURL(xf.blob); xa.download = xf.name; document.body.appendChild(xa); xa.click(); xa.remove(); setTimeout(function () { URL.revokeObjectURL(xa.href); }, 4000); toast('엑셀 파일을 저장했어요. 노란 칸을 고치면 금액이 다시 계산돼요.'); }
      catch (er) { toast('엑셀 파일을 만들지 못했어요. 인쇄나 이미지로 보내주세요.'); } }
    else if (act === 'xadd') { var xl = proRowsGet(pane); xl.push({ n: '', t: '1', a: '', p: true }); proRows(pane, xl); run(pane); var ni = $$('.xwrap [data-f="n"]', pane).pop(); if (ni) ni.focus(); }
    else if (act === 'xdel') { var dl = proRowsGet(pane); dl.splice(+b.closest('tr').getAttribute('data-i'), 1); proRows(pane, dl); run(pane); }
    else if (act === 'fill') { fillSegs(pane, null, read(pane)); $$('.segwrap input.money', pane).forEach(function (el) { if (el.value) el.value = won(num(el.value)); }); run(pane); }
  });

  /* ---------- 엑셀(.xlsx) 저장: 외부 라이브러리 없이 직접 만듦 · 입력값 + 수식 ---------- */
  var CRCT = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRCT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zipStore(files) { // [{name, text}] → 압축 없이 묶은 zip
    var enc = new TextEncoder(), parts = [], cen = [], off = 0;
    files.forEach(function (f) {
      var nm = enc.encode(f.name), d = enc.encode(f.text), crc = crc32(d);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, d);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nm);
      off += 30 + nm.length + d.length;
    });
    var cs = cen.reduce(function (a, b) { return a + b.length; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  // 칸 모양 번호 (아래 XSTYLE 의 xfs 순서와 같음)
  var X = { title: 1, sub: 2, badge: 3, band: 4, hd: 5, lb: 6, tx: 7, txc: 8, num: 9, inNum: 10, inDate: 11, inTx: 12, inTxc: 13, totNum: 14, totTx: 15, mu: 16, muc: 17, big: 18, payL: 19, payV: 20, chip: 21, rc: 22, rr: 23, note: 24, days: 25, daysB: 26, noteW: 27, noteR: 28, pct: 29, inPct: 30,
    // 급여대장 · 명세서용: 묶음 띠 색 (g*) · 만근 갈색 (k*) · 자동 O/X · 줄바꿈 칸 제목 · 지급월 · 보조 칸
    gBand: 31, gM: 32, gD: 33, gP: 34, g2: 35, g3: 36, kBand: 37, kBandC: 38, kSoft: 39, auto: 40, hdw: 41, hdIn: 42, inMon: 43, aux: 44, mon: 45 };
  var XSTYLE = (function () {
    var fonts = ['<sz val="10"/>', '<b/><sz val="10"/>', '<b/><sz val="18"/>', '<sz val="9"/><color rgb="FF666666"/>', '<b/><sz val="11"/><color rgb="FFFFFFFF"/>', '<b/><sz val="14"/>', '<b/><sz val="13"/><color rgb="FFFFFFFF"/>', '<b/><sz val="16"/><color rgb="FFFFFFFF"/>', '<b/><sz val="10"/><color rgb="FF2E6B3C"/>', '<sz val="11"/>', '<b/><sz val="9"/>', '<b/><sz val="10"/><color rgb="FFC00000"/>',
      '<b/><sz val="10"/><color rgb="FF6B3D1C"/>', '<b/><sz val="10"/><color rgb="FF7A5B00"/>'];
    var fills = ['F1F3F5', 'FFF3BF', 'E9EFF6', 'DFE8F2', '24466B', '16365A', 'E3F1E6', // 2 칸제목 3 입력 4 항목 5 합계 6 묶음 7 지급액 8 적용
      '3F7D8F', '8A7A45', '5F7A55', '5B6B73', 'A3A8AD', '9A5B2E', 'F3E6DA', 'FFFBE8']; // 9~13 묶음 띠 · 14 만근 갈색 · 15 연한 갈색 · 16 자동 칸
    // [숫자 모양, 글꼴, 채우기, 테두리, 가로 정렬]
    var xfs = [[0, 0, 0, 0, ''], [0, 2, 0, 0, 'center'], [0, 3, 0, 0, 'center'], [0, 10, 3, 1, 'center'], [0, 4, 6, 0, 'left'], [0, 1, 2, 1, 'center'], [0, 1, 4, 1, 'center'],
      [0, 0, 0, 1, 'left'], [0, 0, 0, 1, 'center'], [164, 0, 0, 1, 'right'], [164, 0, 3, 1, 'right'], [165, 0, 3, 1, 'center'], [0, 0, 3, 1, 'left'], [0, 0, 3, 1, 'center'],
      [164, 1, 5, 1, 'right'], [0, 1, 5, 1, 'left'], [0, 3, 0, 1, 'left'], [0, 3, 0, 1, 'center'], [167, 5, 0, 1, 'right'], [0, 6, 7, 1, 'center'], [167, 7, 7, 1, 'right'],
      [0, 8, 8, 1, 'left'], [0, 9, 0, 0, 'center'], [0, 9, 0, 0, 'right'], [0, 3, 0, 0, 'left'], [168, 0, 0, 1, 'right'], [166, 1, 0, 1, 'right'], [0, 3, 0, 0, 'left', 1], [0, 11, 0, 1, 'left', 1], [169, 0, 0, 1, 'right'], [169, 0, 3, 1, 'right'],
      [0, 4, 6, 1, 'center'], [0, 4, 9, 1, 'center'], [0, 4, 10, 1, 'center'], [0, 4, 11, 1, 'center'], [0, 4, 12, 1, 'center'], [0, 4, 13, 1, 'center'], [0, 4, 14, 1, 'left'], [0, 4, 14, 1, 'center', 1], [170, 12, 15, 1, 'center'],
      [0, 13, 16, 1, 'center'], [0, 1, 2, 1, 'center', 1], [0, 1, 3, 1, 'center', 1], [170, 0, 3, 1, 'center'], [164, 3, 0, 1, 'right'], [170, 0, 0, 1, 'center']];
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="7"><numFmt numFmtId="170" formatCode="yyyy-mm"/><numFmt numFmtId="169" formatCode="0.00##%"/><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="yyyy-mm-dd"/><numFmt numFmtId="166" formatCode="#,##0&quot;일&quot;"/><numFmt numFmtId="167" formatCode="#,##0&quot;원&quot;"/><numFmt numFmtId="168" formatCode="#,##0&quot;일&quot;;-#,##0&quot;일&quot;;"/></numFmts>' +
      '<fonts count="' + fonts.length + '">' + fonts.map(function (f) { return '<font>' + f + '<name val="맑은 고딕"/><family val="3"/></font>'; }).join('') + '</fonts>' +
      '<fills count="' + (fills.length + 2) + '"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + fills.map(function (c) { return '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c + '"/></patternFill></fill>'; }).join('') + '</fills>' +
      '<borders count="2"><border/><border>' + ['left', 'right', 'top', 'bottom'].map(function (k) { return '<' + k + ' style="thin"><color rgb="FFC8CED6"/></' + k + '>'; }).join('') + '<diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="' + xfs.length + '">' + xfs.map(function (x) {
        return '<xf numFmtId="' + x[0] + '" fontId="' + x[1] + '" fillId="' + x[2] + '" borderId="' + x[3] + '" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"' + (x[4] ? ' horizontal="' + x[4] + '"' : '') + (x[5] ? ' wrapText="1"' : '') + '/></xf>';
      }).join('') + '</cellXfs></styleSheet>';
  })();
  function xCol(i) { return i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + i % 26); } // A~Z, AA~ZZ
  function xSerial(ymdStr) { var d = C.D(ymdStr); return d ? Math.round((d - Date.UTC(1899, 11, 30)) / 864e5) : ''; }
  // 시트 하나: {name, cols:[너비], rows:[{h: 높이, c:[칸]}], dv:[{ref, list}]} · 칸 = 글자 | 숫자 | {v, f, s, n: 옆으로 합칠 칸 수}
  function xSheet(sh, first) {
    var merges = [];
    var sd = sh.rows.map(function (row, ri) {
      if (!row) return '';
      var r = ri + 1, ci = 0, out = '';
      (row.c || []).forEach(function (x) {
        if (x == null) { ci++; return; }
        if (typeof x !== 'object') x = { v: x };
        var n = x.n || 1, s = x.s != null ? ' s="' + x.s + '"' : '', ref = xCol(ci) + r;
        if (x.f) out += '<c r="' + ref + '"' + s + (typeof x.v === 'string' ? ' t="str"' : '') + '><f>' + esc(x.f) + '</f>' + (x.v != null && x.v !== '' ? '<v>' + esc(x.v) + '</v>' : '') + '</c>';
        else if (typeof x.v === 'number') out += '<c r="' + ref + '"' + s + '><v>' + x.v + '</v></c>';
        else if (x.v == null || x.v === '') out += '<c r="' + ref + '"' + s + '/>';
        else out += '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(x.v) + '</t></is></c>';
        for (var k = 1; k < n; k++) out += '<c r="' + xCol(ci + k) + r + '"' + s + '/>';
        if (n > 1) merges.push(ref + ':' + xCol(ci + n - 1) + r);
        ci += n;
      });
      return '<row r="' + r + '"' + (row.h ? ' ht="' + row.h + '" customHeight="1"' : '') + '>' + out + '</row>';
    }).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<sheetViews><sheetView workbookViewId="0" showGridLines="0"' + (first ? ' tabSelected="1"' : '') + (sh.freeze ? '><pane' + (sh.freeze[0] ? ' xSplit="' + sh.freeze[0] + '"' : '') + ' ySplit="' + sh.freeze[1] + '" topLeftCell="' + xCol(sh.freeze[0]) + (sh.freeze[1] + 1) + '" activePane="' + (sh.freeze[0] ? 'bottomRight' : 'bottomLeft') + '" state="frozen"/></sheetView>' : '/>') + '</sheetViews><sheetFormatPr defaultRowHeight="19.5"/>' + // freeze [왼쪽 칸 수, 위 줄 수]
      '<cols>' + sh.cols.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' +
      '<sheetData>' + sd + '</sheetData>' +
      (merges.length ? '<mergeCells count="' + merges.length + '">' + merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '') +
      (sh.dv && sh.dv.length ? '<dataValidations count="' + sh.dv.length + '">' + sh.dv.map(function (d) { return '<dataValidation type="list" allowBlank="1" showDropDown="0" sqref="' + d.ref + '"><formula1>' + (d.src ? esc(d.src) : '"' + esc(d.list) + '"') + '</formula1></dataValidation>'; }).join('') + '</dataValidations>' : '') + // d.src = 다른 칸 범위에서 고르기
      '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>';
  }
  function xlsxBook(sheets) {
    var X1 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    var files = [
      { name: '[Content_Types].xml', text: X1 + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', text: X1 + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', text: X1 + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + REL + '"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="16000" windowHeight="10000" activeTab="0"/></bookViews><sheets>' + // bookViews 없으면 엑셀에서 시트 추가 · 복사가 '다중 선택' 오류
        sheets.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', text: X1 + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + REL + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
        '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + REL + '/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', text: XSTYLE }
    ];
    sheets.forEach(function (s, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', text: xSheet(s, i === 0) }); });
    return zipStore(files);
  }

  // 퇴직금 정산서 엑셀 (A4 한 장 + 세금 계산 시트): 노란 칸 = 입력값, 나머지 = 화면과 같은 계산식
  // 줄 번호가 수식에 그대로 쓰이므로 줄을 넣거나 빼면 아래 수식의 줄 번호도 같이 고칠 것
  function sevXlsx(o, p, s, amts, notes) {
    // 3개월 표는 늘 4칸 (퇴사일이 달 중간이면 기간이 4개) · 월 · 기간 · 일수는 퇴사일(D5)로 계산해서 퇴사일을 고치면 같이 바뀜
    var aw = s.aw, t = s.rt, n = 4, T = 'F', ts = 1, L = 'E', ns = p.segs.length, cols4 = [0, 1, 2, 3];
    var P = 'EDATE($D$5+1,-3)', SS = function (i) { return i ? 'EOMONTH(' + P + ',' + (i - 1) + ')+1' : P; }, SE = function (i) { return 'MIN(EOMONTH(' + P + ',' + i + '),$D$5)'; };
    var IRP = 'IRP 이전 (과세이연)', irpOn = s.pay > 3000000, isI = 'B35="' + IRP + '"';
    var ST = "'세금 계산'!", SP = "'퇴직금'!";
    var rnd = { floor: '버림', none: '그대로' }[o.round] || '반올림';
    var U = function (x) { return 'IF($D$6="버림",ROUNDDOWN(' + x + ',0),IF($D$6="그대로",' + x + ',ROUND(' + x + ',0)))'; };
    var BM = 'MIN(12,MAX(3,DATEDIF(B5,D5,"m")+1))';
    var md = function (d) { return C.ymd(d).slice(5).replace('-', '.'); };
    var lb = function (v, k) { return { v: v, s: X.lb, n: k }; }, hd = function (v, k) { return { v: v, s: X.hd, n: k }; };
    var band = function (v) { return { h: 22, c: [{ v: v, s: X.band, n: 6 }] }; }, gap = { h: 8, c: [] };
    var seg = function (fn) { return p.segs.map(fn); };
    var sumB = p.segs.reduce(function (x, sg, i) { return x + (o['s' + i + 'b'] || 0); }, 0), sumO = p.segs.reduce(function (x, sg, i) { return x + (o['s' + i + 'o'] || 0); }, 0);
    var tax = irpOn ? 0 : t.tax, loc = irpOn ? 0 : t.local, exempt = s.pay <= 3000000;
    var rows = [
      { h: 34, c: [{ v: '퇴 직 금   정 산 서', s: X.title, n: 5 }, { v: '노란 칸 = 입력', s: X.badge }] },                                  // 1
      gap,                                                                                                                                  // 2
      gap,                                                                                                                                  // 3
      { c: [lb('회사명'), { v: '', s: X.inTx, n: 2 }, lb('성명'), { v: '', s: X.inTx, n: 2 }] },                                           // 4
      { c: [lb('입사일'), { v: xSerial(o.join), s: X.inDate }, lb('퇴사일'), { v: xSerial(o.last), s: X.inDate }, lb('재직일수'), { f: 'D5-B5+1-B6', v: s.days, s: X.daysB }] }, // 5
      { c: [lb('뺄 날(휴직 등)'), { v: o.excl | 0, s: X.inNum }, lb('끝전 처리'), { v: rnd, s: X.inTxc }, { v: '단가 원 미만: 반올림 · 버림 · 그대로', s: X.mu, n: 2 }] }, // 6
      gap,                                                                                                                                  // 7
      band('① 퇴직 전 3개월 임금'),                                                                                                          // 8
      { c: [hd('구분')].concat(cols4.map(function (i) { var g = p.segs[i]; return { f: 'IF(' + SS(i) + '>$D$5,"",MONTH(' + SS(i) + ')&"월")', v: g ? (g.start.getUTCMonth() + 1) + '월' : '', s: X.hd }; }), [hd('합계', ts)]) }, // 9
      { c: [lb('기간')].concat(cols4.map(function (i) { var g = p.segs[i]; return { f: 'IF(' + SS(i) + '>$D$5,"",TEXT(' + SS(i) + ',"mm.dd")&" ~ "&TEXT(' + SE(i) + ',"mm.dd"))', v: g ? md(g.start) + ' ~ ' + md(g.end) : '', s: X.muc }; }), [{ f: 'TEXT(' + P + ',"mm.dd")&" ~ "&TEXT($D$5,"mm.dd")', v: md(p.segs[0].start) + ' ~ ' + md(p.segs[ns - 1].end), s: X.muc, n: ts }]) }, // 10
      { c: [lb('일수')].concat(cols4.map(function (i) { var g = p.segs[i]; return { f: 'IF(' + SS(i) + '>$D$5,0,' + SE(i) + '-(' + SS(i) + ')+1)', v: g ? g.days : 0, s: X.days }; }), [{ f: 'SUM(B11:' + L + '11)', v: p.days, s: X.daysB, n: ts }]) }, // 11
      { c: [lb('기본급')].concat(cols4.map(function (i) { return { v: i < ns ? o['s' + i + 'b'] || 0 : '', s: X.inNum }; }), [{ f: 'SUM(B12:' + L + '12)', v: sumB, s: X.num, n: ts }]) }, // 12
      { c: [lb('기타수당')].concat(cols4.map(function (i) { return { v: i < ns ? o['s' + i + 'o'] || 0 : '', s: X.inNum }; }), [{ f: 'SUM(B13:' + L + '13)', v: sumO, s: X.num, n: ts }]) }, // 13
      { c: [lb('합계')].concat(cols4.map(function (i) { var c = xCol(i + 1); return { f: c + '12+' + c + '13', v: amts[i] || 0, s: X.totNum }; }), [{ f: 'SUM(B14:' + L + '14)', v: aw.wages, s: X.totNum, n: ts }]) }, // 14
      gap,                                                                                                                                  // 15
      band('② 1일 평균임금'),                                                                                                                 // 16
      { c: [hd('항목'), hd('1년 받은 금액'), hd('반영'), hd('반영 금액'), hd('계산', 2)] },                                                   // 17
      { c: [lb('3개월 임금'), { v: '–', s: X.muc }, { v: '전액', s: X.txc }, { f: T + '14', v: aw.wages, s: X.num }, { v: '① 합계', s: X.mu, n: 2 }] }, // 18
      { c: [lb('상여금'), { v: o.bonus || 0, s: X.inNum }, { f: '"3/"&' + BM, v: '3/' + aw.bonusMonths, s: X.txc }, { f: 'B19*3/' + BM, v: (o.bonus || 0) * 3 / aw.bonusMonths, s: X.num }, { v: '1년 상여 · 1년 안 되면 근무 달 수', s: X.mu, n: 2 }] }, // 19
      { c: [lb('연차수당'), { v: o.leaveP || 0, s: X.inNum }, { v: '3/12', s: X.txc }, { f: 'B20*3/12', v: (o.leaveP || 0) * 3 / 12, s: X.num }, { v: '퇴직 전 1년 연차수당', s: X.mu, n: 2 }] }, // 20
      { c: [{ v: '평균임금', s: X.totTx }, { f: 'TEXT(SUM(D18:D20),"#,##0")&" ÷ "&' + T + '11&"일"', v: won(aw.wages + aw.add) + ' ÷ ' + p.days + '일', s: X.muc, n: 2 }, { f: U('SUM(D18:D20)/' + T + '11'), v: aw.avg, s: X.totNum }, { f: '"원 미만 "&D6', v: '원 미만 ' + rnd, s: X.mu, n: 2 }] }, // 21
      gap,                                                                                                                                  // 22
      band('③ 평균임금 · 통상임금 비교'),                                                                                                     // 23
      { c: [hd('구분'), hd('월 금액'), hd('계산'), hd('1일 금액'), hd('비고', 2)] },                                                          // 24
      { c: [lb('평균임금'), { v: '–', s: X.muc }, { v: '② 결과', s: X.muc }, { f: 'D21', v: aw.avg, s: X.num }, { v: '퇴직 전 3개월 기준', s: X.mu, n: 2 }] }, // 25
      { c: [lb('통상임금'), { v: o.ord || 0, s: X.inNum }, { v: '÷209×8', s: X.muc }, { f: 'IF(B26>0,' + U(U('B26/209') + '*8') + ',0)', v: aw.ordDay, s: X.num }, { v: '월 ÷ 209시간 × 8시간 · 없으면 0', s: X.mu, n: 2 }] }, // 26
      { c: [{ v: '퇴직금에 쓸 1일 임금 (둘 중 큰 쪽)', s: X.totTx, n: 3 }, { f: 'MAX(D25,D26)', v: aw.applied, s: X.totNum }, { f: 'IF(D26>D25,"통상임금 적용","평균임금 적용")', v: aw.usedOrdinary ? '통상임금 적용' : '평균임금 적용', s: X.chip, n: 2 }] }, // 27
      gap,                                                                                                                                  // 28
      band('④ 퇴직금'),                                                                                                                      // 29
      { c: [hd('계산', 4), hd('퇴직금 (세전)', 2)] },                                                                                         // 30
      { h: 26, c: [{ f: 'TEXT(D27,"#,##0")&"원 × "&TEXT(F5,"#,##0")&"일 × 30 ÷ 365"', v: won(aw.applied) + '원 × ' + won(s.days) + '일 × 30 ÷ 365', s: X.txc, n: 4 }, { f: 'ROUNDDOWN(D27*F5*30/365,0)', v: s.pay, s: X.big, n: 2 }] }, // 31
      gap,                                                                                                                                  // 32
      band('⑤ 지급 방법 · IRP 계좌'),                                                                                                         // 33
      { c: [lb('퇴직 때 나이'), { v: '55세 미만', s: X.inTxc, n: 2 }, lb('IRP 이전'), { f: 'IF(B34="55세 이상","예외 · 55세 이후 퇴직",IF(E31<=3000000,"예외 · 300만원 이하","의무 · 55세 미만 · 300만원 초과"))', v: exempt ? '예외 · 300만원 이하' : '의무 · 55세 미만 · 300만원 초과', s: X.chip, n: 2 }] }, // 34
      { c: [lb('지급 방법'), { v: irpOn ? IRP : '직접 지급', s: X.inTxc, n: 2 }, { f: 'IF(AND(B34="55세 미만",E31>3000000,B35="직접 지급"),"⚠ IRP 이전 의무 대상",IF(' + isI + ',"과세이연","원천징수 후 지급"))', v: irpOn ? '과세이연' : '원천징수 후 지급', s: X.mu, n: 3 }] }, // 35
      { c: [lb('금융기관'), { v: '', s: X.inTx, n: 2 }, lb('사업자번호'), { v: '', s: X.inTxc, n: 2 }] },                                   // 36
      { c: [lb('IRP 계좌번호'), { v: '', s: X.inTx, n: 2 }, lb('지급 예정일'), { v: '', s: X.inDate, n: 2 }] },                            // 37
      { h: 30, c: [{ v: '※ 근로자 IRP 가입확인서를 공유 부탁드립니다. 확인서에 금융기관 · 사업자번호 · 계좌번호가 적혀 있는지 확인 후 보내주세요.', s: X.noteR, n: 6 }] }, // 38
      gap,                                                                                                                                  // 39
      band('⑥ 공제'),                                                                                                                        // 40
      { c: [lb('퇴직소득세'), { f: 'IF(' + isI + ',0,' + ST + 'B14)', v: tax, s: X.num }, lb('지방소득세'), { f: 'IF(' + isI + ',0,' + ST + 'B15)', v: loc, s: X.num }, lb('공제 합계'), { f: 'B41+D41', v: tax + loc, s: X.totNum }] }, // 41
      gap,                                                                                                                                  // 42
      gap,                                                                                                                                  // 43
      { h: 32, c: [{ f: 'IF(' + isI + ',"IRP 송금액","실지급액")', v: irpOn ? 'IRP 송금액' : '실지급액', s: X.payL, n: 2 }, { f: 'E31-F41', v: s.pay - tax - loc, s: X.payV, n: 4 }] }, // 44
      gap,                                                                                                                                  // 45
      { h: 24, c: [{ v: '위 퇴직금을 정히 영수합니다.', s: X.rc, n: 6 }] },                                                                    // 46
      { h: 24, c: [{ v: '년          월          일', s: X.rr, n: 6 }] },                                                                    // 47
      { h: 24, c: [{ f: '"영수인   "&E4&"                (서명)"', v: '영수인                   (서명)', s: X.rr, n: 6 }] },                  // 48
      gap,                                                                                                                                  // 49
      { c: [{ f: 'IF(D5-B5+1<365,"※ 계속근로기간 1년 미만","")', v: s.under1y ? '※ 계속근로기간 1년 미만' : '', s: X.note, n: 6 }] } // 50
    ];
    var sv = function (v, k) { return { v: v, s: X.mu, n: k }; }, y = 'B7';
    var tx = [
      { h: 30, c: [{ v: '퇴직소득세 계산', s: X.title, n: 4 }] },
      gap,
      gap,
      { c: [hd('항목'), hd('금액', 2), hd('계산')] },
      { c: [lb('퇴직금'), { f: '' + SP + 'E31', v: s.pay, s: X.num, n: 2 }, sv('정산서 ④')] },                                                          // 5
      { c: [lb('근속월수'), { f: 'DATEDIF(' + SP + 'B5,' + SP + 'D5,"m")+1', v: t.months, s: X.num, n: 2 }, sv('1개월 안 되는 끝수는 1개월')] },          // 6
      { c: [lb('근속연수'), { f: 'MAX(1,ROUNDUP(B6/12,0))', v: t.years, s: X.num, n: 2 }, sv('1년 안 되는 끝수는 1년')] },                                 // 7
      { c: [lb('근속연수공제'), { f: 'MIN(B5,IF(' + y + '<=5,1000000*' + y + ',IF(' + y + '<=10,5000000+2000000*(' + y + '-5),IF(' + y + '<=20,15000000+2500000*(' + y + '-10),40000000+3000000*(' + y + '-20)))))', v: t.serviceDed, s: X.num, n: 2 }, sv('5년 이하 100만원 × 연수 · 10년 이하 500만 + 200만 × (연수 − 5) …')] }, // 8
      { c: [lb('환산급여'), { f: '(B5-B8)*12/B7', v: (s.pay - t.serviceDed) * 12 / t.years, s: X.num, n: 2 }, sv('(퇴직금 − 근속연수공제) × 12 ÷ 근속연수')] }, // 9
      { c: [lb('환산급여공제'), { f: 'ROUNDDOWN(IF(B9<=8000000,B9,IF(B9<=70000000,8000000+(B9-8000000)*0.6,IF(B9<=100000000,45200000+(B9-70000000)*0.55,IF(B9<=300000000,61700000+(B9-100000000)*0.45,151700000+(B9-300000000)*0.35)))),0)', v: t.convDed, s: X.num, n: 2 }, sv('800만원 이하 전액 · 7천만원 이하 800만 + 초과분 60% …')] }, // 10
      { c: [lb('과세표준'), { f: 'MAX(0,ROUNDDOWN(B9-B10,0))', v: t.base, s: X.num, n: 2 }, sv('환산급여 − 환산급여공제')] },                                // 11
      { c: [lb('환산산출세액'), { f: 'MAX(0,ROUNDDOWN(IF(B11<=14000000,B11*0.06,IF(B11<=50000000,B11*0.15-1260000,IF(B11<=88000000,B11*0.24-5760000,IF(B11<=150000000,B11*0.35-15440000,IF(B11<=300000000,B11*0.38-19940000,IF(B11<=500000000,B11*0.4-25940000,IF(B11<=1000000000,B11*0.42-35940000,B11*0.45-65940000))))))),0))', v: t.convTax, s: X.num, n: 2 }, sv('과세표준 × 기본세율')] }, // 12
      { c: [lb('산출세액'), { f: 'ROUNDDOWN(B12*B7/12,0)', v: t.calcTax, s: X.num, n: 2 }, sv('환산산출세액 × 근속연수 ÷ 12')] },                             // 13
      { c: [{ v: '퇴직소득세', s: X.totTx }, { f: 'ROUNDDOWN(B13,-1)', v: t.tax, s: X.totNum, n: 2 }, sv('10원 미만 버림')] },                              // 14
      { c: [{ v: '지방소득세', s: X.totTx }, { f: 'ROUNDDOWN(B14*0.1,-1)', v: t.local, s: X.totNum, n: 2 }, sv('퇴직소득세의 10% · 10원 미만 버림')] },          // 15
      gap,
      { c: [{ v: '※ IRP 이전(과세이연) 시 위 세액은 이연퇴직소득세로 원천징수영수증에 기재', s: X.note, n: 4 }] }
    ];
    return { name: '퇴직금정산서_' + o.last + '.xlsx', blob: xlsxBook([
      { name: '퇴직금', cols: [17, 14, 14, 14, 14, 16], rows: rows, dv: [{ ref: 'D6', list: '반올림,버림,그대로' }, { ref: 'B34', list: '55세 미만,55세 이상' }, { ref: 'B35', list: IRP + ',직접 지급' }] },
      { name: '세금 계산', cols: [16, 13, 13, 52], rows: tx }
    ]) };
  }

  /* ---------- 간이세액표 시트 + 세액 찾는 수식 (급여 계산 · 일할계산 엑셀 공통, calc.js tableTax 와 같은 계산) ---------- */
  var TTN = "'간이세액표'!";
  function taxSheet() {
    var T = window.TAX_TABLE_2026, rows = [
      { h: 24, c: [{ v: '근로소득 간이세액표 (소득세법 시행령 별표2 · 2026.3.1 시행) – 월급여 단위 천원 · 세액 단위 원', s: X.lb, n: 13 }] },
      { c: ['이상', '미만', '1명', '2명', '3명', '4명', '5명', '6명', '7명', '8명', '9명', '10명', '11명'].map(function (v) { return { v: v, s: X.hd }; }) }];
    T.rows.forEach(function (r) { rows.push({ c: r.map(function (v) { return { v: v, s: X.num }; }) }); });
    rows.push({ c: [{ v: 10000, s: X.num }, { v: '(1천만원)', s: X.txc }].concat(T.at10000.map(function (v) { return { v: v, s: X.num }; })) });
    rows.push({ c: [{ v: '※ 1천만원 넘는 달은 위 줄(1천만원) 세액 + 넘는 금액 × 세율 (명세서 · 대장 수식) · 가족 12명 이상은 11명 칸 − (10명 칸 − 11명 칸) × 넘는 사람 수', s: X.note, n: 13 }] });
    return { name: '간이세액표', cols: [8, 8].concat(Array(11).fill(10.5)), rows: rows, freeze: [0, 2] };
  }
  // 간이세액표 세액 (자녀공제 · 비율 전): p = 과세 급여 칸, f = 가족 수 칸
  function taxF(p, f) {
    var T = window.TAX_TABLE_2026, n = T.rows.length, last = 2 + n, at = last + 1;
    var rng = TTN + '$C$3:$M$' + at, key = TTN + '$A$3:$A$' + last, ff = 'MAX(1,N(' + f + '))';
    var m = 'IF(' + p + '>=10000000,' + (n + 1) + ',MATCH(INT(' + p + '/1000),' + key + ',1))';
    var cell = function (c) { return 'INDEX(' + rng + ',' + m + ',' + c + ')'; };
    var base = 'MAX(0,' + cell('MIN(' + ff + ',11)') + '-IF(' + ff + '>11,(' + cell(10) + '-' + cell(11) + ')*(' + ff + '-11),0))';
    var over = 'IF(' + p + '<=14000000,(' + p + '-10000000)*0.98*0.35+25000,IF(' + p + '<=28000000,1397000+(' + p + '-14000000)*0.98*0.38,IF(' + p + '<=30000000,6610600+(' + p + '-28000000)*0.98*0.4,' +
      'IF(' + p + '<=45000000,7394600+(' + p + '-30000000)*0.4,IF(' + p + '<=87000000,13394600+(' + p + '-45000000)*0.42,31034600+(' + p + '-87000000)*0.45)))))';
    return 'IF(' + p + '<770000,0,IF(' + p + '<10001000,' + base + ',ROUNDDOWN(' + base + '+' + over + ',-1)))';
  }
  function kidF(k) { return 'IF(N(' + k + ')<=0,0,IF(' + k + '=1,' + C.kidDeduction(1) + ',IF(' + k + '=2,' + C.kidDeduction(2) + ',' + C.kidDeduction(2) + '+' + (C.kidDeduction(3) - C.kidDeduction(2)) + '*(' + k + '-2))))'; }
  // 그 해 요율 (근로자분) – 엑셀 요율 칸에 넣음
  function yRates(y) { var Y = C.RATES_Y[y >= 2027 ? 2027 : 2026]; return { y: y >= 2027 ? 2027 : 2026, np: Y.np.rate, hi: R.hi.rate, ltc: Y.ltc.incomeRate / R.hi.total, ei: Y.ei.emp }; }
  var SIZE_X = [['s150', '150인 미만'], ['p150', '150인 이상 우선지원'], ['u1000', '150인 이상 1,000인 미만'], ['o1000', '1,000인 이상']];
  function sizeName(code) { var f = SIZE_X.filter(function (x) { return x[0] === code; })[0]; return (f || SIZE_X[0])[1]; }
  function sizeF(ref) { // 회사분 고용안정 · 직업능력개발 요율
    return 'IF(' + ref + '="' + SIZE_X[0][1] + '",' + R.ei.extra.s150 + ',IF(' + ref + '="' + SIZE_X[1][1] + '",' + R.ei.extra.p150 + ',IF(' + ref + '="' + SIZE_X[2][1] + '",' + R.ei.extra.u1000 + ',' + R.ei.extra.o1000 + ')))';
  }
  function monthSerial(y, m) { return Math.round((Date.UTC(y, m, 1) - Date.UTC(1899, 11, 30)) / 864e5); } // m: 0부터

  // 급여 계산 엑셀: 1명 급여명세서 + 간이세액표 · 노란 칸 = 입력 · 화면(calc.js salary)과 같은 계산
  // 줄 번호가 수식에 그대로 쓰이므로 줄을 넣거나 빼면 아래 수식의 줄 번호도 같이 고칠 것
  function payXlsx(o, s) {
    var lb = function (v, k) { return { v: v, s: X.lb, n: k }; }, hd = function (v, k) { return { v: v, s: X.hd, n: k }; }, mu = function (v, k) { return { v: v, s: X.mu, n: k }; };
    var band = function (v) { return { h: 22, c: [{ v: v, s: X.band, n: 6 }] }; }, gap = { h: 8, c: [] };
    var nt = R.nontax, e = s.emp, r = s.er, ntPaid = (o.meal || 0) + (o.car || 0) + (o.child || 0);
    var now = new Date(), py = R.year, pm = now.getFullYear() === py ? now.getMonth() : 0;
    var u6 = o.child ? Math.max(1, o.childKids | 0) : (o.childKids | 0);
    var items = [['기본급', '과세', s.gross - ntPaid], ['식대', '식대', o.meal || 0], ['자가운전보조금', '자가운전', o.car || 0], ['출산·보육수당', '보육', o.child || 0], null, null, null];
    var lim = function (g) { return g === '식대' ? nt.meal : g === '자가운전' ? nt.car : g === '보육' ? nt.childPer * Math.max(1, u6) : 0; };
    var rows = [
      { h: 34, c: [{ v: '급 여 명 세 서 (참고용)', s: X.title, n: 5 }, { v: '노란 칸 = 입력', s: X.badge }] },                                       // 1
      { c: [{ v: '※ 참고용 – 소득세는 간이세액표 기준이라 연말정산 결과와 다를 수 있음', s: X.note, n: 6 }] },                                    // 2
      gap,                                                                                                                                         // 3
      { c: [lb('회사명'), { v: '', s: X.inTx, n: 2 }, lb('성명'), { v: '', s: X.inTx, n: 2 }] },                                                   // 4
      { c: [lb('지급월'), { v: monthSerial(py, pm), s: X.inMon }, lb('상시근로자 수'), { v: sizeName(o.size), s: X.inTxc }, lb('원천징수 비율'), { v: (+o.ratio || 100) / 100, s: X.inPct }] }, // 5
      { c: [lb('공제대상 가족 수'), { v: Math.max(1, o.fam | 0), s: X.inNum }, lb('8~20세 자녀'), { v: Math.max(0, o.kids | 0), s: X.inNum }, lb('6세 이하 자녀'), { v: u6, s: X.inNum }] }, // 6
      { c: [lb('국민연금'), { v: o.noNP ? 'X' : 'O', s: X.inTxc }, lb('고용보험'), { v: o.noEI ? 'X' : 'O', s: X.inTxc }, lb('산재 요율(‰)'), { v: +o.ind || 0, s: X.inNum }] }, // 7
      { c: [lb('국민연금 기준(직접)'), { v: o.npBase > 0 ? o.npBase : '', s: X.inNum }, lb('건강 보수월액'), { v: o.hiBase > 0 ? o.hiBase : '', s: X.inNum }, mu('직접 넣을 때만 · 비우면 과세 급여(F19)', 2)] }, // 8
      gap,                                                                                                                                         // 9
      band('① 지급 내역 (빈 줄에 수당 추가 · 구분: 과세 · 식대 · 자가운전 · 보육)'),                                                                 // 10
      { c: [hd('항목'), hd('구분'), hd('지급액'), hd('비과세 한도'), hd('비과세'), hd('과세')] }                                                     // 11
    ];
    items.forEach(function (it, i) {
      var n = 12 + i, a = it ? it[2] : 0, l = it ? lim(it[1]) : 0, ex = Math.min(a, l);
      rows.push({ c: [{ v: it ? it[0] : '', s: X.inTx }, { v: it ? it[1] : '', s: X.inTxc }, { v: it && a ? a : '', s: X.inNum },
        { f: 'IF(B' + n + '="식대",' + nt.meal + ',IF(B' + n + '="자가운전",' + nt.car + ',IF(B' + n + '="보육",' + nt.childPer + '*MAX(1,N($F$6)),0)))', v: l, s: X.num },
        { f: 'MIN(N(C' + n + '),D' + n + ')', v: ex, s: X.num }, { f: 'N(C' + n + ')-E' + n, v: a - ex, s: X.num }] });             // 12~18
    });
    rows.push({ c: [{ v: '합계', s: X.totTx }, { v: '', s: X.totTx }, { f: 'SUM(C12:C18)', v: s.gross, s: X.totNum }, { v: '', s: X.totTx }, { f: 'SUM(E12:E18)', v: s.nontax.allowed, s: X.totNum }, { f: 'SUM(F12:F18)', v: s.taxable, s: X.totNum }] }); // 19
    var tbl = C.tableTax(s.taxable, Math.max(1, o.fam | 0)), kd = C.kidDeduction(Math.max(0, o.kids | 0)), ext = R.ei.extra[o.size || 's150'] || R.ei.extra.s150;
    rows.push(gap, band('② 공제 내역 (근로자)'), { c: [hd('항목'), hd('기준 금액'), hd('요율'), hd('공제액'), hd('비고', 2)] },                       // 20~22
      { c: [lb('국민연금'), { f: 'MIN(' + R.np.max + ',MAX(' + R.np.min + ',ROUNDDOWN(IF(N(B8)>0,B8,F19),-3)))', v: s.npBase, s: X.num }, { v: R.np.rate, s: X.inPct },
        { f: 'IF(OR(B7="X",IF(N(B8)>0,B8,F19)<=0),0,ROUNDDOWN(B23*C23,-1))', v: e.np, s: X.num }, mu('기준 ' + won(R.np.min / 10000) + '만~' + won(R.np.max / 10000) + '만원 · 천원 미만 버림', 2)] }, // 23
      { c: [lb('건강보험'), { f: 'IF(N(D8)>0,D8,F19)', v: s.hiBase, s: X.num }, { v: R.hi.rate, s: X.inPct },
        { f: 'IF(B24<=0,0,MIN(' + R.hi.capEach + ',MAX(' + R.hi.floorTotal / 2 + ',ROUNDDOWN(B24*C24,-1))))', v: e.hi, s: X.num }, mu('하한 ' + won(R.hi.floorTotal / 2) + ' · 상한 ' + won(R.hi.capEach), 2)] }, // 24
      { c: [lb('장기요양보험'), { f: 'D24', v: e.hi, s: X.num }, { v: R.ltc.incomeRate / R.hi.total, s: X.inPct }, { f: 'ROUNDDOWN(B25*C25,-1)', v: e.ltc, s: X.num }, mu('건강보험료 대비', 2)] }, // 25
      { c: [lb('고용보험'), { f: 'F19', v: s.taxable, s: X.num }, { v: R.ei.emp, s: X.inPct }, { f: 'IF(D7="X",0,ROUNDDOWN(B26*C26,-1))', v: e.ei, s: X.num }, mu('과세 급여', 2)] }, // 26
      { c: [lb('소득세'), { f: 'F19', v: s.taxable, s: X.num }, { v: '간이세액표', s: X.txc }, { f: 'ROUNDDOWN(MAX(0,D29-D30)*IF(N(F5)>0,F5,1),-1)', v: e.tax, s: X.num }, mu('표 금액 − 자녀 세액공제 × 비율', 2)] }, // 27
      { c: [lb('지방소득세'), { f: 'D27', v: e.tax, s: X.num }, { v: 0.1, s: X.pct }, { f: 'ROUNDDOWN(B28*C28,-1)', v: e.local, s: X.num }, mu('소득세의 10%', 2)] }, // 28
      { c: [{ f: '"  └ 간이세액표 (가족 "&B6&"명)"', v: '  └ 간이세액표 (가족 ' + Math.max(1, o.fam | 0) + '명)', s: X.mu, n: 3 }, { f: taxF('B27', 'B6'), v: tbl, s: X.aux }, mu('간이세액표 시트에서 찾음', 2)] }, // 29
      { c: [{ f: '"  └ 자녀 세액공제 (8~20세 "&D6&"명)"', v: '  └ 자녀 세액공제 (8~20세 ' + Math.max(0, o.kids | 0) + '명)', s: X.mu, n: 3 }, { f: kidF('D6'), v: kd, s: X.aux }, mu('1명 20,830 · 2명 45,830 · 이후 +33,330', 2)] }, // 30
      { c: [{ v: '공제 합계', s: X.totTx, n: 3 }, { f: 'D23+D24+D25+D26+D27+D28', v: e.sum, s: X.totNum }, { v: '', s: X.totTx, n: 2 }] }, // 31
      gap, band('③ 4대보험 근로자 / 회사 부담'), { c: [hd('항목'), hd('요율(근로자/회사)'), hd('근로자'), hd('회사'), hd('합계'), hd('비고')] }, // 32~34
      { c: [lb('국민연금'), { v: pc(R.np.rate) + ' / ' + pc(R.np.rate), s: X.txc }, { f: 'D23', v: e.np, s: X.num }, { f: 'D23', v: r.np, s: X.num }, { f: 'C35+D35', v: e.np + r.np, s: X.num }, mu('')] }, // 35
      { c: [lb('건강보험'), { v: pc(R.hi.rate) + ' / ' + pc(R.hi.rate), s: X.txc }, { f: 'D24', v: e.hi, s: X.num }, { f: 'D24', v: r.hi, s: X.num }, { f: 'C36+D36', v: e.hi + r.hi, s: X.num }, mu('')] }, // 36
      { c: [lb('장기요양보험'), { v: '반씩', s: X.txc }, { f: 'D25', v: e.ltc, s: X.num }, { f: 'D25', v: r.ltc, s: X.num }, { f: 'C37+D37', v: e.ltc + r.ltc, s: X.num }, mu('')] }, // 37
      { c: [lb('고용보험'), { v: pc(R.ei.emp) + ' / ' + +((R.ei.er + ext) * 100).toFixed(2) + '%', s: X.txc }, { f: 'D26', v: e.ei, s: X.num },
        { f: 'IF(D7="X",0,ROUNDDOWN(F19*(C26+' + sizeF('D5') + '),-1))', v: r.ei, s: X.num }, { f: 'C38+D38', v: e.ei + r.ei, s: X.num }, mu('회사분 고용안정 포함')] }, // 38
      { c: [lb('산재보험'), { f: 'F7&"‰ + 출퇴근 ' + R.ind.commute + '‰"', v: (+o.ind || 0) + '‰ + 출퇴근 ' + R.ind.commute + '‰', s: X.txc }, { v: 0, s: X.num },
        { f: 'ROUNDDOWN(F19*(N(F7)+' + R.ind.commute + ')/1000,-1)', v: r.ind, s: X.num }, { f: 'C39+D39', v: r.ind, s: X.num }, mu('회사 전액')] }, // 39
      { c: [{ v: '합계', s: X.totTx, n: 2 }, { f: 'SUM(C35:C39)', v: e.ins, s: X.totNum }, { f: 'SUM(D35:D39)', v: r.sum, s: X.totNum }, { f: 'SUM(E35:E39)', v: e.ins + r.sum, s: X.totNum }, { v: '', s: X.totTx }] }, // 40
      gap, band('④ 결과'),                                                                                                                         // 41~42
      { c: [lb('세전 급여'), { f: 'C19', v: s.gross, s: X.totNum }, lb('공제 합계'), { f: 'D31', v: e.sum, s: X.totNum }, mu('', 2)] },                 // 43
      { h: 32, c: [{ v: '실수령액 (차인지급액)', s: X.payL, n: 2 }, { f: 'B43-D43', v: s.net, s: X.payV, n: 4 }] },                                   // 44
      { c: [lb('회사 월 인건비'), { f: 'C19+D40', v: s.cost, s: X.num }, lb('퇴직금 적립 참고'), { f: 'ROUNDDOWN(C19/12,0)', v: s.severanceMonthly, s: X.num }, mu('월급 ÷ 12 · 1년 이상 근무하면', 2)] }, // 45
      gap,                                                                                                                                         // 46
      { c: [{ v: '※ 원 미만 버림 · 4대보험 · 소득세 10원 미만 버림 · 비과세 한도 넘는 돈은 과세로', s: X.note, n: 6 }] },                            // 47
      { c: [{ v: '※ 요율 ' + R.year + '년 기준 (노란 요율 칸 고치면 다시 계산) · 같은 구분 비과세는 한 줄에 합쳐 넣기', s: X.note, n: 6 }] });          // 48
    return { name: '급여명세서_' + py + '-' + ('0' + (pm + 1)).slice(-2) + '.xlsx', blob: xlsxBook([
      { name: '급여명세서', cols: [20, 17, 15, 14, 15, 17], rows: rows,
        dv: [{ ref: 'B12:B18', list: '과세,식대,자가운전,보육' }, { ref: 'B7', list: 'O,X' }, { ref: 'D7', list: 'O,X' }, { ref: 'D5', list: SIZE_X.map(function (x) { return x[1]; }).join(',') }] },
      taxSheet()
    ]) };
  }

  // 일할계산 엑셀: 신규입사자_급여대장(20명) + 급여명세서(이름 고르기 · 만근 급여 예시) + 간이세액표
  // 대장 줄 = 한 사람 · 노란 칸 = 입력 · 화면에서 계산한 사람이 첫 줄 · 만근 칸은 지급월 다음 달 요율(4줄)로 계산
  // 칸 번호가 수식에 그대로 쓰이므로 칸을 넣거나 빼면 아래 LC · 수식도 같이 고칠 것
  // 중도퇴사(kind 'out') = 중도퇴사자_급여대장: B칸 = 퇴사일 · 근무 날수 1일 ~ 퇴사일 · 국민연금 한 달치 · 건강 = 이번 달 과세 급여 · 소득세 0 · 만근 칸 없음
  // 일할 끝전 = 대장 Q2 (원 미만 버림 · 올림 · 반올림 / 10원 버림 · 올림 · 반올림 – 10원은 1의 자리를 0으로) · 일할한 수당 하나하나에 적용
  var RDL = '원 미만 버림,원 미만 올림,원 미만 반올림,10원 버림,10원 올림,10원 반올림';
  var LN = "'신규입사자_급여대장'!", L0 = 7, L1 = 26; // 대장 사람 줄 7~26
  function proXlsx(o, p, items, kind) {
    var OUT = kind === 'out', SN = OUT ? '중도퇴사자_급여대장' : '신규입사자_급여대장';
    LN = "'" + SN + "'!";
    var RD = function (x, q) { q = q || '$Q$2'; return 'IF(' + q + '="원 미만 올림",ROUNDUP(' + x + ',0),IF(' + q + '="원 미만 반올림",ROUND(' + x + ',0),IF(' + q + '="10원 올림",ROUNDUP(' + x + ',-1),IF(' + q + '="10원 버림",ROUNDDOWN(' + x + ',-1),IF(' + q + '="10원 반올림",ROUND(' + x + ',-1),ROUNDDOWN(' + x + ',0))))))'; };
    var lb =function (v, k) { return { v: v, s: X.lb, n: k }; }, hd = function (v, k) { return { v: v, s: X.hd, n: k }; }, hw = function (v, k) { return { v: v, s: X.hdw, n: k }; }, mu = function (v, k) { return { v: v, s: X.mu, n: k }; };
    var gap = { h: 8, c: [] }, nt = R.nontax, fl = function (x) { return Math.floor(x + 1e-7); };
    var sd = C.D(o.s), py = sd.getUTCFullYear(), pm = sd.getUTCMonth(), rt = yRates(py), rk = yRates(pm === 11 ? py + 1 : py);
    var mName = { fixed30: '30일', weekday: '근무일' }[o.method] || '역일수';
    // 화면 수당 → 대장 칸: 기본급 L · 과세 수당 M · N · 식대 O · 비과세(자가운전 P · 보육 Q) · 일할 안 하는 수당 R
    var d = { L: 0, M: 0, N: 0, O: 0, P: 0, Q: 0, R: 0 }, hM = '직책수당', hN = '기타수당', hP = '자가운전 보조금', tx = 0;
    items.forEach(function (it, i) {
      if (!it.a) return;
      if (i === 0) d.L += it.a; else if (i === 1) d.O += it.a;
      else if (!it.pr) d.R += it.a;
      else if (it.tax) { if (!tx) { d.M += it.a; hM = it.n; } else { d.N += it.a; hN = tx === 1 ? it.n : '기타수당'; } tx++; }
      else if (/보육|출산/.test(it.n)) d.Q += it.a;
      else { d.P += it.a; if (!/자가|운전|차량/.test(it.n)) hP = it.n; }
    });
    var ib = o.ib > 0 ? o.ib : 0, kids = Math.max(0, +o.kids || 0), fam = Math.max(1, +o.fam || 1), ratio = (+o.ratio || 100) / 100, u6 = 0, first = sd.getUTCDate() === 1;
    // 첫 줄 값 (아래 수식과 같은 계산 · 엑셀이 열면 다시 계산함)
    var v = {}, U = p.ratio;
    v.G = first || OUT ? 'O' : 'X'; v.H = v.G; v.S = p.num; v.T = p.den; v.U = U;
    v.V = ['L', 'M', 'N', 'O', 'P', 'Q'].reduce(function (a, k) { return a + fl(d[k] * U); }, 0) + d.R;
    v.W = Math.min(fl(d.O * U), nt.meal) + Math.min(fl(d.P * U), nt.car) + Math.min(fl(d.Q * U), nt.childPer * Math.max(1, u6));
    v.X = v.V - v.W;
    var mb = d.L + d.M + d.N + d.R + d.O + d.P + d.Q - (Math.min(d.O, nt.meal) + Math.min(d.P, nt.car) + Math.min(d.Q, nt.childPer * Math.max(1, u6))), npb = ib > 0 ? ib : mb, hib = OUT ? v.X : npb;
    var npOf = function (rate) { return npb <= 0 ? 0 : C.floor10(Math.min(R.np.max, Math.max(R.np.min, Math.floor(npb / 1000) * 1000)) * rate); };
    var hiOf = function (rate) { return hib <= 0 ? 0 : OUT ? Math.min(R.hi.capEach, C.floor10(hib * rate)) : Math.min(R.hi.capEach, Math.max(R.hi.floorTotal / 2, C.floor10(hib * rate))); };
    v.Y = v.G === 'X' ? 0 : npOf(rt.np); v.Z = v.H === 'X' ? 0 : hiOf(rt.hi); v.AA = C.floor10(v.Z * rt.ltc); v.AB = C.floor10(v.X * rt.ei);
    v.AM = C.tableTax(v.X, fam); v.AN = C.kidDeduction(kids);
    v.AC = OUT ? 0 : C.floor10(Math.max(0, v.AM - v.AN) * ratio); v.AD = C.floor10(v.AC * 0.1);
    v.AE = v.Y + v.Z + v.AA + v.AB + v.AC + v.AD; v.AF = v.V - v.AE;
    v.AG = v.Y + v.Z + v.AA + C.floor10(v.X * (rt.ei + R.ei.extra.s150)) + C.floor10(v.X * (8 + R.ind.commute) / 1000); v.AH = v.V + v.AG;
    v.AI = d.L + d.M + d.N + d.O + d.P + d.Q + d.R;
    v.AP = v.AI - (Math.min(d.O, nt.meal) + Math.min(d.P, nt.car) + Math.min(d.Q, nt.childPer * Math.max(1, u6)));
    v.AQ = npOf(rk.np); v.AR = hiOf(rk.hi); v.AS = C.floor10(v.AR * rk.ltc); v.AT = C.floor10(v.AP * rk.ei);
    v.AO = C.tableTax(v.AP, fam); v.AU = C.floor10(Math.max(0, v.AO - v.AN) * ratio); v.AV = C.floor10(v.AU * 0.1);
    v.AJ = v.AQ + v.AR + v.AS + v.AT; v.AK = v.AU + v.AV; v.AL = v.AI - v.AJ - v.AK;
    // 한 줄 수식
    var F = function (r) {
      var q = function (c) { return c + r; }, dt = 'IF(B' + r + '="",' + (OUT ? 'EOMONTH($F$2,0)' : '$F$2') + ',B' + r + ')', w = function (x) { return 'IF($A' + r + '="","",' + x + ')'; };
      // 보수월액 기본 = 월 과세 금액 + 비과세 한도 넘는 돈 (화면 taxM 과 같게)
      var mb = 'SUM(L' + r + ':R' + r + ')-(MIN(N(O' + r + '),' + nt.meal + ')+MIN(N(P' + r + '),' + nt.car + ')+MIN(N(Q' + r + '),' + nt.childPer + '*MAX(1,N(E' + r + '))))', npb = 'IF(N(J' + r + ')>0,J' + r + ',' + mb + ')', hib = 'IF(N(K' + r + ')>0,K' + r + ',' + (OUT ? 'X' + r : mb) + ')';
      var pr = function (c) { return RD('N(' + c + r + ')*U' + r); }; // 일할한 수당 하나 (끝전 Q2)
      var lim = 'MIN(' + pr('O') + ',' + nt.meal + ')+MIN(' + pr('P') + ',' + nt.car + ')+MIN(' + pr('Q') + ',' + nt.childPer + '*MAX(1,N(E' + r + ')))';
      var limM = 'MIN(N(O' + r + '),' + nt.meal + ')+MIN(N(P' + r + '),' + nt.car + ')+MIN(N(Q' + r + '),' + nt.childPer + '*MAX(1,N(E' + r + ')))';
      var npF = function (rate) { return 'IF(' + npb + '<=0,0,ROUNDDOWN(MIN(' + R.np.max + ',MAX(' + R.np.min + ',ROUNDDOWN(' + npb + ',-3)))*' + rate + ',-1))'; };
      // 건강: 퇴사 달은 이번 달 과세 급여 × 요율 (하한 없음 · 퇴직정산 따로)
      var hiF = function (rate) { return OUT ? 'IF(' + hib + '<=0,0,MIN(' + R.hi.capEach + ',ROUNDDOWN(' + hib + '*' + rate + ',-1)))' : 'IF(' + hib + '<=0,0,MIN(' + R.hi.capEach + ',MAX(' + R.hi.floorTotal / 2 + ',ROUNDDOWN(' + hib + '*' + rate + ',-1))))'; };
      var rat = 'IF(N(F' + r + ')>0,F' + r + ',1)', m0 = 'EOMONTH(' + dt + ',-1)+1';
      return {
        G: OUT ? '"O"' : 'IF(DAY(' + dt + ')=1,"O","X")', H: OUT ? '"O"' : 'IF(DAY(' + dt + ')=1,"O","X")',
        S: OUT ? w('IF($I$2="30일",MIN(30,DAY(' + dt + ')),IF($I$2="근무일",NETWORKDAYS(' + m0 + ',' + dt + '),DAY(' + dt + ')))')
          : w('IF($I$2="30일",MIN(30,EOMONTH(' + dt + ',0)-' + dt + '+1),IF($I$2="근무일",NETWORKDAYS(' + dt + ',EOMONTH(' + dt + ',0)),EOMONTH(' + dt + ',0)-' + dt + '+1))'),
        T: w('IF($I$2="30일",30,IF($I$2="근무일",NETWORKDAYS(EOMONTH(' + dt + ',-1)+1,EOMONTH(' + dt + ',0)),DAY(EOMONTH(' + dt + ',0))))'),
        U: w(q('S') + '/' + q('T')),
        V: w(['L', 'M', 'N', 'O', 'P', 'Q'].map(pr).join('+') + '+N(R' + r + ')'),
        W: w(lim), X: w(q('V') + '-' + q('W')),
        Y: w('IF(G' + r + '="X",0,' + npF('$C$3') + ')'), Z: w('IF(H' + r + '="X",0,' + hiF('$E$3') + ')'),
        AA: w('ROUNDDOWN(Z' + r + '*$G$3,-1)'), AB: w('IF(I' + r + '="X",0,ROUNDDOWN(X' + r + '*$I$3,-1))'),
        AC: OUT ? w('0') : w('ROUNDDOWN(MAX(0,AM' + r + '-AN' + r + ')*' + rat + ',-1)'), AD: OUT ? w('0') : w('ROUNDDOWN(AC' + r + '*0.1,-1)'),
        AE: w('SUM(Y' + r + ':AD' + r + ')'), AF: w('V' + r + '-AE' + r),
        AG: w('Y' + r + '+Z' + r + '+AA' + r + '+IF(I' + r + '="X",0,ROUNDDOWN(X' + r + '*($I$3+' + sizeF('$L$2') + '),-1))+ROUNDDOWN(X' + r + '*(N($O$2)+' + R.ind.commute + ')/1000,-1)'),
        AH: w('V' + r + '+AG' + r),
        AI: w('SUM(L' + r + ':R' + r + ')'), AJ: w('SUM(AQ' + r + ':AT' + r + ')'), AK: w('AU' + r + '+AV' + r), AL: w('AI' + r + '-AJ' + r + '-AK' + r),
        AM: w(taxF('X' + r, 'C' + r)), AN: w(kidF('D' + r)), AO: w(taxF('AP' + r, 'C' + r)),
        AP: w('AI' + r + '-(' + limM + ')'), AQ: w(npF('$C$4')), AR: w(hiF('$E$4')), AS: w('ROUNDDOWN(AR' + r + '*$G$4,-1)'),
        AT: w('IF(I' + r + '="X",0,ROUNDDOWN(AP' + r + '*$I$4,-1))'), AU: w('ROUNDDOWN(MAX(0,AO' + r + '-AN' + r + ')*' + rat + ',-1)'), AV: w('ROUNDDOWN(AU' + r + '*0.1,-1)')
      };
    };
    var CK = ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'AA', 'AB', 'AC', 'AD', 'AE', 'AF', 'AG', 'AH', 'AI', 'AJ', 'AK', 'AL', 'AM', 'AN', 'AO', 'AP', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AV'];
    if (OUT) CK = CK.slice(0, CK.indexOf('AH') + 1); // 퇴사: 만근 · 계산 보조 칸 없음
    var AUXC = ['AM', 'AN', 'AO', 'AP', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AV'];
    var pRow = function (r, one) {
      var f = F(r), inN = function (k) { return { v: one && d[k] ? d[k] : '', s: X.inNum }; };
      return { c: [{ v: one ? '직원1' : '', s: X.inTx }, { v: one ? xSerial(OUT ? o.e : o.s) : '', s: X.inDate }, { v: one ? fam : '', s: X.inNum }, { v: one ? kids : '', s: X.inNum }, { v: one ? u6 : '', s: X.inNum }, { v: ratio, s: X.inPct },
        { f: f.G, v: one ? v.G : 'O', s: X.auto }, { f: f.H, v: one ? v.H : 'O', s: X.auto }, { v: 'O', s: X.inTxc }, { v: one && ib ? ib : '', s: X.inNum }, { v: one && ib && !OUT ? ib : '', s: X.inNum },
        inN('L'), inN('M'), inN('N'), inN('O'), inN('P'), inN('Q'), inN('R')].concat(CK.map(function (k) {
          return { f: f[k], v: one ? v[k] : '', s: k === 'U' ? X.pct : AUXC.indexOf(k) >= 0 ? X.aux : k === 'S' || k === 'T' ? X.num : k === 'AF' || k === 'AL' ? X.totNum : X.num };
        })) };
    };
    var SUMC = ['L', 'M', 'N', 'O', 'P', 'Q', 'R', null, null, null, 'V', 'W', 'X', 'Y', 'Z', 'AA', 'AB', 'AC', 'AD', 'AE', 'AF', 'AG', 'AH', 'AI', 'AJ', 'AK', 'AL'];
    if (OUT) SUMC = SUMC.slice(0, SUMC.indexOf('AH') + 1);
    var H6 = ['성명', OUT ? '퇴사일' : '입사일', '가족 수', '8~20세 자녀', '6세 이하 자녀', '원천징수 비율', '국민연금 (O=공제)', '건강보험 (O=공제)', '고용보험 (O=공제)', '국민연금 기준(직접)', OUT ? '건강 기준(직접)' : '건강 보수월액(직접)'].map(function (x) { return hw(x); })
        .concat([hw('기본급'), { v: hM, s: X.hdIn }, { v: hN, s: X.hdIn }, hw('식대'), hw(hP), hw('출산·보육 수당'), hw('일할 안 하는 수당'), hw('근무 날수'), hw('그 달 날수'), hw('비율'), hw('지급 합계'), hw('비과세'), hw('과세 급여'),
          hw('국민연금'), hw('건강보험'), hw('장기요양'), hw('고용보험'), hw(OUT ? '소득세 (연말정산)' : '소득세'), hw('지방 소득세'), hw('공제 합계'), hw(OUT ? '공제 후 금액' : '실수령액'), hw('회사 4대보험'), hw('회사 인건비')]);
    if (!OUT) H6 = H6.concat([hw('만근 지급 합계'), hw('만근 4대보험'), hw('만근 소득세 + 지방'), hw('만근 실수령액'),
          hw('간이세액표 (이번 달)'), hw('자녀 세액공제'), hw('간이세액표 (만근)'), hw('만근 과세 급여'), hw('만근 국민연금'), hw('만근 건강보험'), hw('만근 장기요양'), hw('만근 고용보험'), hw('만근 소득세'), hw('만근 지방소득세')]);
    var H5 = [{ v: '입력 (사람마다)', s: X.gBand, n: 11 }, { v: '월 금액 (한 달 전체)', s: X.gM, n: 7 }, { v: '일할', s: X.gD, n: 3 }, { v: '급여', s: X.gP, n: 3 }, { v: '계산', s: X.g2, n: 10 }];
    if (!OUT) H5 = H5.concat([{ v: '만근 기준 (다음 달부터)', s: X.kBandC, n: 4 }, { v: '계산 보조 (고치지 않음)', s: X.g3, n: 10 }]);
    var rows = [
      { h: 30, c: [{ v: SN, s: X.title, n: 9 }, { v: '노란 칸 = 입력', s: X.badge, n: 2 }] },                                         // 1
      { h: 30, c: [hw('회사명'), { v: '', s: X.inTx, n: 3 }, hw('지급월'), { v: monthSerial(py, pm), s: X.inMon, n: 2 }, hw('계산 방식'), { v: mName, s: X.inTxc, n: 2 }, hw('상시근로자 수'), { v: SIZE_X[0][1], s: X.inTxc, n: 2 },
        hw('산재 요율(‰)'), { v: 8, s: X.inNum }, hw('일할 끝전'), { v: '원 미만 버림', s: X.inTxc }, { v: '※ 일할한 수당마다 끝전 칸대로 (10원 = 1의 자리 0) · 4대보험 · 소득세 10원 미만 버림 · 이름이 빈 줄은 계산 안 함', s: X.mu, n: 12 }] }, // 2
      { h: 30, c: [hw('지급월 요율 (' + rt.y + '년)'), hw('국민연금'), { v: rt.np, s: X.inPct }, hw('건강'), { v: rt.hi, s: X.inPct }, hw('장기요양'), { v: rt.ltc, s: X.inPct }, hw('고용'), { v: rt.ei, s: X.inPct },
        mu('근로자분 · 장기요양은 건강보험료 대비 · 이번 달 칸(Y~AB)에 씀', 8)] },                                                                       // 3
      OUT ? { h: 30, c: [{ v: '퇴사 달 공제', s: X.kBandC }, { v: '국민연금 = 보수월액 한 달치 · 건강보험 · 장기요양 = 이번 달 과세 급여 (공단 고지와 차이는 퇴직정산) · 소득세 = 중도퇴사 연말정산으로 따로 (여기선 0)', s: X.kSoft, n: 16 }] }
        : { h: 30, c: [{ v: '만근 달 요율 (' + rk.y + '년)', s: X.kBandC }, hw('국민연금'), { v: rk.np, s: X.inPct }, hw('건강'), { v: rk.hi, s: X.inPct }, hw('장기요양'), { v: rk.ltc, s: X.inPct }, hw('고용'), { v: rk.ei, s: X.inPct },
        { v: '만근 칸(AI~AL)에 씀 · 지급월 다음 달 연도 요율', s: X.kSoft, n: 8 }] },                                                                      // 4
      { h: 22, c: H5 },                                                                                                                             // 5
      { h: 42, c: H6 }                                                                                                                              // 6
    ];
    for (var r = L0; r <= L1; r++) rows.push(pRow(r, r === L0));                                                                                    // 7~26
    rows.push({ c: [{ v: '합계', s: X.totTx, n: 11 }].concat(SUMC.map(function (k) { return k ? { f: 'SUM(' + k + L0 + ':' + k + L1 + ')', v: k.length === 1 && d[k] != null ? d[k] || 0 : v[k], s: X.totNum } : { v: '', s: X.totTx }; })) }); // 27
    rows.push(gap, OUT
      ? { c: [{ v: '※ 퇴사일을 비우면 그 달 말일까지 · 근무 날수 = 1일 ~ 퇴사일 · 국민연금 · 건강보험 O = 공제 (직접 고쳐 써도 됨) · 건강 기준(직접)을 비우면 이번 달 과세 급여 · 비과세 한도: 식대 · 자가운전 월 ' + won(nt.meal / 10000) + '만원 · 보육 6세 이하 자녀 1명당 ' + won(nt.childPer / 10000) + '만원', s: X.note, n: 30 }] }
      : { c: [{ v: '※ 국민연금 · 건강보험 O/X 는 입사일로 자동(1일 입사만 O) – 직접 고쳐 써도 됨 · O = 공제 · 과세 수당 칸 제목(M6 · N6) 고쳐 쓰기 · 비과세 한도: 식대 · 자가운전 월 ' + won(nt.meal / 10000) + '만원 · 보육 6세 이하 자녀 1명당 ' + won(nt.childPer / 10000) + '만원', s: X.note, n: 30 }] }, // 29
      { c: [{ v: OUT ? '※ 퇴사한 달 소득세는 중도퇴사 연말정산 결과(결정세액 − 이미 뗀 세액)로 떼므로 이 표에서는 0 · 공제 후 금액 = 지급 합계 − 4대보험' : '※ 만근 기준 = 월 금액 그대로 · 국민연금 · 건강보험 한 달치 · 4줄 요율(지급월 다음 달 연도) · 소득세는 간이세액표(2026.3.1 시행) − 자녀 세액공제 × 비율', s: X.note, n: 30 }] }); // 30

    // 급여명세서 (이름 고르기)
    var ix = function (c) { return 'INDEX(' + LN + c + '$' + L0 + ':' + c + '$' + L1 + ',MATCH($B$4,' + LN + '$A$' + L0 + ':$A$' + L1 + ',0))'; };
    var PC = ['L', 'M', 'N', 'O', 'P', 'Q', 'R'], PH = ['기본급', hM, hN, '식대', hP, '출산·보육 수당', '일할 안 하는 수당'];
    var DD = [['국민연금', 'Y', 'AQ'], ['건강보험', 'Z', 'AR'], ['장기요양보험', 'AA', 'AS'], ['고용보험', 'AB', 'AT'], ['소득세', 'AC', 'AU'], ['지방소득세', 'AD', 'AV']];
    var bd3 = function (a, b) { return { h: 22, c: [{ v: a, s: X.band, n: 3 }, { v: b, s: X.band, n: 3 }] }; };
    var dt0 = xSerial(o.s);
    var sl = [
      { h: 34, c: [{ v: '급 여 명 세 서', s: X.title, n: 5 }, { v: '노란 칸 = 선택', s: X.badge }] },                                          // 1
      gap,                                                                                                                                         // 2
      { c: [lb('회사명'), { f: LN + 'B2&""', v: '', s: X.tx, n: 2 }, lb('지급월'), { f: LN + 'F2', v: monthSerial(py, pm), s: X.mon, n: 2 }] },     // 3
      { c: [lb('성명'), { f: LN + 'A' + L0, v: '직원1', s: X.inTxc, n: 2 }, lb(OUT ? '퇴사일' : '입사일'), { f: 'TEXT(IF(' + ix('B') + '="",' + (OUT ? 'EOMONTH(' + LN + 'F2,0)' : LN + 'F2') + ',' + ix('B') + '),"yyyy-mm-dd")', v: OUT ? o.e : o.s, s: X.txc, n: 2 }] }, // 4
      { c: [lb('근무 날수'), { f: ix('S') + '&" / "&' + ix('T') + '&"일 ("&TEXT(' + ix('U') + ',"0.00%")&")"', v: p.num + ' / ' + p.den + '일 (' + (U * 100).toFixed(2) + '%)', s: X.txc, n: 2 },
        lb('가족 수 / 자녀'), { f: ix('C') + '&"명 / "&' + ix('D') + '&"명"', v: fam + '명 / ' + kids + '명', s: X.txc, n: 2 }] },                         // 5
      gap,                                                                                                                                         // 6
      bd3('지급 내역', '공제 내역'),                                                                                                               // 7
      { c: [hd('항목'), hd('월 금액'), hd('지급액'), hd('항목'), hd('공제액', 2)] }                                                                 // 8
    ];
    PC.forEach(function (c, i) {
      var dd = DD[i], pay = c === 'R' ? d.R : fl(d[c] * U);
      sl.push({ c: [{ f: LN + c + '6', v: PH[i], s: X.lb }, { f: 'N(' + ix(c) + ')', v: d[c], s: X.num }, { f: c === 'R' ? 'N(' + ix('R') + ')' : RD('N(' + ix(c) + ')*' + ix('U'), LN + '$Q$2'), v: pay, s: X.num },
        dd ? lb(dd[0]) : { v: '', s: X.lb }, dd ? { f: 'N(' + ix(dd[1]) + ')', v: v[dd[1]], s: X.num, n: 2 } : { v: '', s: X.num, n: 2 }] });             // 9~15
    });
    sl.push({ c: [{ v: '지급액 계', s: X.totTx }, { v: '', s: X.totTx }, { f: 'N(' + ix('V') + ')', v: v.V, s: X.totNum }, { v: '공제액 계', s: X.totTx }, { f: 'N(' + ix('AE') + ')', v: v.AE, s: X.totNum, n: 2 }] }, // 16
      gap,                                                                                                                                         // 17
      { h: 32, c: [{ v: OUT ? '공제 후 금액 (소득세 전)' : '실수령액 (차인지급액)', s: X.payL, n: 3 }, { f: 'N(' + ix('AF') + ')', v: v.AF, s: X.payV, n: 3 }] }, // 18
      gap);                                                                                                                                        // 19
    var ndR = '"일할: 월 금액 × "&' + ix('S') + '&"/"&' + ix('T') + '&"일 ("&' + LN + 'I2&" · ' + (OUT ? '1일 ~ 퇴사일' : '입사일 ~ 말일') + ' · "&' + LN + 'Q2&") · 일할 안 하는 수당은 월 금액 그대로"';
    var ndV = '일할: 월 금액 × ' + p.num + '/' + p.den + '일 (' + mName + ' · ' + (OUT ? '1일 ~ 퇴사일' : '입사일 ~ 말일') + ' · 원 미만 버림) · 일할 안 하는 수당은 월 금액 그대로';
    if (OUT) sl.push(
      { h: 22, c: [{ v: '계산 방법', s: X.band, n: 6 }] },                                                                                          // 20
      { h: 30, c: [{ f: ndR, v: ndV, s: X.noteW, n: 6 }] },                                                                                         // 21
      { h: 30, c: [{ v: '국민연금: 보수월액 기준 한 달치 · 건강보험 · 장기요양: 이번 달 과세 급여 기준 (공단 고지와 차이는 퇴직정산) · 고용보험: 이번 달 과세 급여 × 요율', s: X.noteW, n: 6 }] }, // 22
      { h: 30, c: [{ v: '소득세 · 지방소득세: 퇴사한 달은 중도퇴사 연말정산 결과(결정세액 − 이미 뗀 세액)로 떼므로 여기서는 0', s: X.noteW, n: 6 }] },       // 23
      { h: 30, c: [{ v: '비과세: 식대 · 자가운전보조금 월 ' + won(nt.meal / 10000) + '만원까지, 출산·보육수당 6세 이하 자녀 1명당 월 ' + won(nt.childPer / 10000) + '만원까지 (일할된 금액 기준)', s: X.noteW, n: 6 }] }); // 24
    else sl.push(
      { h: 22, c: [{ v: '참고 – 만근 급여 예시 (다음 달부터 한 달 다 근무 시)', s: X.kBand, n: 4 }, { v: '지급월', s: X.kBandC }, { f: 'EDATE(' + LN + 'F2,1)', v: monthSerial(pm === 11 ? py + 1 : py, (pm + 1) % 12), s: X.kSoft }] }, // 20
      bd3('지급 내역', '공제 내역'),                                                                                                               // 21
      { c: [hd('항목'), hd('지급액', 2), hd('항목'), hd('공제액', 2)] });                                                                           // 22
    PC.forEach(function (c, i) {
      var dd = DD[i];
      sl.push({ c: [{ f: LN + c + '6', v: PH[i], s: X.lb }, { f: 'N(' + ix(c) + ')', v: d[c], s: X.num, n: 2 },
        dd ? lb(dd[0]) : { v: '', s: X.lb }, dd ? { f: 'N(' + ix(dd[2]) + ')', v: v[dd[2]], s: X.num, n: 2 } : { v: '', s: X.num, n: 2 }] });             // 23~29
    });
    sl.push({ c: [{ v: '지급액 계', s: X.totTx }, { f: 'SUM(B23:B29)', v: v.AI, s: X.totNum, n: 2 }, { v: '공제액 계', s: X.totTx }, { f: 'SUM(E23:E28)', v: v.AJ + v.AK, s: X.totNum, n: 2 }] }, // 30
      gap,                                                                                                                                         // 31
      { h: 32, c: [{ v: '실수령액 (만근 예시)', s: X.payL, n: 3 }, { f: 'B30-E30', v: v.AL, s: X.payV, n: 3 }] },                                       // 32
      gap,                                                                                                                                         // 33
      { h: 22, c: [{ v: '계산 방법', s: X.band, n: 6 }] },                                                                                          // 34
      { h: 30, c: [{ f: ndR, v: ndV, s: X.noteW, n: 6 }] }, // 35
      { h: 30, c: [{ f: 'IF(' + ix('G') + '="X","국민연금 · 건강보험 · 장기요양: 1일이 아닌 날 입사해 입사한 달은 없음","국민연금 · 건강보험 · 장기요양: 보수월액 기준 한 달치")', v: first ? '국민연금 · 건강보험 · 장기요양: 보수월액 기준 한 달치' : '국민연금 · 건강보험 · 장기요양: 1일이 아닌 날 입사해 입사한 달은 없음', s: X.noteW, n: 6 }] }, // 36
      { h: 30, c: [{ v: '고용보험 = 이번 달 과세 급여 × 요율 · 소득세 = 간이세액표 − 자녀 세액공제 × 원천징수 비율 · 지방소득세 = 소득세 × 10% (10원 미만 버림)', s: X.noteW, n: 6 }] }, // 37
      { h: 30, c: [{ v: '비과세: 식대 · 자가운전보조금 월 ' + won(nt.meal / 10000) + '만원까지, 출산·보육수당 6세 이하 자녀 1명당 월 ' + won(nt.childPer / 10000) + '만원까지 (일할된 금액 기준)', s: X.noteW, n: 6 }] }, // 38
      { h: 30, c: [{ f: '"만근 예시: 월 금액 그대로 · "&TEXT(EDATE(' + LN + 'F2,1),"yyyy")&"년 요율(대장 4줄) · 국민연금 · 건강보험 · 장기요양은 보수월액 한 달치 · 소득세는 월 과세 급여로 간이세액표"', v: '만근 예시: 월 금액 그대로 · ' + rk.y + '년 요율(대장 4줄) · 국민연금 · 건강보험 · 장기요양은 보수월액 한 달치 · 소득세는 월 과세 급여로 간이세액표', s: X.noteW, n: 6 }] }); // 39
    var W0 = [13, 11, 7, 7, 7, 9, 10, 8, 10, 11, 11].concat(Array(7).fill(11), [7, 7, 9.5], Array(3).fill(11.5), Array(10).fill(11), Array(4).fill(12), Array(10).fill(10.5));
    if (OUT) W0 = W0.slice(0, 34); // A ~ AH
    return { name: SN + '_' + py + '-' + ('0' + (pm + 1)).slice(-2) + '.xlsx', blob: xlsxBook([
      { name: SN, cols: W0, rows: rows, freeze: [1, 6],
        dv: [{ ref: 'I2', list: '역일수,30일,근무일' }, { ref: 'L2', list: SIZE_X.map(function (x) { return x[1]; }).join(',') }, { ref: 'Q2', list: RDL }, { ref: 'G' + L0 + ':I' + L1, list: 'O,X' }] },
      { name: '급여명세서', cols: [16, 13, 13, 14, 13, 13], rows: sl, dv: [{ ref: 'B4', src: LN + '$A$' + L0 + ':$A$' + L1 }] },
      taxSheet()
    ]) };
  }

  // 건강보험 퇴직정산 엑셀 (한 장): 노란 칸 = 입력, 나머지 = 화면과 같은 계산식 (calc.js hiMonths · hiSettle · hiMonthlyPaid) · 줄 번호 고정
  function hisXlsx(o, mm, r, x) {
    var lb = function (v, k) { return { v: v, s: X.lb, n: k }; }, hd = function (v, k) { return { v: v, s: X.hd, n: k }; }, mu = function (v, k) { return { v: v, s: X.mu, n: k }; };
    var band = function (v) { return { h: 22, c: [{ v: v, s: X.band, n: 6 }] }; }, gap = { h: 8, c: [] };
    var cap = R.hi.capEach, lr = R.ltc.incomeRate / R.hi.total, direct = o.paidMode === 'direct', pm = x.pm || { hi: 0, ltc: 0 };
    var DIR = '직접 입력', mode = direct ? DIR : '보수월액 기준', isD = 'B20="' + DIR + '"';
    var verdict = r.diff > 0 ? '추가로 낼 금액 (근로자)' : r.diff < 0 ? '돌려받을 금액 (근로자)' : '정산 차액';
    var rows = [
      { h: 34, c: [{ v: '건강보험 퇴직정산 모의계산', s: X.title, n: 5 }, { v: '노란 칸 = 입력', s: X.badge }] },                                        // 1
      { c: [{ v: '※ 모의계산 – 실제 정산 금액은 공단 고지 금액 기준', s: X.noteR, n: 6 }] },                                                          // 2
      gap,                                                                                                                                         // 3
      { c: [lb('회사명'), { v: '', s: X.inTx, n: 2 }, lb('성명'), { v: '', s: X.inTx, n: 2 }] },                                                  // 4
      { c: [lb('입사일(취득일)'), { v: xSerial(o.join), s: X.inDate }, lb('퇴직일'), { v: xSerial(o.retire), s: X.inDate }, lb('정산 연도'), { f: 'YEAR(D5)', v: mm.year, s: X.txc }] }, // 5
      { c: [{ v: '', s: X.lb }, hd('자동'), hd('직접'), hd('적용'), mu('', 2)] },                                                                   // 6
      { c: [lb('근무월수'), { f: 'MAX(0,MONTH(D5)-IF(YEAR(B5)=F5,MONTH(B5),1)+1)', v: mm.workMonths, s: X.num }, { v: o.monthsOv > 0 ? o.monthsOv : '', s: X.inNum },
        { f: 'IF(C7>0,C7,B7)', v: x.months, s: X.num }, mu('보수총액을 나누는 달 수 (입사한 달 포함)', 2)] },                                         // 7
      { c: [lb('부과월수'), { f: 'MAX(0,MONTH(D5)-IF(YEAR(B5)=F5,MONTH(B5)+IF(DAY(B5)=1,0,1),1)+1)', v: mm.months, s: X.num }, { v: o.chargeOv > 0 ? o.chargeOv : '', s: X.inNum },
        { f: 'IF(C8>0,C8,B8)', v: x.charge, s: X.num }, mu('1일 아닌 날 입사하면 입사한 달 빼기', 2)] },                                            // 8
      gap,                                                                                                                                         // 9
      band('① 정산 보수월액'),                                                                                                                       // 10
      { c: [lb('퇴직 연도 보수총액'), { v: o.total || 0, s: X.inNum, n: 2 }, mu('비과세 빼고 · 상여 · 연차수당 포함', 3)] },                           // 11
      { c: [{ v: '정산 보수월액', s: X.totTx }, { f: 'ROUNDDOWN(B11/MAX(1,D7),0)', v: r.monthly, s: X.totNum, n: 2 }, mu('보수총액 ÷ 근무월수 · 원 미만 버림', 3)] }, // 12
      gap,                                                                                                                                         // 13
      band('② 내야 할 보험료 (근로자분)'),                                                                                                           // 14
      { c: [hd('항목'), hd('요율'), hd('월 보험료'), hd('부과월수'), hd('합계'), hd('비고')] },                                                     // 15
      { c: [lb('건강보험료'), { v: R.hi.rate, s: X.inPct }, { f: 'MIN(' + cap + ',ROUNDDOWN(B12*B16,-1))', v: r.hiM, s: X.num }, { f: 'D8', v: x.charge, s: X.num }, { f: 'C16*D16', v: r.hiDue, s: X.num }, mu('월 상한 ' + won(cap))] }, // 16
      { c: [lb('장기요양보험료'), { v: lr, s: X.inPct }, { f: 'ROUNDDOWN(C16*B17,-1)', v: r.ltcM, s: X.num }, { f: 'D8', v: x.charge, s: X.num }, { f: 'C17*D17', v: r.ltcDue, s: X.num }, mu('건강보험료 대비')] }, // 17
      gap,                                                                                                                                         // 18
      band('③ 이미 낸 보험료 (근로자분)'),                                                                                                           // 19
      { c: [lb('계산 방식'), { v: mode, s: X.inTxc, n: 2 }, mu('보수월액 기준 · 직접 입력 (칸 눌러 고르기)', 3)] },                                    // 20
      { c: [lb('기준 보수월액'), { v: o.base || '', s: X.inNum, n: 2 }, mu('고지서 · 급여대장 보수월액', 3)] },                                         // 21
      { c: [lb('직접 입력'), { v: direct ? o.paidHi || 0 : '', s: X.inNum }, { v: direct ? o.paidLtc || 0 : '', s: X.inNum }, mu('건강 · 장기요양 낸 합계 (직접 입력일 때)', 3)] }, // 22
      { c: [hd('항목'), hd('월 보험료'), hd('부과월수'), hd('이미 낸 합계'), hd('', 2)] },                                                          // 23
      { c: [lb('건강보험료'), { f: 'MIN(' + cap + ',ROUNDDOWN(N(B21)*B16,-1))', v: pm.hi, s: X.num }, { f: 'D8', v: x.charge, s: X.num }, { f: 'IF(' + isD + ',N(B22),B24*C24)', v: r.paidHi, s: X.num }, mu('', 2)] }, // 24
      { c: [lb('장기요양보험료'), { f: 'ROUNDDOWN(B24*B17,-1)', v: pm.ltc, s: X.num }, { f: 'D8', v: x.charge, s: X.num }, { f: 'IF(' + isD + ',N(C22),B25*C25)', v: r.paidLtc, s: X.num }, mu('', 2)] }, // 25
      gap,                                                                                                                                         // 26
      band('④ 정산 (근로자분)'),                                                                                                                     // 27
      { c: [hd('항목'), hd('내야 할 보험료'), hd('이미 낸 보험료'), hd('차액'), hd('', 2)] },                                                        // 28
      { c: [lb('건강보험료'), { f: 'E16', v: r.hiDue, s: X.num }, { f: 'D24', v: r.paidHi, s: X.num }, { f: 'B29-C29', v: r.hiDiff, s: X.num }, mu('', 2)] }, // 29
      { c: [lb('장기요양보험료'), { f: 'E17', v: r.ltcDue, s: X.num }, { f: 'D25', v: r.paidLtc, s: X.num }, { f: 'B30-C30', v: r.ltcDiff, s: X.num }, mu('', 2)] }, // 30
      { c: [{ v: '합계', s: X.totTx }, { f: 'B29+B30', v: r.hiDue + r.ltcDue, s: X.totNum }, { f: 'C29+C30', v: r.paidHi + r.paidLtc, s: X.totNum }, { f: 'D29+D30', v: r.diff, s: X.totNum }, { v: '', s: X.totTx, n: 2 }] }, // 31
      gap,                                                                                                                                         // 32
      { h: 32, c: [{ f: 'IF(D31>0,"추가로 낼 금액 (근로자)",IF(D31<0,"돌려받을 금액 (근로자)","정산 차액"))', v: verdict, s: X.payL, n: 2 }, { f: 'ABS(D31)', v: Math.abs(r.diff), s: X.payV, n: 2 },
        lb('총 정산 (회사 포함)'), { f: 'ABS(D31)*2', v: Math.abs(r.diff) * 2, s: X.totNum }] },                                                       // 33
      gap,                                                                                                                                         // 34
      { c: [{ v: '※ 추가로 낼 근로자분이 보수월액보험료 하한액 이상이면 회사 신청으로 12회 이내 분할납부 가능', s: X.note, n: 6 }] },                 // 35
      { c: [{ v: '※ 작년분 차이는 매년 4월 건강보험 연말정산으로 따로 정산 · 이 표는 퇴직 연도분만 · 요율 ' + R.year + '년 기준', s: X.note, n: 6 }] }  // 36
    ];
    return { name: '건강보험_퇴직정산_' + o.retire + '.xlsx', blob: xlsxBook([
      { name: '건강보험 퇴직정산', cols: [17, 13, 13, 13, 14, 20], rows: rows, dv: [{ ref: 'B20', list: '보수월액 기준,' + DIR }] }
    ]) };
  }

  /* ---------- 시작 ---------- */
  function fromHash() {
    var h = location.hash.replace(/^#/, ''), parts = h.split('?'), id = parts[0] || 'pay', qs = parts[1] || '';
    if (ALIAS[id]) { qs = ALIAS[id][1] + (qs ? '&' + qs : ''); id = ALIAS[id][0]; }
    var pane = document.getElementById(id);
    if (pane && qs) { applyState(pane, qs); if (id === 'sev') { buildSegs(pane, read(pane)); applyState(pane, qs); }
      if (id === 'dins') { buildDinsRows(pane, read(pane)); applyState(pane, qs); }
      if (id === 'prorate') { var xn = Math.min(30, +read(pane).xc || 0), xl = []; for (var xi = 0; xi < xn; xi++) xl.push({ n: '', t: '1', a: '', p: true }); proRows(pane, xl); applyState(pane, qs); } }
    activate(pane ? id : 'pay');
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
