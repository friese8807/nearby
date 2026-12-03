// NEARBY_WIDGET — 내 주변 실시간 위젯 본체 (Scriptable 앱용)
// 로더가 실행될 때마다 이 파일을 새로 받아 씁니다. 여기만 고쳐서 올리면 모든 폰의 위젯이 바뀝니다.
// 모양: A안 — 앱과 같은 노선 띠(열차 위치) + 아래 정류장 버스 한 줄씩. 작은·큰·잠금 화면도 같은 방식
// 위치: 휴대폰 위치(Location.current, 100m 정확도) → 서버 near. 위젯 매개변수(길게 눌러 편집 → Parameter)에 즐겨찾기 이름을 적으면 그 한 곳만(서버 favs, 역 = 노선 띠 B안, 정류장 = 점 줄 B안), 역 이름이면 그 역 기준.

const APP_URL = "https://friese8807.github.io/nearby/";
const DARK = (() => { try { return Device.isUsingDarkAppearance(); } catch (e) { return false; } })();
const C = DARK
  ? { ink: Color.white(), sub: new Color("#aab4c3"), pill: new Color("#2a3a52"), pillInk: new Color("#cfe3f7"), big: new Color("#8cc4f5"), track: new Color("#ffffff", 0.25), soft: new Color("#ffffff", 0.07), bg: "#18212f", red: new Color("#ff9f9a") }
  : { ink: new Color("#16202c"), sub: new Color("#6b7684"), pill: new Color("#e7f0fa"), pillInk: new Color("#1f4f80"), big: new Color("#1f6fb2"), track: new Color("#d3dce6"), soft: new Color("#f2f6fa"), bg: "#ffffff", red: new Color("#c0392b") };
const pad = n => String(n).padStart(2, "0");
const FONT = { r: "systemFont", m: "mediumSystemFont", s: "semiboldSystemFont", b: "boldSystemFont", h: "heavySystemFont" };
function txt(st, s, size, color, w, scale) { const t = st.addText(String(s)); t.font = Font[FONT[w || "r"]](size); t.textColor = color || C.ink; t.lineLimit = 1; t.minimumScaleFactor = scale || 0.6; return t; }
function hstack(p) { const s = p.addStack(); s.layoutHorizontally(); s.centerAlignContent(); return s; }
function vstack(p) { const s = p.addStack(); s.layoutVertically(); return s; }
/* 위젯 안쪽 폭: 화면 폭으로 계산 (고정 폭이면 왼쪽으로 쏠림) */
const SW = (() => { try { return Device.screenSize().width; } catch (e) { return 393; } })();
const MED_W = (([[430, 364], [414, 360], [402, 345], [393, 338], [375, 329], [360, 322]].find(([k]) => SW >= k) || [0, Math.round(SW * 0.86)])[1]) - 28 - 2;
const SMALL_W = (SW >= 428 ? 170 : SW >= 390 ? 158 : 148) - 28 - 2;

/* 노선·버스 색 (앱과 같은 표) */
const LC = [[/수인|분당/, "#F5A200"], [/신분당/, "#D4003B"], [/공항/, "#0090D2"], [/GTX/i, "#9A6292"], [/경의|중앙선/, "#77C4A3"], [/우이신설/, "#B0CE18"], [/에버라인/, "#56AD2D"],
  [/부산\s*1/, "#F06A00"], [/부산\s*2/, "#81BF48"], [/부산\s*3/, "#BB8C00"], [/부산\s*4/, "#217DCB"],
  [/(^|\D)1호선/, "#0052A4"], [/(^|\D)2호선/, "#00A84D"], [/(^|\D)3호선/, "#EF7C1C"], [/(^|\D)4호선/, "#00A5DE"], [/(^|\D)5호선/, "#996CAC"], [/(^|\D)6호선/, "#CD7C2F"], [/(^|\D)7호선/, "#747F00"], [/(^|\D)8호선/, "#E6186C"], [/(^|\D)9호선/, "#BDB092"]];
