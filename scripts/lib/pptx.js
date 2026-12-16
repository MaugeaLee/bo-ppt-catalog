// PPTX 모드 변환기. 브라우저에서 이미 그려진 슬라이드(1600×900 HTML 문서)를 읽어 PowerPoint 도형으로 옮긴다.
// 레이아웃마다 따로 그리지 않고, 화면에 놓인 상자·글자·선의 위치와 색을 재서 옮긴다. 그래서 레이아웃이나 컨셉을 더해도 이 파일은 그대로다.
// 규칙은 docs/pptx-mode-rules.md: 글자는 글자로, 그림은 배경과 아이콘에만, 도형으로 못 살리는 효과는 단색·선으로 바꾼다.
// 브라우저 전용이다(DOM을 읽는다). pptxgenjs 번들(전역 PptxGenJS)이 먼저 실려 있어야 한다.

const IN = 1 / 120; // 1px = 1/120인치 (1600px = 13.333인치)
const PT = 0.6; // 1px = 0.6pt
const W = 1600, H = 900;
const r3 = (n) => Math.round(n * 1000) / 1000;
const inch = (px) => r3(px * IN);

// ───────────── 색
const hex2 = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0").toUpperCase();
const HEX = (c) => hex2(c.r) + hex2(c.g) + hex2(c.b);
function rgba(s) {
  if (!s) return null;
  let m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4] };
  m = s.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/);
  if (m) return { r: m[1] * 255, g: m[2] * 255, b: m[3] * 255, a: m[4] == null ? 1 : +m[4] };
  return null;
}
const mix = (a, b, t) => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: a.a + (b.a - a.a) * t });
// 위 색을 아래 색에 얹은 결과
function over(top, under) {
  if (!under || under.a === 0) return top;
  const a = top.a + under.a * (1 - top.a);
  if (!a) return top;
  const ch = (k) => (top[k] * top.a + under[k] * under.a * (1 - top.a)) / a;
  return { r: ch("r"), g: ch("g"), b: ch("b"), a };
}
// 쉼표로 나누되 괄호 안의 쉼표는 건드리지 않는다
function splitTop(s) {
  const out = []; let d = 0, cur = "";
  for (const ch of s) { if (ch === "(") d++; if (ch === ")") d--; if (ch === "," && d === 0) { out.push(cur.trim()); cur = ""; } else cur += ch; }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
// 그라데이션 한 겹의 색 단계를 읽는다. 돌려주는 값: [{ c: 색, p: 0~1 위치 }]
function stopsOf(layer) {
  const stops = [];
  for (const part of splitTop(layer.slice(layer.indexOf("(") + 1, -1))) {
    let c = rgba(part);
    if (!c && /^transparent/.test(part)) c = { r: 255, g: 255, b: 255, a: 0 };
    if (!c) continue;
    const ps = (part.replace(/rgba?\([^)]*\)|color\([^)]*\)/, "").match(/-?[\d.]+%/g) || []).map(parseFloat);
    if (ps.length > 1) ps.forEach((v) => stops.push({ c, p: v })); // "색 0% 80%"처럼 위치가 둘이면 단계도 둘이다
    else stops.push({ c, p: ps.length ? ps[0] : null });
  }
  if (!stops.length) return null;
  stops.forEach((s, i) => { s.p = s.p == null ? null : s.p / 100; if (i === 0 && s.p == null) s.p = 0; if (i === stops.length - 1 && s.p == null) s.p = 1; });
  for (let i = 1; i < stops.length - 1; i++) if (stops[i].p == null) { let j = i; while (stops[j].p == null) j++; const a = stops[i - 1].p, n = j - i + 1; for (let k = i; k < j; k++) stops[k].p = a + ((stops[j].p - a) * (k - i + 1)) / n; }
  return stops;
}
const colorAt = (stops, t) => {
  if (t <= stops[0].p) return stops[0].c;
  for (let i = 1; i < stops.length; i++) if (t <= stops[i].p) { const a = stops[i - 1], b = stops[i]; return b.p === a.p ? b.c : mix(a.c, b.c, (t - a.p) / (b.p - a.p)); }
  return stops[stops.length - 1].c;
};
// 그라데이션 한 겹에서 t(0~1) 위치의 색. 그라데이션 채우기를 쓰지 못하는 도형은 이 대표색 하나로 칠한다.
function sampleGradient(layer, t) {
  if (!/^(linear|radial|conic)-gradient\(/.test(layer)) return null; // 되풀이 무늬(repeating-…)는 배경 그림에서만 살린다
  const stops = stopsOf(layer);
  return stops ? colorAt(stops, t) : null;
}

// ───────────── 그라데이션 채우기
// pptxgenjs는 단색만 칠할 수 있다. 그래서 그라데이션을 쓰는 에셋을 아래에 컴포넌트로 등록해 두고, 그 요소로 만든 도형에만 ID(예: hero-1)를 붙인다.
// 파일을 내보낼 때(exportPptx) ID가 붙은 도형의 단색 채우기 한 곳만 그라데이션 채우기로 바꿔 쓴다. 등록되지 않은 요소는 건드리지 않는다.
// 그라데이션을 쓰는 클래스를 lib/slide.js의 BASE에 더하면 여기에도 한 줄 더한다.
const PARTS = [
  ["hero", ".hero"], // 강조 카드
  ["footbar", ".footbar"], // 바닥 띠
  ["node", ".n.g"], // 강조 노드
  ["chip", ".chip.on,.chip.dk"], // 강조 꼬리표
  ["icon", ".ic.dk"], // 어두운 아이콘 바탕
  ["round", ".round"], // 둥근 번호
  ["band", ".chev>div"], // 화살표 띠(여러 상자에 걸쳐 이어진다)
  ["text", ".hl,.big,.chl"], // 그라데이션 글자(강조 낱말, 큰 숫자, 제목 강조)
  ["thead", "tr"], // 표의 행 바탕(주로 표 머리). 표 칸은 그라데이션을 못 받으므로 행 바탕을 표 밑에 도형으로 깐다(table 참고)
  ["mark", '[style*="var(--grad)"],[style*="var(--hero)"]'], // 레이아웃이 직접 칠한 작은 표시
];
// 직선 그라데이션의 방향(도). CSS는 0도가 위쪽, 시계 방향이다.
function cssAngle(layer, rect) {
  const head = splitTop(layer.slice(layer.indexOf("(") + 1, -1))[0];
  let css = 180;
  const deg = head.match(/^(-?[\d.]+)(deg|turn|rad|grad)\b/);
  if (deg) css = +deg[1] * { deg: 1, turn: 360, rad: 180 / Math.PI, grad: 0.9 }[deg[2]];
  else if (/^to /.test(head)) {
    const x = /left/.test(head) ? -1 : /right/.test(head) ? 1 : 0, y = /top/.test(head) ? -1 : /bottom/.test(head) ? 1 : 0;
    css = (Math.atan2(x && y ? x * rect.height : x, x && y ? -y * rect.width : -y) * 180) / Math.PI; // 모서리로 향하면 상자 비율에 따라 각도가 달라진다
  }
  return ((css % 360) + 360) % 360;
}
let GRADS = new Map(); // ID → { ang, stops }
const partOf = (el) => { for (const [name, sel] of PARTS) if (el.matches(sel)) return name; return null; };
// 등록된 컴포넌트이고 배경이 직선 그라데이션 한 겹이면 ID를 만들어 돌려준다. 아니면 null(단색으로 남는다).
function gradOf(el, cs, rect, op) {
  const part = partOf(el), img = cs.backgroundImage;
  if (!part || !img || img === "none") return null;
  const layers = splitTop(img);
  if (layers.length !== 1 || !layers[0].startsWith("linear-gradient(")) return null;
  let stops = stopsOf(layers[0]);
  if (!stops || stops.length < 2 || stops.length > 12) return null;
  const css = cssAngle(layers[0], rect);
  // 여러 상자에 걸쳐 이어지는 그라데이션: 이 상자에 걸친 구간만 잘라 쓴다. 가로 방향일 때만 한다.
  const size = parseFloat(cs.backgroundSize), pos = parseFloat(cs.backgroundPositionX);
  if (/px/.test(cs.backgroundSize.split(" ")[0]) && size > rect.width + 1) {
    if (!/px/.test(cs.backgroundPositionX) || Math.abs(css - 90) > 0.01) return null;
    const t0 = Math.max(0, -pos / size), t1 = Math.min(1, (-pos + rect.width) / size);
    if (!(t1 > t0)) return null;
    stops = [{ c: colorAt(stops, t0), p: 0 }, ...stops.filter((s) => s.p > t0 && s.p < t1).map((s) => ({ c: s.c, p: (s.p - t0) / (t1 - t0) })), { c: colorAt(stops, t1), p: 1 }];
  }
  let under = rgba(cs.backgroundColor);
  if (under && under.a === 0) under = null;
  const out = []; let last = 0;
  for (const st of stops) {
    const c = over(st.c, under), pos1 = Math.max(last, Math.min(100000, Math.round(st.p * 100000)));
    if (![c.r, c.g, c.b, c.a, pos1].every(Number.isFinite)) return null;
    out.push({ pos: pos1, color: HEX(c), alpha: Math.max(0, Math.min(100000, Math.round(c.a * op * 100000))) }); last = pos1;
  }
  const id = `${part}-${GRADS.size + 1}`;
  GRADS.set(id, { ang: Math.round((((css - 90) % 360) + 360) % 360 * 60000), stops: out }); // PowerPoint는 0도가 오른쪽, 시계 방향이다
  return id;
}
const gradXml = (g) => `<a:gradFill rotWithShape="1"><a:gsLst>${g.stops.map((s) => `<a:gs pos="${s.pos}"><a:srgbClr val="${s.color}">${s.alpha < 100000 ? `<a:alpha val="${s.alpha}"/>` : ""}</a:srgbClr></a:gs>`).join("")}</a:gsLst><a:lin ang="${g.ang}" scaled="0"/></a:gradFill>`;
// 슬라이드 XML 하나에서 ID가 붙은 도형의 단색 채우기를 그라데이션으로 바꾼다. 자리를 정확히 하나 찾았을 때만 바꾸고, 결과가 XML로 읽히지 않으면 원래대로 둔다.
const xmlText = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
// 글상자 하나(<p:sp> 전체)에서 표시한 글자 조각의 단색 채우기를 바꾼다. 조각의 순서와 글자가 모두 맞을 때만 바꾼다.
function applyTextGrads(sp, g) {
  const runs = [...sp.matchAll(/<a:r>[\s\S]*?<\/a:r>/g)];
  let out = sp, shift = 0, done = 0;
  for (const m of g.runs) {
    const r = runs[m.i];
    if (!r) continue;
    const t = (r[0].match(/<a:t>([\s\S]*?)<\/a:t>/) || [])[1];
    if (t == null || (t !== m.text && t !== xmlText(m.text))) continue; // 다른 조각이면 건드리지 않는다
    const pr = r[0].match(/<a:rPr[^>]*>[\s\S]*?<\/a:rPr>/);
    if (!pr) continue;
    const f = pr[0].match(/<a:solidFill>[\s\S]*?<\/a:solidFill>/g);
    if (!f || f.length !== 1) continue;
    const nr = r[0].replace(pr[0], () => pr[0].replace(f[0], () => gradXml(m.g)));
    const at = r.index + shift;
    out = out.slice(0, at) + nr + out.slice(at + r[0].length); shift += nr.length - r[0].length; done++;
  }
  return { sp: out, done };
}
function applyGrads(xml, grads) {
  let out = xml, done = 0;
  for (const [id, g] of grads) {
    const at = out.split(`name="${id}"`);
    if (at.length !== 2) continue; // 이 쪽에 없거나 둘 이상이면 건드리지 않는다
    const a = at[0].lastIndexOf("<p:sp>"), b = out.indexOf("</p:sp>", at[0].length);
    if (a < 0 || b < 0 || at[0].indexOf("</p:sp>", a) >= 0) continue;
    if (g.photo) { // 사진 자리 → 그림 개체 틀
      const sp = out.slice(a, b + "</p:sp>".length), cid = (sp.match(/<p:cNvPr id="(\d+)"/) || [])[1], xfrm = (sp.match(/<a:xfrm>[\s\S]*?<\/a:xfrm>/) || [])[0];
      if (!cid || !xfrm) continue;
      const ph = `<p:sp><p:nvSpPr><p:cNvPr id="${cid}" name="${id}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="pic" idx="${1000 + Number(id.split("-")[1])}"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="ko-KR" dirty="0"/></a:p></p:txBody></p:sp>`;
      const next = out.slice(0, a) + ph + out.slice(b + "</p:sp>".length);
      if (new DOMParser().parseFromString(next, "application/xml").getElementsByTagName("parsererror").length) continue;
      out = next; done++; continue;
    }
    if (g.runs) { // 글상자
      const r = applyTextGrads(out.slice(a, b), g);
      if (!r.done) continue;
      const next = out.slice(0, a) + r.sp + out.slice(b);
      if (new DOMParser().parseFromString(next, "application/xml").getElementsByTagName("parsererror").length) continue;
      out = next; done += r.done; continue;
    }
    const sp = out.slice(a, b), p0 = sp.indexOf("<p:spPr>"), p1 = sp.indexOf("</p:spPr>");
    if (p0 < 0 || p1 < p0) continue;
    const pr = sp.slice(p0, p1), cut = [pr.search(/<a:ln[ >\/]/), pr.indexOf("<a:effectLst")].filter((i) => i >= 0), head = pr.slice(0, cut.length ? Math.min(...cut) : pr.length);
    const m = head.match(/<a:solidFill>[\s\S]*?<\/a:solidFill>/g);
    if (!m || m.length !== 1) continue; // 채우기가 하나일 때만
    const next = out.slice(0, a + p0) + head.replace(m[0], () => gradXml(g)) + out.slice(a + p0 + head.length);
    if (new DOMParser().parseFromString(next, "application/xml").getElementsByTagName("parsererror").length) continue;
    out = next; done++;
  }
  return { xml: out, done };
}
// PptxGenJS 객체를 파일(Blob)로 내보낸다. 그라데이션을 넣다가 무슨 일이 생기면 단색인 원래 파일을 그대로 준다.
async function exportPptx(pptx) {
  const plain = await pptx.write({ outputType: "blob" });
  const grads = pptx.__grads;
  if (!grads || !grads.size || typeof JSZip === "undefined") return plain;
  try {
    const zip = await JSZip.loadAsync(plain); let done = 0;
    for (const name of Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))) {
      const xml = await zip.file(name).async("string"), r = applyGrads(xml, grads);
      if (r.done) { zip.file(name, r.xml); done += r.done; }
    }
    if (!done) return plain;
    const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
    blob.gradients = done;
    return blob;
  } catch (e) { console.warn("그라데이션을 넣지 못해 단색으로 내보냅니다:", e); return plain; }
}

