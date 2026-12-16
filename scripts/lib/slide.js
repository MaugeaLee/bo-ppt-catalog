// 슬라이드 조립 도구: 아이콘, 공통 CSS, 조립기(class S), 글자 표기 변환.
// 슬라이드는 1600×900 HTML이고 요소는 절대 좌표로 놓는다.

// ───────────── 아이콘
const I = {
  robot: '<rect x="4" y="10" width="16" height="10" rx="2.5"/><circle cx="12" cy="4.5" r="1.8"/><path d="M12 6.3V10M9 15h.01M15 15h.01M2 14v2M22 14v2"/>',
  amr: '<rect x="3" y="8" width="18" height="8" rx="2.5"/><circle cx="7.5" cy="18.5" r="1.8"/><circle cx="16.5" cy="18.5" r="1.8"/><path d="M8 8V5h8v3"/>',
  plc: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M8 9v6M12 9v6M16 9v6"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="2.5"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  server: '<rect x="3" y="3.5" width="18" height="7" rx="2"/><rect x="3" y="13.5" width="18" height="7" rx="2"/><path d="M7 7h.01M7 17h.01"/>',
  hub: '<circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="5" r="1.8"/><circle cx="19.5" cy="5" r="1.8"/><circle cx="4.5" cy="19" r="1.8"/><circle cx="19.5" cy="19" r="1.8"/><path d="M6 6.3l3.7 3.5M18 6.3l-3.7 3.5M6 17.7l3.7-3.5M18 17.7l-3.7-3.5"/>',
  db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  archive: '<rect x="2.5" y="3.5" width="19" height="5" rx="1.5"/><path d="M4.5 8.5v10a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-10M10 12.5h4"/>',
  monitor: '<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8 20.5h8M12 16.5v4"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16v4M17 18h4"/>',
  swap: '<path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/>',
  eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',
  route: '<circle cx="5" cy="18.5" r="2.2"/><circle cx="19" cy="5.5" r="2.2"/><path d="M7.2 18.5H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7.8"/>',
  check: '<path d="M20 6.5L9.5 17 4 11.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  photo: '<path d="M3 8.5A2 2 0 0 1 5 6.5h2.2l1.4-2h6.8l1.4 2H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.6"/>',
};
const svg = (n, s, sw = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
const ic = (n, size = 46, cls = "") => `<div class="ic ${cls}" style="width:${size}px;height:${size}px">${svg(n, Math.round(size * 0.54))}</div>`;

// ───────────── 공통 CSS (색·모양은 전부 변수)
const BASE = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1600px;height:900px;overflow:hidden}
body{position:relative;font-family:var(--font);color:var(--ink);background:var(--bg);word-break:keep-all;letter-spacing:-0.012em;line-height:1.3}
.a{position:absolute}.t{z-index:4}
.deco{position:absolute;inset:0;z-index:0;pointer-events:none}
svg.w{position:absolute;left:0;top:0;z-index:3;pointer-events:none}
.wire,.wire2,.ctl,.cw,.mute,.dotl{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-width:3.5}
.wire{stroke:var(--line)}.wire2{stroke:var(--line2)}.cw{stroke:var(--cover-ink);stroke-width:2.5}
.ctl{stroke:var(--warn);stroke-dasharray:9 8;stroke-width:3}
.mute{stroke:var(--mute);stroke-width:2.5}.dotl{stroke:var(--mute);stroke-dasharray:3 6;stroke-width:2.5}
.mk-wire{fill:var(--line)}.mk-wire2{fill:var(--line2)}.mk-ctl{fill:var(--warn)}.mk-cw{fill:var(--cover-ink)}.mk-mute{fill:var(--mute)}
.eyebrow{left:56px;top:40px;font-size:19px;font-weight:700;color:var(--a1);letter-spacing:.08em;font-family:var(--font-eb)}
.title{left:56px;top:62px;font-size:49px;font-weight:var(--tw);letter-spacing:-0.03em;white-space:nowrap}
.hl{color:var(--a1)}.eyebrow:empty{display:none}
.subt{left:56px;top:130px;font-size:24px;font-weight:500;color:var(--sub)}
.card{background:var(--card);border:var(--bd);border-radius:var(--r);box-shadow:var(--sh);z-index:2}
.hero{background:var(--hero);color:var(--hero-ink);border-radius:var(--r);box-shadow:var(--hero-sh);z-index:2}
.ghost{background:var(--ghost);border:2px dashed var(--ghost-bd);border-radius:var(--r);z-index:2}
.zone{background:var(--zone);border:var(--zone-bd);border-radius:calc(var(--r) + 6px);z-index:1}
.zone.z2{background:var(--zone2)}
.warnband{background:var(--warn-bg);border:1.5px solid var(--warn);border-radius:var(--r);z-index:1}
.c{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;height:100%}
.ic{display:flex;align-items:center;justify-content:center;border-radius:var(--ir);background:var(--ic-bg);color:var(--ic-fg);border:var(--ic-bd);flex:none}
.ic.s2{background:var(--tint2);color:var(--a2);border-color:var(--a2)}
.ic.w,.hero .ic,.cnode .ic,.chev .ic{background:var(--hic-bg);color:inherit;border:none}
.n{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;border-radius:calc(var(--r)*.75);background:var(--card);border:var(--bd);box-shadow:var(--nsh);z-index:2;padding:0 8px}
.n b{font-weight:800;font-size:24px;line-height:1.2}
.n span{font-weight:500;font-size:19px;color:var(--sub);margin-top:4px;line-height:1.25}
.n.g{background:var(--grad);color:var(--g-ink);border:none;box-shadow:var(--g-sh)}
.n.g span{color:var(--g-ink);opacity:.9}
.n.tt{background:var(--tint);border:1.5px solid var(--tint-bd);box-shadow:none}
.n.m{background:var(--tint2);border:1.5px solid var(--tint2-bd);box-shadow:none}
.n.q{background:var(--q);border:var(--q-bd);box-shadow:none}.n.q b{color:var(--sub)}
.n.x{background:var(--ghost);border:2px dashed var(--ghost-bd);box-shadow:none}.n.x b{color:var(--sub)}
.pill{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;background:var(--pill);color:var(--pill-ink);border:var(--pill-bd);border-radius:var(--pr);padding:6px 14px;font-size:20.5px;font-weight:700;z-index:5;box-shadow:var(--pill-sh)}
.pill.o{color:var(--warn);border-color:var(--warn)}
.chip{display:inline-block;border-radius:var(--cr);background:var(--tint);border:1.5px solid var(--tint-bd);color:var(--chip-ink);padding:5px 11px;font-size:19px;font-weight:700;white-space:nowrap}
.chip.q{background:var(--q);border:var(--q-bd);color:var(--sub)}
.chip.o{background:var(--warn-bg);border-color:var(--warn);color:var(--warn)}
.chip.on{background:var(--grad);border-color:transparent;color:var(--g-ink)}
.big{font-size:60px;font-weight:800;letter-spacing:-0.03em;line-height:1;color:var(--a1)}
.t1{font-size:30.5px;font-weight:800;letter-spacing:-0.02em}
.t2{font-size:21px;font-weight:500;color:var(--sub)}
.hero .t2,.chev .t2{color:inherit;opacity:.88}
.glass{background:var(--glass);border:1px solid var(--glass-bd);border-radius:calc(var(--r)*.6)}
.cover{background:var(--cover);color:var(--cover-ink);z-index:0}
.cnode{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:var(--cglass);border:var(--cglass-bd);border-radius:calc(var(--r)*.75);z-index:2;color:var(--cover-ink)}
.chl{color:var(--cover-hl)}
.chev{z-index:2;filter:var(--chev-sh)}
.chev>div{width:100%;height:100%;background:var(--band);background-size:1488px 100%;background-repeat:no-repeat;color:var(--band-ink);display:flex;align-items:center;justify-content:center;gap:14px}
.msg{background:var(--q);border:var(--q-bd);border-radius:calc(var(--r)*.7);display:flex;align-items:center;padding:0 30px;font-size:25px;font-weight:700;z-index:2}
.msg>div{white-space:nowrap}
.footbar{background:var(--hero);color:var(--hero-ink);border-radius:var(--pr);display:flex;align-items:center;justify-content:space-between;padding:0 26px;font-size:19px;font-weight:500;z-index:2}
.footbar span{opacity:.8}
table.tb{width:100%;border-collapse:collapse;font-size:22px}
.tb thead tr{background:var(--hero)}
.tb th{background:transparent;color:var(--hero-ink);text-align:left;padding:11px 16px;font-weight:800;border:1px solid var(--tb-bd,var(--mute))}
.tb td{padding:11px 16px;border:1px solid var(--tb-bd,var(--mute));background:var(--card)}
.tb tbody tr:nth-child(even) td{background:var(--q)}
.tb td:first-child{font-weight:800}
.tb.ctr td:not(:first-child),.tb.ctr th:not(:first-child){text-align:center}
.chip.dk{background:var(--hero);border-color:transparent;color:var(--hero-ink)}
.ic.dk{background:var(--hero);color:var(--hero-ink);border:none}
ul.bl{list-style:none}ul.bl li{position:relative;padding-left:26px;margin-bottom:20px;font-size:26px;line-height:1.35}
ul.bl li:before{content:'';position:absolute;left:0;top:.5em;width:10px;height:10px;border-radius:50%;background:var(--a1)}
.rule{background:var(--mute);opacity:.6;z-index:2}
/* 사진 자리: 이용자가 PowerPoint에서 사진을 넣는 빈 틀. 디자인을 가리지 않도록 옅은 점선 틀과 안내문만 둔다 */
.pslot{background:var(--ghost);border:2px dashed var(--ghost-bd);border-radius:calc(var(--r)*.6);z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:var(--mute);padding:0 20px;overflow:hidden}
.round{display:flex;align-items:center;justify-content:center;border-radius:50%;background:var(--grad);color:var(--g-ink);z-index:6;box-shadow:var(--g-sh)}
`;

// ───────────── 슬라이드 조립
class S {
  constructor() { this.h = []; this.w = []; }
  el(x, y, w, h, cls, inner = "", style = "") { this.h.push(`<div class="a ${cls}" style="left:${x}px;top:${y}px;width:${w}px;${h ? `height:${h}px;` : ""}${style}">${inner}</div>`); }
  n(x, y, w, h, t, s, k = "", o = {}) {
    const icon = o.icon ? `<div style="margin-bottom:7px">${ic(o.icon, o.isz || 40, o.icls || "")}</div>` : "";
    this.el(x, y, w, h, `n ${k}`, `${icon}<b ${o.fs ? `style="font-size:${o.fs}px"` : ""}>${t}</b>${s ? `<span ${o.ss ? `style="font-size:${o.ss}px"` : ""}>${s}</span>` : ""}`);
  }
  txt(x, y, w, html, st = "") { this.el(x, y, w, 0, "t", html, st); }
  pill(cx, cy, html, cls = "", st = "") { this.h.push(`<div class="pill ${cls}" style="left:${cx}px;top:${cy}px;${st}">${html}</div>`); }
  arrow(pts, cls = "wire", o = {}) {
    const { head = true, r = 14 } = o;
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i];
      if (i === pts.length - 1) { d += ` L${x} ${y}`; break; }
      const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1];
      const l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y), rr = Math.min(r, l1 / 2, l2 / 2);
      d += ` L${x - ((x - px) / l1) * rr} ${y - ((y - py) / l1) * rr} Q${x} ${y} ${x + ((nx - x) / l2) * rr} ${y + ((ny - y) / l2) * rr}`;
    }
    this.w.push(`<path d="${d}" class="${cls}" ${head && cls !== "dotl" ? `marker-end="url(#m-${cls})"` : ""}/>`);
  }
  head(eb, title, sub) { this.h.unshift(`<div class="a eyebrow t">${eb}</div><div class="a title t">${title}</div><div class="a subt t">${sub}</div>`); }
  html(theme) {
    const vars = Object.entries(theme.v).map(([k, v]) => `--${k}:${v}`).join(";");
    const mk = ["wire", "wire2", "ctl", "cw", "mute"].map((c) => `<marker id="m-${c}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M0 .8L9.5 5L0 9.2z" class="mk-${c}"/></marker>`).join("");
    return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>:root{${vars}}${BASE}${theme.css || ""}</style></head><body><div class="deco"></div>
<svg class="w" width="1600" height="900"><defs>${mk}</defs>${this.w.join("")}</svg>${this.h.join("\n")}</body></html>`;
  }
}