const lcHex = n => (LC.find(([r]) => r.test(n || "")) || [0, "#888888"])[1];
const BUS = { 간선: "#3D5BAB", 지선: "#4FA43B", 광역: "#E60012", 직행: "#E60012", 고속: "#E60012", 마을: "#7AB929", 순환: "#E5A40A", 공항: "#0090D2", 일반: "#1F9E8F", 좌석: "#1F9E8F", 급행: "#E60012" };
const bcHex = t => BUS[t] || "#5b7a8c";
const short = n => /^\d호선$/.test(n) ? n[0] : n.replace(/선$/, "");
const busMin = a => a.off ? a.off : a.min <= 1 ? "곧 도착" : a.min + "분";
function badge(p, s, hex, size) { const b = p.addStack(); b.backgroundColor = new Color(hex); b.cornerRadius = 6; b.setPadding(1, 5, 1, 5); txt(b, s, size || 11, Color.white(), "b", 0.7); return b; }

/* 자료: 위치 → 서버 near. 실패하면 마지막 값을 '오프라인'으로 */
async function getData(o) {
  const fm = FileManager.local(), path = fm.joinPath(fm.cacheDirectory(), "nearby-widget" + (o.pin ? "-" + (o.pin.id || o.pin.n || "") : o.st ? "-" + o.st : "") + ".json");
  let d = null, stale = false;
  try {
    if (!o.srv || !o.tok) throw new Error("no server");
    let at = o.at || null;
    if (!at && !o.st && !o.pin) { Location.setAccuracyToHundredMeters(); const L = await Location.current(); at = { lat: L.latitude, lon: L.longitude }; }
    const r = new Request(o.srv); r.method = "POST"; r.timeoutInterval = o.fresh ? 25 : 12;
    r.headers = { "Content-Type": "text/plain;charset=utf-8" };
    r.body = JSON.stringify(o.pin ? { action: "favs", token: o.tok, items: [o.pin] } : Object.assign({ action: "near", token: o.tok, r: 700, w: 1 }, at || {}, o.st ? { st: o.st } : {}));
    const j = await r.loadJSON();
    if (j && j.ok) { d = j.data; fm.writeString(path, JSON.stringify(d)); }
  } catch (e) { d = null; }
  if (!d && fm.fileExists(path)) { try { d = JSON.parse(fm.readString(path)); stale = true; } catch (e) {} }
  if (d) { const n = new Date(); d.when = (stale ? "오프라인 " : "") + pad(n.getHours()) + ":" + pad(n.getMinutes()); }
  return d;
}

/* 열차·버스 그림 (DrawContext) */
/* 열차 모양 (앱 C안과 같게 — 서이사님): 노선 색보다 진하게 + 흰 테두리·그림자 → 같은 색 선 위에서도 보이게.
   테두리·그림자는 모양을 조금씩 옮겨 칠해서 만듦(Scriptable 선 그리기 없이) */