// 요소의 배경을 색 하나로 줄인다. 배경이 없으면 null.
function fillOf(cs, rect) {
  let c = rgba(cs.backgroundColor);
  if (c && c.a === 0) c = null;
  const img = cs.backgroundImage;
  if (img && img !== "none") {
    let t = 0.5;
    const size = parseFloat(cs.backgroundSize), pos = parseFloat(cs.backgroundPositionX);
    if (/px/.test(cs.backgroundSize.split(" ")[0]) && size > rect.width + 1 && /px/.test(cs.backgroundPositionX)) t = Math.max(0, Math.min(1, (-pos + rect.width / 2) / size)); // 여러 상자에 걸쳐 이어지는 그라데이션
    for (const layer of splitTop(img).reverse()) { const g = sampleGradient(layer, t); if (g && g.a > 0) c = over(g, c); }
  }
  return c;
}

// ───────────── 재는 도우미
const num = (v) => parseFloat(v) || 0;
function contentBox(el, cs) {
  const r = el.getBoundingClientRect();
  const l = r.left + num(cs.borderLeftWidth) + num(cs.paddingLeft), t = r.top + num(cs.borderTopWidth) + num(cs.paddingTop);
  const right = r.right - num(cs.borderRightWidth) - num(cs.paddingRight), bottom = r.bottom - num(cs.borderBottomWidth) - num(cs.paddingBottom);
  return { left: l, top: t, right, bottom, width: right - l, height: bottom - t };
}
const visible = (cs) => cs.display !== "none" && cs.visibility !== "hidden";
const alphaPct = (a) => { const t = Math.round((1 - a) * 100); return t > 0 ? Math.min(100, t) : 0; };