// ───────────── 글자 표기
// 내용 JSON의 글자는 HTML이 아니다. 표기는 두 가지만 받는다: **강조**, 줄바꿈(\n).
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tx = (t, cls = "hl") => esc(t == null ? "" : t).replace(/\*\*(.+?)\*\*/g, `<span class="${cls}">$1</span>`).replace(/\n/g, "<br>");
const hl = (t) => `<span class="hl">${tx(t)}</span>`;
const plain = (t) => String(t == null ? "" : t).replace(/\*\*/g, "").replace(/\n/g, " ");
// 글자 폭을 한글 한 자를 1로 놓고 어림한다(영문·숫자 약 0.6, 공백 약 0.3). 글자 수 한도 검사와, 브라우저 없이 화살표 끝 위치를 잡을 때 쓴다.
const emW = (t) => [...plain(t)].reduce((w, ch) => w + (ch === " " ? 0.27 : /[.,:;·'!|()-/]/.test(ch) ? 0.35 : ch.charCodeAt(0) < 0x2000 ? 0.58 : 0.96), 0);

// ───────────── 여러 레이아웃이 같이 쓰는 조각
const msgbar = (s, y, text) => s.el(56, y, 1488, 60, "msg", `<div>${tx(text)}</div>`);
const foot = (s, f) => s.el(56, 800, 1488, 42, "footbar", `<span>${tx(f.text)}</span><b>${tx(f.page || "")}</b>`);
const table = (t, cls = "") => `<table class="tb ${cls}"><thead><tr>${t.head.map((h) => `<th>${tx(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${tx(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
// 사진 자리. p: { hint: 무엇의 사진인지, from: 자료 속 사진의 위치 }
const photo = (s, x, y, w, h, p, small = false) => s.el(x, y, w, h, "pslot", `<div style="opacity:.85">${svg("photo", small ? 44 : 60, 1.5)}</div><div style="font-size:${small ? 20 : 23}px;font-weight:700;color:var(--ink);opacity:.72;margin-top:${small ? 6 : 10}px;line-height:1.3">${tx(p.hint)}</div>${p.from ? `<div style="font-size:18px;margin-top:6px;line-height:1.3">${tx(p.from)}</div>` : ""}`);
const stat = (m) => `<div style="white-space:nowrap"><span class="big" style="font-size:49px">${tx(m.value)}</span><span style="font-size:26px;font-weight:800;color:var(--a1)">${tx(m.unit || "")}</span></div><div class="t2" style="margin-top:4px">${tx(m.label)}</div>`;

module.exports = { ICONS: Object.keys(I), svg, ic, S, esc, tx, hl, plain, emW, msgbar, foot, table, stat, photo };