function trainImg(hex, faceRight) {
  const c = new DrawContext(); c.size = new Size(31, 18); c.opaque = false; c.respectScreenScale = true;
  const X = x => faceRight ? x : 31 - x, poly = (pts, dx, dy) => { const p = new Path(); p.move(new Point(X(pts[0][0] + dx), pts[0][1] + dy)); pts.slice(1).forEach(([x, y]) => p.addLine(new Point(X(x + dx), y + dy))); p.closeSubpath(); return p; };
  const body = [[4, 3], [19, 3], [24, 5], [27, 10], [27, 13], [4, 13]];
  const dark = n => Math.round(parseInt(hex.slice(n, n + 2), 16) * 0.7).toString(16).padStart(2, "0");
  c.setFillColor(new Color("#000000", 0.28)); c.addPath(poly(body, 0, 1.6)); c.fillPath();
  c.setFillColor(Color.white()); [[-1.3, 0], [1.3, 0], [0, -1.3], [0, 1.3], [-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => { c.addPath(poly(body, dx, dy)); c.fillPath(); });
  c.setFillColor(new Color("#" + dark(1) + dark(3) + dark(5))); c.addPath(poly(body, 0, 0)); c.fillPath();
  c.setFillColor(Color.white()); [[6, 5], [11, 5], [16, 5]].forEach(([x, y]) => { c.addPath(poly([[x, y], [x + 3.5, y], [x + 3.5, y + 3], [x, y + 3]], 0, 0)); c.fillPath(); });
  return c.getImage();
}
/* 버스 모양 (앱 지도와 같게 — 서이사님): 진한 노선 색 버스 + 흰 테두리·그림자. 색은 곧 오는 버스 노선 색 */
function busImg(hex) {
  const c = new DrawContext(); c.size = new Size(24, 21); c.opaque = false; c.respectScreenScale = true;
  const box = (x, y, w, h, dx, dy) => { const p = new Path(); p.move(new Point(x + dx, y + dy)); p.addLine(new Point(x + w + dx, y + dy)); p.addLine(new Point(x + w + dx, y + h + dy)); p.addLine(new Point(x + dx, y + h + dy)); p.closeSubpath(); return p; };
  const shape = (dx, dy) => [box(3, 3, 18, 12, dx, dy), box(5, 14, 4, 3.5, dx, dy), box(15, 14, 4, 3.5, dx, dy)];
  const fill = (col, dx, dy) => { c.setFillColor(col); shape(dx, dy).forEach(p => { c.addPath(p); c.fillPath(); }); };
  const dark = n => Math.round(parseInt(hex.slice(n, n + 2), 16) * 0.75).toString(16).padStart(2, "0");
  fill(new Color("#000000", 0.28), 0, 1.6);
  [[-1.3, 0], [1.3, 0], [0, -1.3], [0, 1.3], [-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => fill(Color.white(), dx, dy));
  fill(new Color("#" + dark(1) + dark(3) + dark(5)), 0, 0);
  c.setFillColor(Color.white()); [[5, 5, 4], [10, 5, 4], [15, 5, 4]].forEach(([x, y, w]) => { c.addPath(box(x, y, w, 4, 0, 0)); c.fillPath(); });
  return c.getImage();
}
function stopHead(p, b, size, extra) {   // 정류장 줄: 버스 모양 + 이름 → 방면
  const r = hstack(p); r.centerAlignContent(); const a = buses(b, 1)[0];
  const im = r.addImage(busImg(bcHex(a ? a.type : ""))); im.imageSize = new Size(size + 2, size); r.addSpacer(2);
  txt(r, b.name + (b.dir ? " → " + b.dir.replace(/ 방면$/, "") : "") + (extra || ""), size, C.sub, "s", 0.55); return r;
}
/* 노선 띠: 앱과 같은 규칙 — 가운데 이 역, 양쪽 3역, 열차는 이 역 쪽을 향함 */
/* 노선 띠 (앱 X안과 같게 — 서이사님): 오른쪽 방면으로 가는 열차는 선 위, 왼쪽 방면으로 가는 열차는 역 이름 아래.
   글이 옆 칸과 겹치면 가까운 열차만 글(먼 열차는 모양만) — 높이가 늘 같게 */
function strip(p, ln, width) {
  const n = ln.st.length, W = (n - 1) / 2, cw = Math.floor(width / n), hex = lcHex(ln.n), col = new Color(hex), none = new Color("#000000", 0);
  const cellOf = x => Math.sign(x) * Math.min(W, Math.ceil(Math.abs(x)));
  const pick = goR => { const at = {}, lab = {}; (ln.tr || []).filter(t => !!t.goR === goR).sort((a, b) => Math.abs(a.x) - Math.abs(b.x)).forEach(t => { const k = cellOf(t.x); if (at[k]) return; at[k] = t; lab[k] = !lab[k - 1] && !lab[k + 1]; }); return { at, lab }; };
  const U = pick(true), D = pick(false);
  const icon = (st, t) => { st.addSpacer(); if (t) { const im = st.addImage(trainImg(hex, t.goR)); im.imageSize = new Size(22, 13);
      if (t.exp) { const e = st.addStack(); e.backgroundColor = new Color("#E5342A"); e.cornerRadius = 4; e.setPadding(0, 2, 0, 2); txt(e, "급", 7, Color.white(), "b"); } } st.addSpacer(); };
  const label = (st, t, on) => { st.addSpacer(); txt(st, t && on ? t.lbl : " ", 9.5, C.ink, "b", 0.5); st.addSpacer(); };
  const row = hstack(p); row.topAlignContent();
  ln.st.forEach((name, i) => {
    const k = i - W, u = U.at[k], d = D.at[k];
    const c = vstack(row); c.size = new Size(cw, 0); c.centerAlignContent();
    const ul = hstack(c); ul.size = new Size(cw, 11); label(ul, u, U.lab[k]);
    const ui = hstack(c); ui.size = new Size(cw, 13); icon(ui, u);
    const mid = hstack(c); mid.size = new Size(cw, 9);
    const l1 = mid.addStack(); l1.size = new Size((cw - 9) / 2, 3); l1.backgroundColor = i === 0 || !name ? none : col;
    const dot = mid.addStack(); dot.size = new Size(9, 9); dot.cornerRadius = 4.5; dot.backgroundColor = k === 0 ? col : name ? C.track : none;
    const l2 = mid.addStack(); l2.size = new Size((cw - 9) / 2, 3); l2.backgroundColor = i === n - 1 || !name ? none : col;
    const nm = hstack(c); nm.size = new Size(cw, 12); nm.addSpacer(); txt(nm, name ? (k !== 0 && name.length > 4 ? name.slice(0, 3) + "…" : name) : " ", k === 0 ? 10 : 9, k === 0 ? C.ink : C.sub, k === 0 ? "b" : "r", 0.6); nm.addSpacer();
    const di = hstack(c); di.size = new Size(cw, 13); icon(di, d);
    const dl = hstack(c); dl.size = new Size(cw, 11); label(dl, d, D.lab[k]);
  });
}
/* 방면 줄: 오른쪽 방면은 위 띠, 왼쪽 방면은 아래 띠 (앱 X안과 같은 화살표) */
function ends(p, ln) { const e = hstack(p); txt(e, "← " + ln.ends[0] + (/순환$/.test(ln.ends[0]) ? "" : " 방면"), 9, C.sub, "s", 0.6); e.addSpacer(); txt(e, ln.ends[1] + (/순환$/.test(ln.ends[1]) ? "" : " 방면") + " →", 9, C.sub, "s", 0.6); }
const RUN_URL = (() => { try { return "scriptable:///run/" + encodeURIComponent(Script.name()) + "?refresh=1"; } catch (e) { return ""; } })();
function refreshBtn(p, when) { const b = p.addStack(); if (RUN_URL) b.url = RUN_URL; b.centerAlignContent(); b.backgroundColor = C.pill; b.cornerRadius = 10; b.setPadding(2, 8, 2, 8); txt(b, "↻ " + when, 11, C.pillInk, "s"); }
/* 맨 위 줄: 역(또는 정류장) 이름 + 새로 고침 */
function head(w, title, hex, label, d) {
  const h = hstack(w); if (hex) { badge(h, label, hex, 11); h.addSpacer(5); }
  txt(h, title, 14, C.ink, "b", 0.7); h.addSpacer(); refreshBtn(h, d.when); return h;
}
const st0 = d => (d.subway || []).find(s => (s.lines || []).some(l => l.st && (l.tr || []).length)) || (d.subway || [])[0];
const bs0 = d => (d.bus || []).find(b => (b.arr || []).some(a => !a.off));
const buses = (b, n) => b ? b.arr.filter(a => !a.off).slice(0, n) : [];

/* ── 시안 A: 노선 띠 (앱과 같은 모양) + 아래 버스 한 줄 ── */
function medA(w, d, big) {
  const s = st0(d), ln = s && s.lines.find(l => l.st) || (s || {}).lines && s.lines[0];
  if (ln) { head(w, `${s.name}역 · ${s.dist}m`, lcHex(ln.n), short(ln.n), d); w.addSpacer(2); if (ln.st) strip(w, ln, MED_W);
    ends(w, ln); }
  if (big) {   // 큰 위젯: 같은 역 다른 노선, 없으면 다음 가까운 역 띠를 하나 더
    const L2 = s && s.lines.filter(l => l.st && l !== ln)[0], s2 = !L2 && (d.subway || []).filter(x => x !== s && x.lines.some(l => l.st))[0], ln2 = L2 || (s2 && s2.lines.find(l => l.st));
    if (ln2) { w.addSpacer(10); const h = hstack(w); badge(h, short(ln2.n), lcHex(ln2.n), 11); h.addSpacer(5); txt(h, `${(s2 || s).name}역${s2 ? " · " + s2.dist + "m" : ""}`, 13, C.ink, "b"); h.addSpacer(); w.addSpacer(2);
      strip(w, ln2, MED_W); ends(w, ln2); }
  }
  w.addSpacer();
  if (big) {   // 큰 위젯 버스: 정류장 두 곳, 버스마다 칸(번호·분·몇 정거장 전) — 빈 칸 없이
    (d.bus || []).filter(b => buses(b, 1).length).slice(0, 2).forEach((b, k) => {
      if (k) w.addSpacer(8);
      stopHead(w, b, 12, " · " + b.dist + "m").addSpacer(); w.addSpacer(3);
      const r = hstack(w); const cw = Math.floor((MED_W - 12) / 3);
      buses(b, 3).forEach((a, i) => { if (i) r.addSpacer(6); const c = vstack(r); c.size = new Size(cw, 0); c.backgroundColor = C.soft; c.cornerRadius = 8; c.setPadding(5, 7, 5, 7);
        const t = hstack(c); badge(t, a.no, bcHex(a.type), 11); t.addSpacer(); txt(t, busMin(a), 15, a.min <= 3 ? C.red : C.ink, "h", 0.7);
        txt(c, [a.left ? a.left + "정거장 전" : "", a.next ? "다음 " + a.next + "분" : ""].filter(Boolean).join(" · ") || " ", 10, C.sub, "r", 0.6); });
      r.addSpacer();
    });
    return;
  }
  (d.bus || []).filter(b => buses(b, 1).length).slice(0, 2).forEach((b, k) => {   // 정류장 두 곳 (반대편 정류장이 많아서) — 빈 칸 없이
    if (k) w.addSpacer(4);
    const r = hstack(w); const nm = hstack(r); nm.size = new Size(Math.floor(MED_W * 0.36), 0); stopHead(nm, b, 11); nm.addSpacer();
    buses(b, 3).forEach((a, i) => { if (i) r.addSpacer(6); badge(r, a.no, bcHex(a.type), 11); r.addSpacer(3); txt(r, busMin(a), 12.5, a.min <= 3 ? C.red : C.ink, "b"); });
    r.addSpacer();
  });
}
/* 작은 위젯: 가까운 역 한 노선 — 양쪽 방면 다음 열차 큰 글씨 + 가장 빨리 오는 버스 (누르는 곳이 하나라 ↻ 버튼 없음) */
function small(w, d) {
  const s = st0(d), ln = s && s.lines[0];
  if (ln) {
    const h = hstack(w); badge(h, short(ln.n), lcHex(ln.n), 10); h.addSpacer(4); txt(h, s.name, 13, C.ink, "b", 0.6); h.addSpacer(); w.addSpacer(4);
    (ln.dirs || []).slice(0, 2).forEach(x => { const a = x.arr[0]; txt(w, (a ? a.lbl : "–"), 22, new Color(lcHex(ln.n)), "h", 0.6); txt(w, x.dir + (/순환$/.test(x.dir) ? "" : " 방면"), 10.5, C.sub, "s", 0.6); w.addSpacer(2); });
  }
  w.addSpacer();
  const b = bs0(d), a = buses(b, 1)[0];
  if (a) { const r = hstack(w); badge(r, a.no, bcHex(a.type), 10); r.addSpacer(4); txt(r, busMin(a), 13, a.min <= 3 ? C.red : C.ink, "b"); r.addSpacer(); }
  const t = hstack(w); txt(t, d.when, 9.5, C.sub); t.addSpacer();
}
/* 큰 위젯: 중간 위젯 위쪽 그대로 + 다른 노선·다른 역 띠 + 정류장 네 곳 */
function large(w, d) {
  medA(w, d, true);
}
/* 잠금 화면 (아이폰이 한 색으로 칠함 → 흰색 투명도로만) */
const WH = a => new Color("#ffffff", a);
function accessory(w, d, fam) {
  const s = st0(d), ln = s && s.lines[0], x = ln && (ln.dirs || []).find(x => x.arr[0]), a = x && x.arr[0], b = bs0(d), ba = buses(b, 1)[0];
  if (fam === "accessoryInline") { txt(w, [a ? `${s.name} ${a.lbl}` : "", ba ? `${ba.no} ${busMin(ba)}` : ""].filter(Boolean).join(" · ") || "주변 정보 없음", 12, WH(1)); return; }
  if (fam === "accessoryCircular") { w.addSpacer(); const c = hstack(w); c.addSpacer(); txt(c, a ? a.lbl : ba ? busMin(ba) : "–", 15, WH(1), "h", 0.5); c.addSpacer();
    const n = hstack(w); n.addSpacer(); txt(n, s ? s.name : b ? b.name : "", 9, WH(0.7), "s", 0.5); n.addSpacer(); w.addSpacer(); return; }
  txt(w, s ? `🚇 ${s.name} · ${short(ln.n)}` : "🚌 " + (b ? b.name : "내 주변"), 11, WH(0.75), "s", 0.6);
  (ln ? (ln.dirs || []).slice(0, 2) : []).forEach(x => { const a = x.arr[0]; const r = hstack(w); txt(r, a ? a.lbl : "–", 15, WH(1), "h", 0.6); r.addSpacer(4); txt(r, x.dir, 10.5, WH(0.7), "r", 0.6); r.addSpacer(); });
  if (ba) txt(w, `🚌 ${ba.no} ${busMin(ba)}`, 11, WH(0.9), "s", 0.6);
}

/* ── 즐겨찾기 한 곳 고정 위젯 (서이사님 고름: 역 = B안 노선 띠, 정류장 = B안 점 줄) — 위젯 매개변수에 즐겨찾기 이름 ── */
const pinLine = s => (s.lines || []).find(l => (l.dirs || []).some(x => x.arr && x.arr.length)) || (s.lines || [])[0];
const dirNm = x => x.dir + (/순환$|방면$/.test(x.dir) ? "" : " 방면");
const trMin = a => { const m = /^(\d+)분/.exec((a || {}).lbl || ""); return m ? +m[1] : /곧|도착/.test((a || {}).lbl || "") ? 0 : null; };
const minCol = (m, hex) => m != null && m <= 3 ? C.red : hex ? new Color(hex) : C.big;
function pinHead(w, d, title, left) { const h = hstack(w); left(h); txt(h, title, 14, C.ink, "b", 0.6); h.addSpacer(); refreshBtn(h, d.when); return h; }
/* 역: 노선 띠 + (큰 위젯) 방면별 칸·다른 노선 */
function pinStation(w, s, d, fam) {
  const ln = pinLine(s), hex = lcHex(ln.n), big = fam === "large", dirs = (ln.dirs || []).slice(0, 2);
  if (fam === "small") {
    const h = hstack(w); badge(h, short(ln.n), hex, 10); h.addSpacer(4); txt(h, s.name, 13, C.ink, "b", 0.6); h.addSpacer(); w.addSpacer(2);
    dirs.forEach(x => { txt(w, dirNm(x), 9.5, C.sub, "s", 0.6); const r = hstack(w); r.bottomAlignContent();
      (x.arr || []).slice(0, 2).forEach((a, i) => { if (i) r.addSpacer(6); txt(r, a.lbl, i ? 13 : 20, i ? C.sub : minCol(trMin(a), hex), i ? "b" : "h", 0.5); });
      if (!(x.arr || []).length) txt(r, "운행 끝", 13, C.sub, "s"); r.addSpacer(); w.addSpacer(3); });
    w.addSpacer(); const t = hstack(w); txt(t, d.when, 9.5, C.sub); t.addSpacer(); return;
  }
  pinHead(w, d, s.name + "역", h => { badge(h, short(ln.n), hex, 11); h.addSpacer(5); }); w.addSpacer(big ? 6 : 4);
  if (ln.st) { strip(w, ln, MED_W); ends(w, ln); }
  else dirs.forEach(x => { const r = hstack(w); txt(r, dirNm(x), 11, C.sub, "s", 0.6); r.addSpacer(); txt(r, (x.arr || []).slice(0, 2).map(a => a.lbl).join(" · ") || "운행 끝", 15, C.ink, "h", 0.6); w.addSpacer(4); });
  if (!big) { w.addSpacer(); return; }
  const cw = Math.floor((MED_W - 8) / 2);
  const cards = (L, n) => { const r = hstack(w); r.topAlignContent(); (L.dirs || []).slice(0, 2).forEach((x, k) => { if (k) r.addSpacer(8);
      const c = vstack(r); c.size = new Size(cw, 0); c.backgroundColor = C.soft; c.cornerRadius = 10; c.setPadding(6, 8, 6, 8);
      txt(c, (k ? "" : "← ") + dirNm(x) + (k ? " →" : ""), 10.5, C.sub, "s", 0.6); c.addSpacer(2);
      (x.arr || []).slice(0, n).forEach((a, i) => { const q = hstack(c); txt(q, a.lbl, i ? 13 : 17, i ? C.ink : minCol(trMin(a), lcHex(L.n)), i ? "b" : "h", 0.6); q.addSpacer(); txt(q, a.at || a.term || "", 10, C.sub, "r", 0.5); if (i < n - 1) c.addSpacer(2); });
      if (!(x.arr || []).length) txt(c, "운행 끝", 12, C.sub, "s"); }); r.addSpacer(); };
  w.addSpacer(8); cards(ln, 2);
  const o = (s.lines || []).filter(l => l !== ln && (l.dirs || []).length)[0];
  if (o) { w.addSpacer(8); const h = hstack(w); badge(h, short(o.n), lcHex(o.n), 10); h.addSpacer(); w.addSpacer(3); cards(o, 1); }
  w.addSpacer();
}
/* 정류장: 버스마다 한 줄 — 번호 · 남은 정거장 점(오른쪽 끝 = 이 정류장) · 분 */
function dotRow(r, a, size) {
  const L = Math.min(a.left || 0, 8), bc = new Color(bcHex(a.type));
  for (let k = 8; k >= 1; k--) { const dt = r.addStack(); dt.size = new Size(size, size); dt.cornerRadius = size / 2; dt.backgroundColor = k === L ? bc : C.track; r.addSpacer(size * 0.43); }
  const me = r.addStack(); me.size = new Size(size + 2, size + 2); me.cornerRadius = size / 2 + 1; me.backgroundColor = C.ink;
}
function pinStop(w, b, d, fam) {
  const big = fam === "large", A = buses(b, big ? 9 : fam === "small" ? 3 : 4);
  if (fam === "small") {
    const h = hstack(w); const im = h.addImage(busImg(bcHex((A[0] || {}).type))); im.imageSize = new Size(14, 12); h.addSpacer(3); txt(h, b.name, 12, C.ink, "b", 0.5); h.addSpacer(); w.addSpacer(4);
    A.forEach((a, i) => { if (i) w.addSpacer(4); const r = hstack(w); badge(r, a.no, bcHex(a.type), 10); r.addSpacer(); txt(r, busMin(a), 14, minCol(a.min), "h", 0.6); });
    if (!A.length) txt(w, "오는 버스 없음", 12, C.sub, "s");
    w.addSpacer(); const t = hstack(w); txt(t, d.when, 9.5, C.sub); t.addSpacer(); return;
  }
  pinHead(w, d, b.name + (b.dir ? " → " + b.dir.replace(/ 방면$/, "") : ""), h => { const im = h.addImage(busImg(bcHex((A[0] || {}).type))); im.imageSize = new Size(16, 14); h.addSpacer(4); });
  w.addSpacer(big ? 8 : 5);
  A.forEach((a, i) => { if (i) w.addSpacer(big ? 7 : 4); const r = hstack(w); const nb = hstack(r); nb.size = new Size(big ? 74 : 64, 0); badge(nb, a.no, bcHex(a.type), 11); nb.addSpacer();
    dotRow(r, a, 7); r.addSpacer(); if (big && a.next) { txt(r, "다음 " + a.next + "분", 10, C.sub); r.addSpacer(6); }
    txt(r, busMin(a), big ? 16 : 14, a.min <= 3 ? C.red : C.ink, "h"); });
  if (!A.length) txt(w, "지금 오는 버스가 없어요", 12, C.sub, "s");
  w.addSpacer();
}
/* 잠금 화면 (한 색): 위 한 줄 이름, 아래 방면(번호)별 다음 두 대 */
function pinLock(w, d, fam) {
  const s = (d.subway || [])[0], b = (d.bus || [])[0], ln = s && pinLine(s), dirs = ln ? (ln.dirs || []).slice(0, 2) : [], A = b ? buses(b, 3) : [], name = s ? s.name : b ? b.name : "";
  if (fam === "accessoryInline") { txt(w, `${name} ` + (s ? dirs.map(x => `${x.dir.slice(0, 3)} ${(x.arr[0] || {}).lbl || "–"}`) : A.slice(0, 2).map(a => `${a.no} ${busMin(a)}`)).join(" · "), 12, WH(1)); return; }
  if (fam === "accessoryCircular") {
    const a = s ? ((dirs.find(x => x.arr[0]) || {}).arr || [])[0] : A[0];
    w.addSpacer(); const c0 = hstack(w); c0.addSpacer(); txt(c0, s ? short(ln.n) : a ? a.no : "버스", 9, WH(0.7), "s", 0.5); c0.addSpacer();
    const c = hstack(w); c.addSpacer(); txt(c, a ? (s ? a.lbl : busMin(a)) : "–", 14, WH(1), "h", 0.4); c.addSpacer();
    const n = hstack(w); n.addSpacer(); txt(n, name, 8.5, WH(0.7), "s", 0.5); n.addSpacer(); w.addSpacer(); return;
  }
  txt(w, (s ? "🚇 " + name + " · " + short(ln.n) : "🚌 " + name), 11, WH(0.75), "s", 0.6);
  (s ? dirs.map(x => [x.dir, (x.arr || []).slice(0, 2).map(a => a.lbl).join(" · ") || "–"]) : A.slice(0, 2).map(a => [a.no, busMin(a) + (a.next ? " · " + a.next + "분" : "")]))
    .forEach(([k, val]) => { const r = hstack(w); txt(r, k, 10.5, WH(0.7), "s", 0.5); r.addSpacer(); txt(r, val, 14, WH(1), "h", 0.5); });
}
function pinned(w, d, fam) {
  if (fam.startsWith("accessory")) return pinLock(w, d, fam);
  const s = (d.subway || [])[0], b = (d.bus || [])[0];
  if (s) pinStation(w, s, d, fam); else if (b) pinStop(w, b, d, fam); else { txt(w, "고정한 곳", 13, C.ink, "b"); txt(w, d.err || "정보를 받지 못했어요", 11, C.sub); }
}

function setupHash(o) {
  if (!o || !o.srv || !o.tok) return "";
  try { return "#setup=" + Data.fromString(JSON.stringify({ url: o.srv, token: o.tok })).toBase64String().replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); } catch (e) { return ""; }
}
module.exports = async function (opts) {
  opts = opts || {};
  try { if ((args.queryParameters || {}).refresh) opts.fresh = true; } catch (e) {}
  const param = (() => { try { return String(args.widgetParameter || "").trim(); } catch (e) { return ""; } })();
  if (param && !/^(small|medium|large|accessory)/.test(param)) {   // 위젯 매개변수 = 고정할 즐겨찾기 이름(역·정류장) 또는 역 이름
    const key = param.replace(/\s/g, ""), F = opts.favs || [];
    const f = F.find(x => (x.n || x.name || "").replace(/\s/g, "") === key) || F.find(x => (x.n || x.name || "").replace(/\s/g, "").replace(/역$/, "") === key.replace(/역$/, ""));
    if (f) opts.pin = f; else opts.st = param.replace(/역$/, "");
  }
  const fam = config.widgetFamily || opts.preview || "medium";
  const w = new ListWidget();
  w.url = APP_URL + "?via=widget" + setupHash(opts);
  if (fam.startsWith("accessory")) w.setPadding(1, 2, 1, 2); else { w.backgroundColor = new Color(C.bg); w.setPadding(12, 14, 12, 14); }
  const d = await getData(opts);
  if (!d) { txt(w, "내 주변 실시간", 13, C.ink, "b"); txt(w, opts.srv ? "불러오지 못했어요" : "앱 설정에서 코드를 다시 복사해 주세요", 11, C.sub); }
  else if (opts.pin) pinned(w, d, fam);
  else if (fam.startsWith("accessory")) accessory(w, d, fam);
  else if (fam === "small") small(w, d); else if (fam === "large") large(w, d); else medA(w, d);
  w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);   // 실제 새로 그리는 때는 아이폰이 정함(보통 5~15분)
  if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(w);
  else if (opts.fresh) { Script.setWidget(w); await w.presentMedium(); }
  else if (fam === "small") await w.presentSmall(); else if (fam === "large") await w.presentLarge(); else await w.presentMedium();
  Script.complete();
};