function shadowOf(cs, op) {
  const s = cs.boxShadow;
  if (!s || s === "none") return null;
  for (const layer of splitTop(s)) {
    if (/inset/.test(layer)) continue;
    const c = rgba(layer), n = layer.replace(/rgba?\([^)]*\)|color\([^)]*\)/, "").match(/-?[\d.]+px/g);
    if (!c || !n || n.length < 2) continue;
    const ox = parseFloat(n[0]), oy = parseFloat(n[1]), blur = parseFloat(n[2] || "0"), dist = Math.hypot(ox, oy);
    if (dist < 1) continue; // 사방으로 퍼지는 빛 번짐은 옮기지 않는다
    // CSS의 번짐 값은 PowerPoint보다 훨씬 옅게 보이므로 절반만 준다
    return { type: "outer", color: HEX(c), opacity: Math.max(0.03, Math.min(1, c.a * op)), blur: Math.min(40, Math.round(blur * PT * 0.5)), offset: Math.max(1, Math.round(dist * PT * 0.6 * 10) / 10), angle: Math.round(((Math.atan2(oy, ox) * 180) / Math.PI + 360) % 360) };
  }
  return null;
}

// ───────────── 상자
function box(el, cs, op, ops) {
  if (cs.webkitBackgroundClip === "text" || cs.backgroundClip === "text") return; // 글자에 입힌 그라데이션은 상자가 아니다
  const rect = el.getBoundingClientRect();
  if (rect.width < 0.5 || rect.height < 0.5) return;
  const fill = fillOf(cs, rect);
  const sides = ["Top", "Right", "Bottom", "Left"].map((k) => ({ w: cs[`border${k}Style`] === "none" ? 0 : num(cs[`border${k}Width`]), c: rgba(cs[`border${k}Color`]), st: cs[`border${k}Style`] }));
  const drawn = sides.filter((s) => s.w > 0 && s.c && s.c.a > 0);
  const same = drawn.length === 4 && sides.every((s) => s.w === sides[0].w && s.st === sides[0].st && HEX(s.c) === HEX(sides[0].c));
  if (!fill && !drawn.length) return;

  const clip = cs.clipPath && cs.clipPath.startsWith("polygon(") ? cs.clipPath : null;
  const o = { x: inch(rect.left), y: inch(rect.top), w: inch(rect.width), h: inch(rect.height) };
  if (fill) o.fill = { color: HEX(fill), transparency: alphaPct(fill.a * op) };
  const gid = fill ? gradOf(el, cs, rect, op) : null; // 그라데이션 컴포넌트면 ID를 도형 이름으로 단다. 단색 채우기는 그대로 두어, 바꿔 쓰기에 실패해도 지금 모양이 남는다
  if (gid) o.objectName = gid;
  if (same) {
    const b = sides[0], half = b.w / 2; // CSS 테두리는 상자 안쪽에, PowerPoint 선은 가장자리 한가운데에 그려진다
    Object.assign(o, { x: inch(rect.left + half), y: inch(rect.top + half), w: inch(rect.width - b.w), h: inch(rect.height - b.w) });
    o.line = { color: HEX(b.c), width: Math.max(0.25, r3(b.w * PT)), transparency: alphaPct(b.c.a * op), ...(b.st === "dashed" ? { dashType: "dash" } : b.st === "dotted" ? { dashType: "sysDot" } : {}) };
  }
  const sh = fill && !clip ? shadowOf(cs, op) : null;
  if (sh) o.shadow = sh;

  if (clip) { // 화살표 띠처럼 잘라 낸 모양은 꼭짓점을 그대로 옮긴 자유 도형으로 만든다
    const pts = splitTop(clip.slice(8, -1)).map((p) => p.trim().split(/\s+/).map((v, i) => (v.endsWith("%") ? (parseFloat(v) / 100) * (i ? rect.height : rect.width) : parseFloat(v))));
    ops.push({ t: "shape", shape: "custGeom", o: { ...o, points: [...pts.map(([x, y], i) => ({ x: inch(x), y: inch(y), ...(i ? {} : { moveTo: true }) })), { close: true }] } });
  } else {
    const rad = Math.min(num(cs.borderTopLeftRadius.split(" ")[0]) * (cs.borderTopLeftRadius.includes("%") ? Math.min(rect.width, rect.height) / 100 : 1), Math.min(rect.width, rect.height) / 2);
    const round = rad >= Math.min(rect.width, rect.height) / 2 - 0.5;
    if (round && Math.abs(rect.width - rect.height) < 1.5) ops.push({ t: "shape", shape: "ellipse", o });
    else if (rad > 0.5) ops.push({ t: "shape", shape: "roundRect", o: { ...o, rectRadius: r3(Math.max(0.01, (rad - (same ? sides[0].w / 2 : 0)) * IN)) } });
    else ops.push({ t: "shape", shape: "rect", o });
  }
  if (!same) { // 한쪽에만 있는 테두리(강조 줄, 밑줄)는 가는 사각형으로 그린다
    const [t, r, b, l] = sides, bar = (s, x, y, w, h) => { if (s.w > 0 && s.c && s.c.a > 0) ops.push({ t: "shape", shape: "rect", o: { x: inch(x), y: inch(y), w: inch(w), h: inch(h), fill: { color: HEX(s.c), transparency: alphaPct(s.c.a * op) } } }); };
    bar(t, rect.left, rect.top, rect.width, t.w); bar(b, rect.left, rect.bottom - b.w, rect.width, b.w);
    bar(l, rect.left, rect.top, l.w, rect.height); bar(r, rect.right - r.w, rect.top, r.w, rect.height);
  }
}
// 글머리 점처럼 ::before, ::after로 그린 작은 도형
function pseudo(el, which, op, ops) {
  const cs = getComputedStyle(el, which);
  if (!cs.content || cs.content === "none" || cs.content === "normal" || cs.position !== "absolute" || !visible(cs)) return;
  const w = num(cs.width), h = num(cs.height), c = fillOf(cs, { width: w, height: h });
  if (!c || w < 0.5 || h < 0.5) return;
  const r = el.getBoundingClientRect(), ecs = getComputedStyle(el);
  const x = r.left + num(ecs.borderLeftWidth) + num(cs.left), y = r.top + num(ecs.borderTopWidth) + num(cs.top);
  const rad = num(cs.borderTopLeftRadius) * (cs.borderTopLeftRadius.includes("%") ? Math.min(w, h) / 100 : 1);
  ops.push({ t: "shape", shape: rad >= Math.min(w, h) / 2 - 0.5 && Math.abs(w - h) < 1.5 ? "ellipse" : "rect", o: { x: inch(x), y: inch(y), w: inch(w), h: inch(h), fill: { color: HEX(c), transparency: alphaPct(c.a * op * num(cs.opacity || 1)) } } });
}

// ───────────── 글자
// 글꼴 목록에서 이 PC에 실제로 있는 첫 글꼴을 고른다(브라우저가 그릴 때 쓴 글꼴). 없는 글꼴 이름을 적으면 PowerPoint가 엉뚱한 글꼴로 바꾼다.
const fontSeen = new Map();
function hasFont(name) {
  if (/^(serif|sans-serif|monospace|system-ui|cursive|fantasy)$/i.test(name)) return false;
  if (!fontSeen.has(name)) {
    const ctx = document.createElement("canvas").getContext("2d"), probe = "가나다라 mmmmmmmmlli 0123";
    const w = (f) => { ctx.font = "72px " + f; return ctx.measureText(probe).width; };
    fontSeen.set(name, ["monospace", "serif"].some((g) => w(`"${name}", ${g}`) !== w(g)));
  }
  return fontSeen.get(name);
}
const fontOf = (list) => list.split(",").map((f) => f.replace(/["']/g, "").trim()).find(hasFont) || "Pretendard";
function runStyle(el, op) {
  const cs = getComputedStyle(el);
  let c = rgba(cs.color);
  if (!c || c.a === 0 || cs.webkitBackgroundClip === "text") { // 그라데이션 글자는 그 그라데이션의 가운데 색 하나로 쓴다
    let e = el, g = null;
    while (e && !g) { const s = getComputedStyle(e); if (s.backgroundImage !== "none") g = sampleGradient(splitTop(s.backgroundImage)[0], 0.5); e = e.parentElement; }
    c = g || rgba(getComputedStyle(el.ownerDocument.body).color) || { r: 0, g: 0, b: 0, a: 1 };
    c = { ...c, a: 1 };
  }
  const ls = parseFloat(cs.letterSpacing);
  const st = { color: HEX(c), fontSize: Math.round(num(cs.fontSize) * PT * 10) / 10, fontFace: fontOf(cs.fontFamily), bold: (parseInt(cs.fontWeight, 10) || 400) >= 600 };
  if (alphaPct(c.a * op)) st.transparency = alphaPct(c.a * op);
  if (ls && Math.abs(ls * PT) >= 0.05) st.charSpacing = Math.round(ls * PT * 100) / 100;
  if (cs.fontStyle === "italic") st.italic = true;
  return { st, upper: cs.textTransform === "uppercase" };
}
// XML에 넣을 수 없는 글자(보이지 않는 제어 문자, 짝 없는 대리 문자)를 뺀다. 하나라도 들어가면 PowerPoint가 파일을 열지 못한다.
const clean = (s) => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
// 글자에 입힌 그라데이션(background-clip:text)을 찾는다. 직선 그라데이션 한 겹이고 그 글이 한 줄에 놓였을 때만 다룬다. 아니면 null(가운데 색 하나로 남는다).
function textGradOf(node) {
  let e = node;
  while (e && e.nodeType === 1) { const cs = getComputedStyle(e); if (cs.webkitBackgroundClip === "text" || cs.backgroundClip === "text") break; e = e.parentElement; }
  if (!e || e.nodeType !== 1 || !partOf(e)) return null;
  const cs = getComputedStyle(e), layers = splitTop(cs.backgroundImage || "none");
  if (layers.length !== 1 || !layers[0].startsWith("linear-gradient(")) return null;
  const rects = e.getClientRects();
  if (rects.length !== 1) return null;
  const r = rects[0], ang = cssAngle(layers[0], r);
  const stops = stopsOf(layers[0]);
  if (!stops || stops.length < 2 || stops.length > 12) return null;
  return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, ang, stops };
}
function runsOf(node, op, out) {
  for (const ch of node.childNodes) {
    if (ch.nodeType === 3) {
      const s = clean(ch.nodeValue.replace(/\s+/g, " "));
      if (!s) continue;
      const { st, upper } = runStyle(node, op), g = textGradOf(node);
      out.push({ text: upper ? s.toUpperCase() : s, options: st, ...(g ? { grad: { ...g, op } } : {}) });
    } else if (ch.nodeType === 1) {
      if (ch.tagName === "BR") { out.push({ br: true }); continue; }
      const cs = getComputedStyle(ch);
      if (visible(cs)) runsOf(ch, op * num(cs.opacity), out);
    }
  }
  return out;
}
// 줄 앞뒤와 겹친 공백을 브라우저가 보여 주는 대로 정리하고, 줄바꿈을 pptxgenjs 방식(앞 조각의 breakLine)으로 바꾼다
function tidyRuns(runs) {
  const out = []; let lineStart = true;
  for (const r of runs) {
    if (r.br) { if (out.length) { const p = out[out.length - 1]; p.text = p.text.replace(/ $/, ""); p.options = { ...p.options, breakLine: true }; } lineStart = true; continue; }
    let t = r.text;
    if (lineStart) t = t.replace(/^ /, "");
    else if (out.length && out[out.length - 1].text.endsWith(" ")) t = t.replace(/^ /, "");
    if (!t) continue;
    out.push({ text: t, options: { ...r.options }, ...(r.grad ? { grad: r.grad } : {}) }); lineStart = false;
  }
  while (out.length && !out[out.length - 1].text.trim()) out.pop();
  if (out.length) out[out.length - 1].text = out[out.length - 1].text.replace(/ $/, "");
  return out.filter((r) => r.text);
}
function linesOf(rects) {
  const rs = [...rects].filter((r) => r.width > 0.5 && r.height > 0.5).sort((a, b) => a.top - b.top);
  let n = 0, bottom = -1e9;
  for (const r of rs) { if (r.top + r.height / 2 > bottom) n++; bottom = Math.max(bottom, r.bottom); }
  const u = rs.reduce((a, r) => ({ left: Math.min(a.left, r.left), top: Math.min(a.top, r.top), right: Math.max(a.right, r.right), bottom: Math.max(a.bottom, r.bottom) }), { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 });
  return { n, u: rs.length ? { ...u, width: u.right - u.left, height: u.bottom - u.top } : null };
}
// 고쳐 쓸 때 글자가 자라는 방향을 정한다. flex로 가운데 놓인 글자는 text-align이 왼쪽이어도 가운데 정렬로 옮긴다.
function alignOf(block, cs, u) {
  if (cs.textAlign === "center") return "center";
  if (cs.textAlign === "right" || cs.textAlign === "end") return "right";
  const b = contentBox(block, cs), gl = u.left - b.left, gr = b.right - u.right;
  if (gl > 3 && Math.abs(gl - gr) <= 2) return "center";
  if (gl <= 2 && gr <= 2) {
    if (num(cs.paddingLeft) > 2 && num(cs.paddingRight) > 2 && (fillOf(cs, block.getBoundingClientRect()) || num(cs.borderLeftWidth))) return "center"; // 꼬리표
    const p = block.parentElement, pcs = p && getComputedStyle(p);
    if (pcs && pcs.display.includes("flex")) {
      const pb = contentBox(p, pcs), r = block.getBoundingClientRect(), l2 = r.left - pb.left, r2 = pb.right - r.right;
      if (l2 > 3 && Math.abs(l2 - r2) <= 2) return "center";
      if (r2 <= 2 && l2 > 3) return "right";
    }
  } else if (gr <= 2 && gl > 3) return "right";
  return "left";
}
// block: 글자가 놓인 상자, range: 그 글자 범위, runs: 글자 조각
function textBox(block, range, rawRuns, ops) {
  const runs = tidyRuns(rawRuns);
  if (!runs.length) return;
  const { n, u } = linesOf(range.getClientRects());
  if (!u) return;
  const cs = getComputedStyle(block), breaks = runs.filter((r) => r.options.breakLine).length;
  const wrapped = n > breaks + 1; // 브라우저가 폭 때문에 스스로 줄을 바꾼 글
  const b = contentBox(block, cs), x = wrapped ? b.left : u.left, w = wrapped ? b.width : u.width;
  const o = { x: inch(x), y: inch(u.top), w: inch(Math.max(w, 2)), h: inch(u.height), margin: 0, wrap: wrapped, valign: "middle", align: alignOf(block, cs, u), fit: "none" };
  const lh = parseFloat(cs.lineHeight);
  if (n > 1 && lh) o.lineSpacing = Math.round(lh * PT * 10) / 10;
  // 그라데이션 글자가 든 글상자에 ID를 단다. PowerPoint는 글자 그라데이션을 글상자 전체에 펼친다.
  // 글상자 일부에만 칠한 글(제목 속 강조 낱말)은 가로 방향 그라데이션일 때만, 조각이 놓인 구간에 맞게 색 단계 위치를 옮겨 넣는다.
  // 글상자를 거의 다 차지하는 글(큰 숫자)은 비스듬한 방향도 그대로 넣는다.
  const marks = [];
  runs.forEach((r, i) => {
    const g = r.grad; delete r.grad;
    if (!g) return;
    const a = (g.left - x) / Math.max(w, 1), z = (g.right - x) / Math.max(w, 1);
    if (!(z > a) || a < -0.05 || z > 1.05) return;
    const whole = a < 0.03 && z > 0.97 && g.top <= u.top + 3 && g.bottom >= u.bottom - 3;
    if (whole) {
      const st = [], last = { p: 0 };
      for (const k of g.stops) { const pos = Math.max(last.p, Math.round(k.p * 100000)); st.push({ pos, color: HEX(k.c), alpha: Math.max(0, Math.min(100000, Math.round(k.c.a * g.op * 100000))) }); last.p = pos; }
      marks.push({ i, text: r.text, g: { ang: Math.round(((((g.ang - 90) % 360) + 360) % 360) * 60000), stops: st } });
      return;
    }
    if (Math.abs(g.ang - 90) > 0.5 && Math.abs(g.ang - 270) > 0.5) return;
    if (g.ang > 180) g.stops = g.stops.map((k) => ({ c: k.c, p: 1 - k.p })).reverse();
    const at = (t) => colorAt(g.stops, Math.max(0, Math.min(1, (t - a) / (z - a))));
    const pts = [0, ...g.stops.map((st) => a + st.p * (z - a)).filter((t) => t > 0 && t < 1), 1];
    const out = []; let last = 0;
    for (const t of pts) { const c = at(t), pos = Math.max(last, Math.round(t * 100000)); if (![c.r, c.g, c.b, pos].every(Number.isFinite)) return; out.push({ pos, color: HEX(c), alpha: Math.max(0, Math.min(100000, Math.round(c.a * g.op * 100000))) }); last = pos; }
    marks.push({ i, text: r.text, g: { ang: 0, stops: out } });
  });
  if (marks.length) { o.objectName = `text-${GRADS.size + 1}`; GRADS.set(o.objectName, { runs: marks }); }
  ops.push({ t: "text", runs, o });
}

// ───────────── 선(화살표)
function wires(svg, op, ops) {
  for (const p of svg.querySelectorAll("path[class]")) {
    if (p.closest("defs")) continue;
    const cs = getComputedStyle(p), c = rgba(cs.stroke);
    if (!c || !visible(cs)) continue;
    const tk = p.getAttribute("d").match(/[MLQ]|-?[\d.]+(?:e-?\d+)?/g), pts = [];
    for (let i = 0; i < tk.length;) {
      const cmd = tk[i++];
      if (cmd === "Q") { pts.push({ q: [+tk[i], +tk[i + 1]], x: +tk[i + 2], y: +tk[i + 3] }); i += 4; } else { pts.push({ x: +tk[i], y: +tk[i + 1], move: cmd === "M" }); i += 2; }
    }
    const dash = cs.strokeDasharray && cs.strokeDasharray !== "none" ? (parseFloat(cs.strokeDasharray) <= 4 ? "sysDot" : "dash") : null;
    const line = { color: HEX(c), width: r3(num(cs.strokeWidth) * PT), transparency: alphaPct(c.a * op * num(cs.opacity || 1)), ...(dash ? { dashType: dash } : {}), ...(p.getAttribute("marker-end") ? { endArrowType: "triangle" } : {}) };
    const xs = pts.flatMap((q) => (q.q ? [q.q[0], q.x] : [q.x])), ys = pts.flatMap((q) => (q.q ? [q.q[1], q.y] : [q.y]));
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    if (pts.length === 2 && !pts[1].q) { // 곧은 선
      const [a, b] = pts;
      ops.push({ t: "shape", shape: "line", o: { x: inch(x0), y: inch(y0), w: inch(w), h: inch(h), line, flipH: b.x < a.x, flipV: b.y < a.y } });
    } else { // 꺾인 선은 열린 자유 도형 하나로 만든다
      const pw = Math.max(w, 1), ph = Math.max(h, 1);
      ops.push({ t: "shape", shape: "custGeom", o: { x: inch(x0), y: inch(y0), w: inch(pw), h: inch(ph), line, points: pts.map((q) => (q.q ? { x: inch(q.x - x0), y: inch(q.y - y0), curve: { type: "quadratic", x1: inch(q.q[0] - x0), y1: inch(q.q[1] - y0) } } : { x: inch(q.x - x0), y: inch(q.y - y0), ...(q.move ? { moveTo: true } : {}) })) } });
    }
  }
}

// ───────────── 아이콘 (그림으로 넣는다)
const iconCache = new Map();
function rasterSvg(markup, w, h, scale, jpegOn) {
  const key = markup + "|" + w + "x" + h;
  if (!iconCache.has(key)) iconCache.set(key, new Promise((res) => {
    const img = new Image();
    img.onload = () => { try { const cv = document.createElement("canvas"); cv.width = Math.round(w * scale); cv.height = Math.round(h * scale); const g = cv.getContext("2d"); if (jpegOn) { g.fillStyle = jpegOn; g.fillRect(0, 0, cv.width, cv.height); } g.drawImage(img, 0, 0, cv.width, cv.height); res(jpegOn ? cv.toDataURL("image/jpeg", 0.92) : cv.toDataURL("image/png")); } catch (e) { res(null); } };
    img.onerror = () => res(null);
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
  }));
  return iconCache.get(key);
}
function icon(svg, op, ops) {
  const r = svg.getBoundingClientRect(), cs = getComputedStyle(svg), c = rgba(cs.color) || { r: 0, g: 0, b: 0, a: 1 };
  if (r.width < 1 || r.height < 1) return;
  const clone = svg.cloneNode(true);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", r.width); clone.setAttribute("height", r.height);
  const col = `rgb(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)})`;
  for (const k of ["stroke", "fill"]) if (clone.getAttribute(k) === "currentColor") clone.setAttribute(k, col);
  ops.push({ t: "image", data: rasterSvg(new XMLSerializer().serializeToString(clone), r.width, r.height, 6), o: { x: inch(r.left), y: inch(r.top), w: inch(r.width), h: inch(r.height), transparency: alphaPct(c.a * op) } });
}

// ───────────── 표
function table(tb, op, ops) {
  const rect = tb.getBoundingClientRect(), trs = [...tb.rows];
  if (!trs.length) return;
  const colW = [...trs[0].cells].map((c) => inch(c.getBoundingClientRect().width));
  const rowH = trs.map((tr) => inch(tr.getBoundingClientRect().height));
  // 행 전체에 깐 바탕(표 머리의 그라데이션 등)은 PowerPoint 표 칸에 넣을 수 없다. 그래서 행 바탕은 표 밑에 도형 하나로 깔고
  // (등록된 컴포넌트라 그라데이션 ID를 받는다), 그 행의 칸은 채우기 없이 둔다. 표가 도형보다 뒤에 쌓이므로 칸의 테두리와 글자가 그 위에 보인다.
  const under = [];
  const rows = trs.map((tr) => {
    const trcs = getComputedStyle(tr), trRect = tr.getBoundingClientRect(), trFill = fillOf(trcs, trRect);
    let rowFill = null;
    if (trFill) {
      const o = { x: inch(trRect.left), y: inch(trRect.top), w: inch(trRect.width), h: inch(trRect.height), fill: { color: HEX(trFill), transparency: alphaPct(trFill.a * op) } };
      const gid = gradOf(tr, trcs, trRect, op);
      if (gid) o.objectName = gid;
      under.push({ t: "shape", shape: "rect", o });
      rowFill = trFill;
    }
    return [...tr.cells].map((td) => {
      const cs = getComputedStyle(td), own = fillOf(cs, td.getBoundingClientRect()), f = own || (rowFill ? null : trFill), runs = tidyRuns(runsOf(td, op, []));
      const bd = ["Top", "Right", "Bottom", "Left"].map((k) => { const c = rgba(cs[`border${k}Color`]), w = cs[`border${k}Style`] === "none" ? 0 : num(cs[`border${k}Width`]); return w && c && c.a ? { type: "solid", pt: Math.max(0.25, r3(w * PT)), color: HEX(over(c, f || { r: 255, g: 255, b: 255, a: 1 })) } : { type: "none" }; });
      const o = { align: cs.textAlign === "center" ? "center" : cs.textAlign === "right" || cs.textAlign === "end" ? "right" : "left", valign: "middle", border: bd, margin: [num(cs.paddingTop), num(cs.paddingRight), num(cs.paddingBottom), num(cs.paddingLeft)].map((v) => Math.round(v * PT * 0.5 * 10) / 10) };
      if (f) o.fill = { color: HEX(f), transparency: alphaPct(f.a * op) };
      return { text: runs.length ? runs : "", options: o };
    });
  });
  ops.push(...under, { t: "table", rows, o: { x: inch(rect.left), y: inch(rect.top), w: inch(rect.width), colW, rowH } });
}

// ───────────── 문서 훑기
const INLINE = (el) => { const d = getComputedStyle(el).display; return d === "inline" || el.tagName === "BR"; };
function walk(el, op, ops) {
  const cs = getComputedStyle(el);
  if (!visible(cs)) return;
  op *= num(cs.opacity);
  if (op <= 0.01) return;
  const tag = el.tagName.toLowerCase();
  if (tag === "svg") return el.classList.contains("w") ? wires(el, op, ops) : icon(el, op, ops);
  if (tag === "table") return table(el, op, ops);
  box(el, cs, op, ops);
  pseudo(el, "::before", op, ops);
  const kids = [...el.children], hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
  if ((hasText || kids.length) && kids.every(INLINE) && el.textContent.trim()) { // 글자만 든 상자: 글상자 하나로
    const range = el.ownerDocument.createRange(); range.selectNodeContents(el);
    textBox(el, range, runsOf(el, op, []), ops);
  } else {
    for (const n of el.childNodes) {
      if (n.nodeType === 1) walk(n, op, ops);
      else if (n.nodeType === 3 && n.nodeValue.trim()) { // 상자들 사이에 섞여 있는 글자
        const range = el.ownerDocument.createRange(); range.selectNode(n);
        const { st, upper } = runStyle(el, op), s = clean(n.nodeValue.replace(/\s+/g, " "));
        textBox(el, range, [{ text: upper ? s.toUpperCase() : s, options: st }], ops);
      }
    }
  }
  pseudo(el, "::after", op, ops);
  if (el.classList.contains("pslot")) photoSlot(el, ops);
}
// 사진 자리. 점선 틀과 안내문은 위에서 그대로 옮기고, 그 위에 같은 크기의 빈 도형을 하나 더 얹는다.
// 내보낼 때(exportPptx) 이 도형을 PowerPoint의 그림 개체 틀로 바꿔 쓴다. 이용자가 틀의 아이콘을 눌러 사진을 넣으면 사진이 틀을 채우며 안내문을 가린다.
// 바꿔 쓰지 못하면 보이지 않는 빈 도형으로 남아, 점선 틀과 안내문만 보인다.
function photoSlot(el, ops) {
  const r = el.getBoundingClientRect(), id = `photo-${GRADS.size + 1}`;
  GRADS.set(id, { photo: true });
  ops.push({ t: "shape", shape: "rect", o: { x: inch(r.left), y: inch(r.top), w: inch(r.width), h: inch(r.height), fill: { color: "FFFFFF", transparency: 100 }, objectName: id } });
}

// ───────────── 배경 (그림 한 장으로 깐다)
const attr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
function background(doc) {
  const body = doc.body, bcs = getComputedStyle(body), layers = [];
  const plain = (cs) => cs.backgroundImage === "none";
  let solid = rgba(bcs.backgroundColor), onlyColor = plain(bcs);
  const covers = [];
  for (const el of body.children) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    const full = r.left <= 0.5 && r.top <= 0.5 && r.width >= W - 1 && r.height >= H - 1;
    if (!full || !visible(cs) || el.tagName.toLowerCase() === "svg" || el.children.length || el.textContent.trim()) continue;
    covers.push(el);
    if (plain(cs)) { const c = rgba(cs.backgroundColor); if (c && c.a > 0) solid = over(c, solid); }
    else onlyColor = false;
    layers.push(`<div style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;background:${attr(cs.background)};opacity:${cs.opacity}"></div>`);
  }
  const color = HEX(solid && solid.a > 0 ? over(solid, { r: 255, g: 255, b: 255, a: 1 }) : { r: 255, g: 255, b: 255 });
  if (onlyColor) return { covers, color, data: Promise.resolve(null) };
  const html = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${W}px;height:${H}px;overflow:hidden;background:${attr(bcs.background)}">${layers.join("")}</div></foreignObject></svg>`;
  return { covers, color, data: rasterSvg(html, W, H, 1, "#" + color) };
}

// 그려진 문서 하나를 슬라이드 한 장으로 옮긴다.
// 배경 그림은 쪽마다 넣는다. (슬라이드 마스터에 두면 같은 그림을 같이 쓸 수 있지만, pptxgenjs 4.0.1이 마스터의 배경 그림을 제대로 쓰지 못해 PowerPoint가 파일을 열지 못한다.)
async function addSlide(pptx, doc) {
  if (doc.fonts && doc.fonts.ready) await doc.fonts.ready;
  const slide = pptx.addSlide(), bg = background(doc), ops = [], data = await bg.data;
  slide.background = data ? { data: data.replace(/^data:/, "") } : { color: bg.color };
  const z = (el) => parseInt(getComputedStyle(el).zIndex, 10) || 0;
  const tops = [...doc.body.children].filter((el) => !bg.covers.includes(el)).map((el, i) => ({ el, i, z: z(el) })).sort((a, b) => a.z - b.z || a.i - b.i);
  for (const { el } of tops) walk(el, 1, ops);

  for (const op of ops) {
    if (op.t === "shape") slide.addShape(op.shape, op.o);
    else if (op.t === "text") slide.addText(op.runs, op.o);
    else if (op.t === "table") slide.addTable(op.rows, op.o);
    else if (op.t === "image") { const d = await op.data; if (d) slide.addImage({ ...op.o, data: d.replace(/^data:/, "") }); }
  }
  return ops.length;
}

// docs: 그려진 문서 목록(쪽 순서). 돌려주는 값: PptxGenJS 객체(writeFile, write로 내보낸다).
async function buildPptx(docs, { title } = {}) {
  if (typeof PptxGenJS === "undefined") throw new Error("pptxgenjs 번들을 불러오지 못했습니다(pptxgen.bundle.js가 같은 폴더에 있어야 합니다).");
  const pptx = new PptxGenJS();
  GRADS = new Map();
  pptx.layout = "LAYOUT_WIDE";
  if (title) pptx.title = clean(title);
  for (const doc of docs) await addSlide(pptx, doc);
  pptx.__grads = GRADS;
  return pptx;
}

module.exports = { buildPptx, exportPptx };
