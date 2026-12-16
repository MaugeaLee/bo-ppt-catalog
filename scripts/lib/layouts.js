// 레이아웃 S1~S20. 레이아웃 하나는 내용 양식(props)과, 내용을 받아 슬라이드를 그리는 함수(render)다.
// 문구는 여기에 두지 않는다. 내용은 덱 JSON에서 온다(examples/sample-deck.json 참고).
// 글자 수 한도는 그 글자가 놓이는 상자의 폭과 글자 크기로 정한 것이다. 좌표를 바꾸면 한도도 같이 고친다.
// 개수는 레이아웃마다 다르다. 범위가 있는 자리(단계 3~5개 등)는 받은 개수에 맞춰 폭과 간격을 나눈다.
// 글자는 크게 쓴다. 가장 작은 글자가 18px이고 본문은 20px 이상이다(1600 폭 기준, PPTX에서는 0.6을 곱한 pt).
const { ICONS, svg, ic, S, tx, emW, msgbar, foot, table, stat, photo } = require("./slide");
const { str, obj, arr, flag, int, pick } = require("./schema");

// ───────────── 여러 레이아웃이 같이 쓰는 양식 조각
const ICON = pick(ICONS, "아이콘 이름");
const ALT = flag("true면 두 번째 강조색으로 그린다");
const H = {
  eyebrow: str(24, "쪽 머리말. 예: 01 · 개요"),
  title: str(30, "쪽 제목. **강조** 표기 가능"),
  subtitle: str(60, "제목 아래 한 줄 설명"),
};
const MSG = { message: str(54, "쪽 아래 요약 한 줄. **강조** 표기 가능") };
const FOOT = { footer: obj({ text: str(60, "바닥글 왼쪽 글"), page: str(8, "쪽 번호. 예: 02 / 10") }, ["page"], "바닥글") };
// 사진 자리. 변환기는 사진을 넣지 않는다. 점선 틀에 안내문을 적고, 이용자가 PowerPoint에서 그 자리에 사진을 넣는다.
const PHOTO = obj({
  hint: str(14, "이 자리에 넣을 사진이 무엇인지. 예: 조립 라인 전경"),
  from: str(20, "자료 속 그 사진의 위치. 예: 보고서 3쪽 그림 2. 자료에 사진이 없으면 쓰지 않는다"),
}, ["from"], "사진 자리");
const metric = (vw, uw, lw, dw) => obj({ value: str(vw, "큰 숫자"), unit: str(uw, "단위"), label: str(lw, "숫자가 뜻하는 것"), ...(dw ? { desc: str(dw, "덧붙이는 설명") } : {}) }, ["unit", "desc"]);
const TABLE = (maxRows) => obj({
  head: arr(str(10, "열 이름"), 2, 6, "열 이름", { "x-maxSumWidth": 56 }),
  rows: arr(arr(str(22, "칸 내용"), 2, 6, "한 행. 칸 수는 열 이름 수와 같아야 한다", { "x-maxSumWidth": 56 }), 1, maxRows, "행"),
}, [], "표. 첫 열은 굵게 그린다");
const tableCheck = (t) => t.rows.flatMap((r, i) => (r.length === t.head.length ? [] : [`table.rows[${i + 1}]: 칸이 ${t.head.length}개여야 하는데 ${r.length}개입니다`]));

const head = (s, c) => s.head(tx(c.eyebrow || ""), tx(c.title), tx(c.subtitle || ""));
const tail = (s, c) => { if (c.message) msgbar(s, 712, c.message); if (c.footer) foot(s, c.footer); };
const big = (m, gap, lfs, pad) => `<div style="display:flex;align-items:center;gap:${gap}px;height:100%;padding:0 ${pad}px"><div style="white-space:nowrap"><span class="big">${tx(m.value)}</span><span style="font-size:26px;font-weight:800;color:var(--a1)"> ${tx(m.unit || "")}</span></div><div><div style="font-size:${lfs}px;font-weight:800">${tx(m.label)}</div><div class="t2" style="${lfs === 25 ? "font-size:19px;" : ""}margin-top:3px">${tx(m.desc || "")}</div></div></div>`;

const LAYOUTS = [];
const add = (key, name, kind, props, optional, render, check) => LAYOUTS.push({ key, name, kind, schema: obj({ layout: { const: key }, ...props }, optional), render, check });

// S1 표지
add("s1", "표지", "도식형", {
  eyebrow: str(36, "제목 위 작은 글. 예: 행사 이름 · 날짜"),
  title: str(16, "발표 제목. **강조** 표기 가능", 2),
  subtitle: str(32, "제목 아래 설명"),
  author: str(36, "발표자 또는 부서"),
  steps: arr({ ...obj({ icon: ICON, title: str(7, "단계 이름"), desc: str(11, "단계 설명") }), "x-retired": ["link"] }, 3, 6, "아래쪽 흐름 띠의 단계. 자료의 핵심 흐름에 맞는 개수로 쓴다"),
}, ["eyebrow", "subtitle", "author"], (c) => {
  const s = new S();
  s.el(0, 0, 1600, 900, "cover");
  s.txt(90, 150, 900, tx(c.eyebrow || ""), "font-size:21.5px;font-weight:700;opacity:.75;letter-spacing:.06em;color:var(--cover-ink);font-family:var(--font-eb)");
  s.txt(90, 188, 1300, tx(c.title, "chl"), "font-size:78px;font-weight:var(--tw);line-height:1.14;letter-spacing:-0.035em;color:var(--cover-ink)");
  s.txt(90, 394, 1100, tx(c.subtitle || ""), "font-size:32.5px;font-weight:600;opacity:.92;color:var(--cover-ink)");
  s.txt(90, 448, 1100, tx(c.author || ""), "font-size:24px;font-weight:500;opacity:.72;color:var(--cover-ink)");
  // 단계 수(3~6)에 따라 상자 폭과 간격을 나눈다. 양 끝은 늘 90과 1510에 닿는다. 6개일 때만 글자를 한 단계 줄인다.
  const N = c.steps.length, W = { 3: 300, 4: 260, 5: 220, 6: 200 }[N], P = (1420 - W) / (N - 1), six = N === 6;
  c.steps.forEach((v, i) => {
    const x = 90 + i * P;
    s.el(x, 610, W, 150, "cnode", `${ic(v.icon, 46)}<b style="font-size:${six ? 26 : 27.5}px;font-weight:800;margin-top:9px">${tx(v.title)}</b><span style="font-size:${six ? 18 : 19}px;opacity:.85;margin-top:3px">${tx(v.desc)}</span>`);
    if (i < N - 1) s.arrow([[x + W + 10, 685], [x + P - 10, 685]], "cw");
  });
  return s;
});

// S2 좌우 대비 + 큰 숫자
add("s2", "좌우 대비 + 큰 숫자", "도식형", {
  ...H,
  before: obj({
    title: str(11, "왼쪽 상자 제목"),
    nodes: arr(obj({ title: str(5, "이름"), desc: str(7, "설명") }), 4, 4, "왼쪽에서 오른쪽으로 이어지는 상자"),
    note: str(13, "마지막 상자에서 첫 상자로 돌아오는 점선의 이름"),
    chips: arr(str(10, "특징"), 2, 2, "아래쪽 특징 꼬리표"),
  }, ["note"], "왼쪽: 이전 모습. 흐리게 그린다"),
  after: obj({
    title: str(11, "오른쪽 상자 제목"),
    nodes: arr(obj({ title: str(5, "이름"), desc: str(6, "설명") }), 3, 3, "왼쪽에서 오른쪽으로 이어지는 상자. 마지막 상자를 강조한다"),
    outputs: arr(obj({ title: str(6, "이름"), alt: ALT }, ["alt"]), 3, 3, "마지막 상자에서 갈라져 나가는 상자"),
    note: str(11, "마지막 상자에서 첫 상자로 돌아오는 점선의 이름"),
    chips: arr(str(8, "특징"), 3, 3, "아래쪽 특징 꼬리표"),
  }, ["note"], "오른쪽: 지금 모습"),
  metrics: arr(metric(3, 2, 6, 9), 4, 4, "아래쪽 수치 카드"),
}, ["eyebrow", "subtitle"], (c) => {
  const s = new S(), b = c.before, a = c.after;
  head(s, c);
  s.el(56, 180, 716, 440, "ghost");
  s.el(828, 180, 716, 440, "card");
  s.txt(84, 204, 400, `<div class="t1" style="color:var(--sub)">${tx(b.title)}</div>`);
  s.txt(856, 204, 400, `<div class="t1"><span class="hl">${tx(a.title)}</span></div>`);
  b.nodes.forEach((v, i) => {
    const x = 84 + i * 168;
    s.n(x, 310, 150, 104, tx(v.title), tx(v.desc), "q");
    if (i < 3) s.arrow([[x + 153, 362], [x + 165, 362]], "mute");
  });
  if (b.note) {
    s.arrow([[663, 418], [663, 470], [159, 470], [159, 420]], "dotl");
    s.pill(411, 470, tx(b.note), "", "color:var(--sub);border-color:var(--mute);box-shadow:none");
  }
  b.chips.forEach((t, i) => s.el(84 + i * 220, 548, 0, 0, "t", `<span class="chip q">${tx(t)}</span>`, "width:auto"));
  a.nodes.forEach((v, i) => s.n(856 + i * 168, 310, 142, 104, tx(v.title), tx(v.desc), i === 2 ? "g" : "tt"));
  s.arrow([[1001, 362], [1020, 362]]); s.arrow([[1169, 362], [1188, 362]]);
  a.outputs.forEach((v, i) => {
    const y = 258 + i * 76;
    s.n(1384, y, 140, 60, tx(v.title), "", v.alt ? "m" : "", { fs: 21.5 });
    s.arrow([[1337, 362], [1359, 362], [1359, y + 30], [1380, y + 30]], v.alt ? "wire2" : "wire", { r: 10 });
  });
  if (a.note) {
    s.arrow([[1263, 418], [1263, 470], [927, 470], [927, 420]], "ctl");
    s.pill(1095, 470, tx(a.note), "o");
  }
  a.chips.forEach((t, i) => s.el(856 + i * 196, 548, 0, 0, "t", `<span class="chip">${tx(t)}</span>`, "width:auto"));
  s.el(772, 372, 56, 56, "round", svg("arrow", 28, 2.4));
  c.metrics.forEach((m, i) => s.el(56 + i * 380, 654, 348, 150, "card", big(m, 20, 25, 28)));
  return s;
});

// S3 전체 토폴로지
add("s3", "전체 토폴로지", "도식형", {
  ...H,
  left: obj({
    title: str(18, "왼쪽 구역 이름"),
    items: arr(obj({ icon: ICON, title: str(5, "이름"), desc: str(12, "설명"), chip: str(11, "꼬리표"), alt: ALT }, ["alt"]), 3, 3, "왼쪽 구역의 출발 상자"),
    link: str(7, "출발 상자들이 가운데 상자로 모이는 선의 이름"),
  }, [], "왼쪽 구역"),
  center: obj({
    icon: ICON,
    title: str(5, "가운데 상자 이름", 2),
    badges: arr(str(8, "하는 일"), 2, 2, "가운데 상자 안의 작은 띠"),
    link: str(5, "오른쪽 구역으로 넘어가는 선의 이름"),
    linkNote: str(6, "선 이름 아래 덧붙이는 글", 2),
  }, ["linkNote"], "두 구역 사이에 놓이는 강조 상자"),
  right: obj({
    title: str(18, "오른쪽 구역 이름"),
    nodes: arr(obj({ icon: ICON, title: str(5, "이름", 2), desc: str(8, "설명"), link: str(5, "다음 상자로 가는 선의 이름. 첫 상자에만 쓴다") }, ["link"]), 2, 2, "오른쪽 구역의 가운데 상자 둘. 둘째를 강조한다"),
    link: str(5, "둘째 상자에서 도착 상자들로 갈라지는 선의 이름"),
    items: arr(obj({ icon: ICON, title: str(6, "이름"), desc: str(6, "설명"), alt: ALT }, ["alt"]), 4, 4, "오른쪽 끝의 도착 상자"),
  }, [], "오른쪽 구역"),
  feedback: obj({ label: str(5, "이름"), text: str(36, "거치는 곳을 → 로 이어 쓴다") }, [], "오른쪽 끝에서 왼쪽 끝으로 돌아오는 점선"),
}, ["eyebrow", "subtitle", "feedback"], (c) => {
  const s = new S(), CY = 495, L = c.left, C = c.center, R = c.right;
  head(s, c);
  s.el(40, 172, 646, 612, "zone");
  s.el(706, 172, 854, 612, "zone z2");
  s.txt(64, 186, 400, tx(L.title), "font-size:24px;font-weight:800;color:var(--a1)");
  s.txt(730, 186, 400, tx(R.title), "font-size:24px;font-weight:800;color:var(--a2)");
  const dy = [226, 413, 600];
  L.items.forEach((d, i) => {
    s.el(64, dy[i], 270, 164, "card", `<div style="padding:18px 20px"><div style="display:flex;align-items:center;gap:14px">${ic(d.icon, 50, d.alt ? "s2" : "")}<div class="t1">${tx(d.title)}</div></div>
      <div class="t2" style="font-weight:600;margin-top:11px;white-space:nowrap">${tx(d.desc)}</div><div style="margin-top:9px"><span class="chip">${tx(d.chip)}</span></div></div>`);
    if (i === 1) s.arrow([[338, CY], [438, CY]]);
    else s.arrow([[338, dy[i] + 82], [389, dy[i] + 82], [389, CY], [438, CY]], "wire", { r: 16 });
  });
  s.pill(389, CY, tx(L.link));
  s.el(444, 345, 216, 300, "hero", `<div class="c" style="padding:0 14px">${ic(C.icon, 58)}<div style="font-size:31.5px;font-weight:800;line-height:1.15;margin-top:12px;letter-spacing:-0.02em">${tx(C.title)}</div>
    ${C.badges.map((t, i) => `<div class="glass" style="margin-top:${i ? 8 : 14}px;padding:8px 0;width:100%;font-size:21px;font-weight:700">${tx(t)}</div>`).join("")}</div>`);
  s.arrow([[666, CY], [754, CY]]);
  s.txt(650, 452, 120, tx(C.link), "font-size:23px;font-weight:800;color:var(--a1);text-align:center");
  if (C.linkNote) s.txt(650, 510, 120, tx(C.linkNote), "font-size:20px;font-weight:700;color:var(--sub);text-align:center;line-height:1.25");
  s.n(760, 385, 184, 220, tx(R.nodes[0].title), tx(R.nodes[0].desc), "", { icon: R.nodes[0].icon, fs: 29.5, ss: 21, isz: 54 });
  s.arrow([[950, CY], [1024, CY]]);
  if (R.nodes[0].link) s.txt(937, 452, 100, tx(R.nodes[0].link), "font-size:23px;font-weight:800;color:var(--a1);text-align:center");
  s.n(1030, 385, 184, 220, tx(R.nodes[1].title), tx(R.nodes[1].desc), "g", { icon: R.nodes[1].icon, fs: 30.5, ss: 21, isz: 54, icls: "w" });
  R.items.forEach((v, i) => {
    const y = 226 + i * 140, yc = y + 59, k = v.alt ? "m" : "";
    s.el(1324, y, 216, 118, `n ${k}`, `<div style="display:flex;align-items:center;gap:12px;text-align:left;width:100%;padding:0 6px">${ic(v.icon, 46, v.alt ? "s2" : "")}<div><b style="font-size:${emW(v.title) > 6 ? 22 : 25}px;white-space:nowrap">${tx(v.title)}</b><br><span style="font-size:20px">${tx(v.desc)}</span></div></div>`);
    s.arrow([[1220, CY], [1269, CY], [1269, yc], [1318, yc]], v.alt ? "wire2" : "wire", { r: 16 });
  });
  s.pill(1269, CY, tx(R.link));
  if (c.feedback) {
    s.arrow([[1432, 768], [1432, 818], [199, 818], [199, 770]], "ctl", { r: 18 });
    s.pill(815, 818, `${tx(c.feedback.label)} &nbsp;${tx(c.feedback.text)}`, "o", "font-size:21.5px;padding:7px 18px");
  }
  return s;
});

// S4 맞물린 화살표 띠
add("s4", "맞물린 화살표 띠", "도식형", {
  ...H,
  steps: arr(obj({
    icon: ICON, title: str(4, "단계 이름"), desc: str(7, "단계 설명"),
    output: obj({ title: str(9, "이름"), desc: str(11, "설명") }, [], "이 단계에서 나오는 것. 단계 아래 카드에 쓴다"),
    link: str(11, "다음 단계로 이어지는 연결 이름. 마지막 단계에는 쓰지 않는다"),
  }, ["link"]), 6, 6, "화살표 띠의 단계"),
  control: obj({
    label: str(5, "이름"),
    stops: arr(obj({ step: int(1, 6, "몇 번째 단계 위에 놓는지"), text: str(10, "하는 일. 번호는 자동으로 붙는다") }), 2, 4, "거치는 곳. 흐르는 순서대로 쓴다"),
  }, [], "띠 위쪽을 거꾸로 흐르는 점선"),
  points: arr(obj({ icon: ICON, title: str(13, "요점"), desc: str(17, "설명"), alt: ALT }, ["alt"]), 3, 3, "아래쪽 요점 카드"),
}, ["eyebrow", "subtitle", "control"], (c) => {
  const s = new S();
  const W = 271.3, N = 34, STEP = 243.3, PY = 268, PH = 150, last = c.steps.length - 1;
  const X = (i) => 56 + i * STEP, CX = (i) => (i === 0 ? X(0) + 124 : X(i) + 143);
  head(s, c);
  c.steps.forEach((v, i) => {
    const clip = i === 0 ? `polygon(0 0,${W - N}px 0,${W}px 50%,${W - N}px 100%,0 100%)` : `polygon(0 0,${W - N}px 0,${W}px 50%,${W - N}px 100%,0 100%,${N}px 50%)`;
    s.el(X(i), PY, W, PH, "chev", `<div style="clip-path:${clip};background-position:${-(X(i) - 56)}px 0;${i === 0 ? "border-radius:var(--r) 0 0 var(--r);" : ""}padding:0 ${N - 10}px 0 ${i === 0 ? 0 : N + 4}px">${ic(v.icon, 52)}<div><div style="font-size:33.5px;font-weight:800;letter-spacing:-0.02em;line-height:1.15">${tx(v.title)}</div><div class="t2" style="font-size:20.5px;font-weight:600;white-space:nowrap;margin-top:3px">${tx(v.desc)}</div></div></div>`);
    s.arrow([[CX(i), PY + PH + 2], [CX(i), 466]], "dotl");
    s.el(CX(i) - 114, 470, 228, 132, "card", `<div class="c" style="padding:0 10px"><div style="font-size:${emW(v.output.title) > 8 ? 24 : 26.5}px;font-weight:800;white-space:nowrap">${tx(v.output.title)}</div><div class="t2" style="font-size:20px;margin-top:8px;white-space:nowrap">${tx(v.output.desc)}</div></div>`);
    if (i < last && v.link) s.pill(X(i) + W - 31, PY + PH, tx(v.link));
  });
  if (c.control) {
    const LY = 204, st = c.control.stops.map((p, i) => ({ cx: CX(p.step - 1), text: `${"①②③④"[i]} ${p.text}` }));
    s.el(56, 174, 1488, 60, "warnband");
    s.txt(80, 191, 110, tx(c.control.label), "font-size:23px;font-weight:800;color:var(--warn)");
    s.arrow([[st[0].cx, PY - 4], [st[0].cx, LY + 22]], "ctl");
    // 가로 화살표는 다음 꼬리표의 가장자리에서 16px 앞에 멈춘다. 꼬리표 폭은 글자 폭으로 어림한다.
    for (let i = 1; i < st.length; i++) {
      const half = Math.round((emW(st[i].text) * 17 + 31) / 2 + 16), dir = st[i].cx < st[i - 1].cx ? 1 : -1;
      s.arrow([[st[i - 1].cx, LY], [st[i].cx + dir * half, LY]], "ctl");
    }
    const end = st[st.length - 1];
    s.arrow([[end.cx, LY + 20], [end.cx, PY - 6]], "ctl");
    st.forEach((p) => s.pill(p.cx, LY, tx(p.text), "o"));
  }
  c.points.forEach((p, i) => {
    s.el(56 + i * 504, 664, 480, 118, "card", `<div style="display:flex;gap:18px;padding:0 26px;height:100%;align-items:center">${ic(p.icon, 56, p.alt ? "s2" : "")}<div><div style="font-size:27.5px;font-weight:800;letter-spacing:-0.02em">${tx(p.title)}</div><div class="t2" style="margin-top:5px">${tx(p.desc)}</div></div></div>`);
  });
  return s;
}, (c) => {
  if (!c.control) return [];
  const steps = c.control.stops.map((p) => p.step);
  return new Set(steps).size === steps.length ? [] : ["control.stops: 같은 단계를 두 번 쓸 수 없습니다"];
});

// S5 진행선 + 단계 카드
add("s5", "진행선 + 단계 카드", "도식형", {
  ...H,
  steps: arr(obj({
    icon: ICON, title: str(6, "단계 이름"), desc: str(9, "단계 설명", 2),
    done: flag("true면 끝난 단계(채운 카드), false면 아직인 단계(점선 카드)"),
    status: str(5, "상태 꼬리표. 예: 운영, 대기"),
    note: str(10, "아직인 이유. done이 false일 때만 쓴다"),
  }, ["note"]), 7, 7, "순서대로 놓이는 단계"),
  metrics: arr(metric(4, 3, 9, 12), 3, 3, "아래쪽 수치 카드"),
}, ["eyebrow", "subtitle"], (c) => {
  const s = new S();
  head(s, c);
  const X = (i) => 56 + i * 215.3, CX = (i) => X(i) + 98;
  s.el(CX(0), 212, CX(6) - CX(0), 4, "", "", "background:var(--grad);z-index:2;border-radius:2px");
  c.steps.forEach((v, i) => {
    const note = !v.done && v.note;
    s.el(CX(i) - 16, 198, 32, 32, "", v.done ? svg("check", 18, 3) : "", v.done ? "border-radius:50%;background:var(--grad);color:var(--g-ink);display:flex;align-items:center;justify-content:center;z-index:4" : "border-radius:50%;background:var(--bg);border:3px dashed var(--warn);z-index:4");
    s.el(X(i), 256, 196, 324, v.done ? "card" : "ghost", `<div class="c" style="justify-content:flex-start;padding:24px 8px 0">${ic(v.icon, 54, v.done ? "" : "s2")}
      <div style="font-size:18px;font-weight:700;color:var(--mute);letter-spacing:.08em;margin-top:14px;font-family:var(--font-eb)">0${i + 1}</div>
      <div style="font-size:27.5px;font-weight:800;letter-spacing:-0.02em;margin-top:2px;white-space:nowrap">${tx(v.title)}</div>
      <div class="t2" style="font-size:20px;margin-top:10px;line-height:1.45">${tx(v.desc)}</div>
      <div style="position:absolute;left:0;right:0;bottom:${note ? 16 : 26}px">${v.done ? `<span class="chip on" style="font-size:20.5px;padding:6px 18px">${tx(v.status)}</span>` : `<span class="chip o" style="font-size:20.5px;padding:6px 14px">${tx(v.status)}</span>${note ? `<div style="font-size:18px;font-weight:700;color:var(--warn);margin-top:8px">${tx(v.note)}</div>` : ""}`}</div></div>`);
  });
  c.metrics.forEach((m, i) => s.el(56 + i * 504, 624, 480, 150, "card", big(m, 22, 26, 32)));
  return s;
});

// S6 표 + 요약 띠
add("s6", "표 + 요약 띠", "본문형", { ...H, table: TABLE(9), ...MSG, ...FOOT }, ["eyebrow", "subtitle", "message", "footer"], (c) => {
  const s = new S();
  head(s, c);
  s.el(56, 190, 1488, 0, "t", table(c.table));
  tail(s, c);
  return s;
}, (c) => tableCheck(c.table));

// S7 수치 카드 + 단계
add("s7", "수치 카드 + 단계", "본문형", {
  ...H,
  cards: arr(obj({ icon: ICON, title: str(10, "카드 제목"), value: str(6, "큰 숫자"), unit: str(4, "단위"), desc: str(16, "설명") }, ["unit"]), 3, 3, "위쪽 수치 카드"),
  steps: arr(obj({ title: str(9, "단계 이름"), desc: str(12, "단계 설명", 2) }), 4, 4, "아래쪽 단계. STEP 번호는 자동으로 붙는다"),
  ...MSG, ...FOOT,
}, ["eyebrow", "subtitle", "message", "footer"], (c) => {
  const s = new S();
  head(s, c);
  c.cards.forEach((v, i) => {
    s.el(56 + i * 507, 190, 474, 236, "card", `<div style="padding:28px 30px"><div style="display:flex;align-items:center;gap:16px">${ic(v.icon, 56, "dk")}<div class="t1" style="font-size:34px">${tx(v.title)}</div></div>
      <div style="margin-top:16px;white-space:nowrap"><span class="big" style="font-size:58px">${tx(v.value)}</span>${v.unit ? `<span class="t2" style="font-size:28px">&nbsp; ${tx(v.unit)}</span>` : ""}</div><div class="t2" style="font-size:25px;margin-top:8px;white-space:nowrap">${tx(v.desc)}</div></div>`);
  });
  c.steps.forEach((v, i) => {
    const x = 56 + i * 382.7;
    s.el(x, 456, 340, 226, "n", `<div style="text-align:left;width:100%;padding:0 18px"><div style="font-size:21.5px;font-weight:800;color:var(--mute);letter-spacing:.04em;font-family:var(--font-eb)">STEP ${i + 1}</div><div style="font-size:32px;font-weight:800;letter-spacing:-0.02em;margin-top:8px;white-space:nowrap">${tx(v.title)}</div><div class="t2" style="font-size:25px;margin-top:10px">${tx(v.desc)}</div></div>`);
    if (i < 3) s.arrow([[x + 346, 569], [x + 376, 569]], "mute");
  });
  tail(s, c);
  return s;
});

// S8 판정 카드 2×2
const TONE = { accent: "on", dark: "dk", quiet: "q" };
add("s8", "판정 카드 2×2", "본문형", {
  ...H,
  cards: arr(obj({
    tag: str(6, "꼬리표. 예: 적용, 보류"),
    tone: pick(Object.keys(TONE), "꼬리표 색. accent=강조색, dark=짙은 색, quiet=흐린 색"),
    title: str(19, "카드 제목"),
    desc: str(26, "설명", 2),
  }), 4, 4, "카드. 왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래 순서"),
  ...MSG, ...FOOT,
}, ["eyebrow", "subtitle", "message", "footer"], (c) => {
  const s = new S();
  head(s, c);
  c.cards.forEach((v, i) => {
    s.el(56 + (i % 2) * 760, 190 + Math.floor(i / 2) * 262, 728, 240, "card", `<div style="padding:26px 30px"><span class="chip ${TONE[v.tone]}" style="font-size:22px;padding:6px 22px">${tx(v.tag)}</span><div style="font-size:34px;font-weight:800;letter-spacing:-0.02em;margin-top:14px;white-space:nowrap">${tx(v.title)}</div><div class="t2" style="font-size:25px;margin-top:8px;line-height:1.45">${tx(v.desc)}</div></div>`);
  });
  tail(s, c);
  return s;
});

// S9 수치 + 표
add("s9", "수치 + 표", "본문형", {
  ...H,
  stats: arr(metric(4, 2, 13), 4, 4, "위쪽 수치 카드"),
  table: TABLE(8),
  ...FOOT,
}, ["eyebrow", "subtitle", "footer"], (c) => {
  const s = new S();
  head(s, c);
  c.stats.forEach((m, i) => s.el(56 + i * 380, 186, 348, 116, "card", `<div style="padding:14px 28px">${stat(m)}</div>`));
  s.el(56, 326, 1488, 0, "t", table(c.table, "ctr"));
  tail(s, c);
  return s;
}, (c) => tableCheck(c.table));

// S10 번호 본문 + 강조 카드
add("s10", "번호 본문 + 강조 카드", "본문형", {
  ...H,
  items: arr(obj({ title: str(20, "항목 제목"), desc: str(28, "항목 설명", 2) }), 3, 3, "왼쪽 본문. 번호는 자동으로 붙는다"),
  highlight: obj({
    label: str(8, "카드 위 작은 글. 예: 핵심"),
    text: str(11, "가장 강조할 문장", 4),
    stats: arr(metric(4, 2, 9), 2, 2, "카드 아래 수치"),
  }, ["label"], "오른쪽 강조 카드"),
  ...FOOT,
}, ["eyebrow", "subtitle", "footer"], (c) => {
  const s = new S(), h = c.highlight;
  head(s, c);
  c.items.forEach((v, i) => {
    const y = 196 + i * 190;
    if (i) s.el(56, y - 18, 900, 0, "rule", "", "height:1.5px");
    s.el(56, y, 900, 150, "t", `<div style="display:flex;gap:30px;align-items:flex-start"><div class="big" style="font-size:66px;width:92px;flex:none">0${i + 1}</div><div><div style="font-size:38px;font-weight:800;letter-spacing:-0.02em;margin-top:2px">${tx(v.title)}</div><div class="t2" style="font-size:27px;margin-top:8px;line-height:1.45">${tx(v.desc)}</div></div></div>`);
  });
  s.el(1020, 190, 524, 560, "hero", `<div style="padding:40px 38px;height:100%;display:flex;flex-direction:column"><div style="font-size:21.5px;font-weight:700;opacity:.75;letter-spacing:.08em;font-family:var(--font-eb)">${tx(h.label || "")}</div>
    <div style="font-size:39.5px;font-weight:800;letter-spacing:-0.03em;line-height:1.3;margin-top:14px">${tx(h.text)}</div>
    <div style="margin-top:auto;display:flex;gap:16px">${h.stats.map((m) => `<div class="glass" style="flex:1;padding:16px 18px"><div style="font-size:40.5px;font-weight:800;letter-spacing:-0.02em">${tx(m.value)}<span style="font-size:23px"> ${tx(m.unit || "")}</span></div><div class="t2" style="font-size:20px;margin-top:2px">${tx(m.label)}</div></div>`).join("")}</div></div>`);
  tail(s, c);
  return s;
});

// S11 글머리 2단 (전 → 후)
const COL = (side) => obj({
  tag: str(6, "꼬리표. 예: 적용 전"),
  title: str(17, "단 제목"),
  items: arr(obj({ title: str(21, "글머리"), desc: str(24, "설명") }), 3, 3, "글머리 항목"),
}, [], side);
add("s11", "글머리 2단 (전 → 후)", "본문형", {
  ...H,
  before: COL("왼쪽 단: 이전 모습. 흐리게 그린다"),
  after: COL("오른쪽 단: 바뀐 모습"),
  ...MSG, ...FOOT,
}, ["eyebrow", "subtitle", "message", "footer"], (c) => {
  const s = new S();
  head(s, c);
  const col = (x, cls, tcls, v) => s.el(x, 190, 700, 494, cls, `<div style="padding:34px 38px"><span class="chip ${tcls}" style="font-size:20.5px;padding:6px 20px">${tx(v.tag)}</span><div style="font-size:35.5px;font-weight:800;letter-spacing:-0.025em;margin:16px 0 26px">${tx(v.title)}</div><ul class="bl">${v.items.map((t) => `<li style="font-size:28px"><b style="font-weight:800">${tx(t.title)}</b><div class="t2" style="font-size:24px;margin-top:3px">${tx(t.desc)}</div></li>`).join("")}</ul></div>`);
  col(56, "ghost", "q", c.before);
  col(844, "card", "on", c.after);
  s.el(772, 409, 56, 56, "round", svg("arrow", 28, 2.4));
  tail(s, c);
  return s;
});

// S12 핵심 한 문장 + 수치
add("s12", "핵심 한 문장 + 수치", "본문형", {
  eyebrow: str(24, "쪽 머리말. 예: 05 · 요약"),
  title: str(18, "핵심 문장. **강조** 표기 가능", 2),
  subtitle: str(50, "문장 아래 설명", 2),
  stats: arr(metric(3, 2, 9, 12), 3, 3, "아래쪽 수치"),
  ...FOOT,
}, ["eyebrow", "subtitle", "footer"], (c) => {
  const s = new S();
  s.el(56, 150, 1488, 0, "t", `<div style="font-size:24px;font-weight:700;color:var(--a1);letter-spacing:.08em;font-family:var(--font-eb)">${tx(c.eyebrow || "")}</div>
    <div style="font-size:74px;font-weight:var(--tw);letter-spacing:-0.04em;line-height:1.2;margin-top:18px">${tx(c.title)}</div>
    <div class="t2" style="font-size:29.5px;margin-top:26px;line-height:1.5">${tx(c.subtitle || "")}</div>`);
  s.el(56, 560, 1488, 0, "rule", "", "height:1.5px");
  c.stats.forEach((m, i) => {
    s.el(56 + i * 496, 592, 460, 150, "t", `<div style="display:flex;align-items:center;gap:22px"><div style="white-space:nowrap"><span class="big" style="font-size:76px">${tx(m.value)}</span><span style="font-size:30.5px;font-weight:800;color:var(--a1)"> ${tx(m.unit || "")}</span></div><div><div style="font-size:27.5px;font-weight:800">${tx(m.label)}</div><div class="t2" style="font-size:23px;margin-top:3px">${tx(m.desc || "")}</div></div></div>`);
  });
  tail(s, c);
  return s;
});

// ───────────── 사진형: 이용자가 사진을 넣는 자리가 있는 레이아웃
// S13 사진 + 설명
add("s13", "사진 + 설명", "사진형", {
  ...H,
  photo: PHOTO,
  caption: str(36, "사진 바로 아래 설명 한 줄"),
  points: arr(obj({ title: str(16, "요점 제목"), desc: str(22, "요점 설명", 2) }), 2, 4, "오른쪽 요점"),
  ...FOOT,
}, ["eyebrow", "subtitle", "caption", "footer"], (c) => {
  const s = new S(), n = c.points.length, step = 520 / n;
  head(s, c);
  photo(s, 56, 190, 860, 500, c.photo);
  if (c.caption) s.txt(56, 706, 860, tx(c.caption), "font-size:20px;font-weight:600;color:var(--mute)");
  c.points.forEach((v, i) => {
    const y = 192 + i * step;
    if (i) s.el(960, y - 16, 584, 0, "rule", "", "height:1.5px");
    s.el(960, y, 584, step - 30, "t", `<div style="font-size:32px;font-weight:800;letter-spacing:-0.02em">${tx(v.title)}</div><div class="t2" style="font-size:24px;margin-top:8px;line-height:1.42">${tx(v.desc)}</div>`);
  });
  tail(s, c);
  return s;
});

// S14 사진 위 번호
const SPOTS = [[22, 26], [66, 20], [82, 60], [32, 74], [60, 82]]; // 위치를 받지 못했을 때 번호를 놓는 자리(가운데 안내문을 피한다)
add("s14", "사진 위 번호", "사진형", {
  ...H,
  photo: PHOTO,
  marks: arr(obj({
    title: str(10, "짚는 부분의 이름"),
    desc: str(16, "설명"),
    x: int(0, 100, "사진 속 가로 위치(%). 0이 왼쪽 끝. 사진을 직접 보고 알 수 있을 때만 쓴다"),
    y: int(0, 100, "사진 속 세로 위치(%). 0이 위쪽 끝. 사진을 직접 보고 알 수 있을 때만 쓴다"),
  }, ["x", "y"]), 3, 5, "사진 위 번호와 오른쪽 설명. 번호는 자동으로 붙는다"),
  ...FOOT,
}, ["eyebrow", "subtitle", "footer"], (c) => {
  const s = new S(), n = c.marks.length, gap = 18, h = (560 - gap * (n - 1)) / n;
  head(s, c);
  photo(s, 56, 190, 980, 560, c.photo);
  c.marks.forEach((v, i) => {
    const px = v.x == null ? SPOTS[i][0] : v.x, py = v.y == null ? SPOTS[i][1] : v.y;
    s.el(Math.round(56 + (980 * px) / 100 - 24), Math.round(190 + (560 * py) / 100 - 24), 48, 48, "round", `<b style="font-size:24px">${i + 1}</b>`);
    s.el(1076, Math.round(190 + i * (h + gap)), 468, Math.round(h), "card", `<div style="display:flex;gap:18px;align-items:center;height:100%;padding:0 24px"><div class="round" style="position:static;width:44px;height:44px;font-size:22px;font-weight:800;flex:none">${i + 1}</div><div><div style="font-size:28px;font-weight:800;letter-spacing:-0.02em">${tx(v.title)}</div><div class="t2" style="font-size:21px;margin-top:4px">${tx(v.desc)}</div></div></div>`);
  });
  tail(s, c);
  return s;
});

// S15 사진 나란히
add("s15", "사진 나란히", "사진형", {
  ...H,
  photos: arr(obj({ photo: PHOTO, tag: str(5, "꼬리표. 예: 1차, 적용 전"), title: str(10, "사진 제목"), desc: str(13, "사진 설명", 2) }, ["tag", "desc"]), 2, 4, "나란히 놓을 사진"),
  flow: flag("차례가 있는 변화(1차 → 2차)면 true. 사진 사이에 화살표를 그린다"),
  ...MSG,
  ...FOOT,
}, ["eyebrow", "subtitle", "flow", "message", "footer"], (c) => {
  const s = new S(), n = c.photos.length, gap = c.flow ? 56 : 32, W = (1488 - gap * (n - 1)) / n;
  head(s, c);
  c.photos.forEach((v, i) => {
    const x = Math.round(56 + i * (W + gap));
    photo(s, x, 190, Math.round(W), 330, v.photo, n > 2);
    const tag = v.tag ? `<span class="chip on" style="position:static;display:inline-block;font-size:20px;padding:3px 14px;margin-bottom:8px">${tx(v.tag)}</span>` : "";
    s.el(x, 540, Math.round(W), 160, "t", `${tag}<div style="font-size:30px;font-weight:800;letter-spacing:-0.02em">${tx(v.title)}</div>${v.desc ? `<div class="t2" style="font-size:23px;margin-top:6px;line-height:1.38">${tx(v.desc)}</div>` : ""}`);
    if (c.flow && i < n - 1) s.arrow([[x + W + 10, 355], [x + W + gap - 10, 355]], "wire");
  });
  tail(s, c);
  return s;
});

// S16 단계별 사진
add("s16", "단계별 사진", "사진형", {
  ...H,
  steps: arr(obj({ photo: PHOTO, title: str(8, "단계 이름"), desc: str(11, "단계 설명", 2) }), 3, 5, "차례대로 놓을 단계. 번호는 자동으로 붙는다"),
  ...MSG,
  ...FOOT,
}, ["eyebrow", "subtitle", "message", "footer"], (c) => {
  const s = new S(), n = c.steps.length, gap = 44, W = (1488 - gap * (n - 1)) / n;
  head(s, c);
  c.steps.forEach((v, i) => {
    const x = Math.round(56 + i * (W + gap));
    photo(s, x, 190, Math.round(W), 300, v.photo, true);
    s.el(x + 14, 204, 48, 48, "round", `<b style="font-size:24px">${i + 1}</b>`);
    s.el(x, 512, Math.round(W), 170, "t", `<div style="font-size:30px;font-weight:800;letter-spacing:-0.02em">${tx(v.title)}</div><div class="t2" style="font-size:23px;margin-top:8px;line-height:1.38">${tx(v.desc)}</div>`);
    if (i < n - 1) s.arrow([[x + W + 8, 340], [x + W + gap - 8, 340]], "wire");
  });
  tail(s, c);
  return s;
});

// ───────────── 흐름형: 단계·구역 수에 맞춰 폭을 나누는 도식
const STATE = pick(["done", "key", "next"], "카드 상태. done=끝난 단계(흰 카드), key=가장 강조할 단계(진한 카드, 한 장만), next=아직인 단계(점선 카드)");
// n칸을 x0부터 폭 w 안에 간격 gap으로 나눈다.
const cols = (n, gap, x0 = 56, w = 1488) => { const W = (w - gap * (n - 1)) / n; return Array.from({ length: n }, (_, i) => ({ x: Math.round(x0 + i * (W + gap)), w: Math.round(W) })); };
const oneKey = (list, at, f = (v) => v.state === "key") => (list.filter(f).length > 1 ? [`${at}: 강조(key)는 한 곳에만 쓸 수 있습니다`] : []);
// 상태별 상자 모양: 바깥 카드, 안쪽 항목, 안쪽 항목 설명 색
const LOOK = {
  done: { card: "card", row: "n tt", sub: "color:var(--sub)" },
  key: { card: "hero", row: "glass", sub: "opacity:.85" },
  next: { card: "ghost", row: "n x", sub: "color:var(--sub);opacity:.8" },
};
const row = (cls, h, title, desc, sub, right = "") => `<div class="${cls}" style="position:static;height:${h}px;display:flex;flex-direction:row;align-items:center;justify-content:space-between;text-align:left;padding:0 14px;box-shadow:none;flex:none"><div><div style="font-size:21px;font-weight:800;line-height:1.2;white-space:nowrap">${tx(title)}</div>${desc ? `<div style="font-size:19px;font-weight:500;line-height:1.25;margin-top:2px;white-space:nowrap;${sub}">${tx(desc)}</div>` : ""}</div>${right}</div>`;
const rowsH = (n, avail, gap, max) => Math.min(max, Math.floor((avail - gap * (n - 1)) / n));

// S17 단계 열 + 연결 띠
add("s17", "단계 열 + 연결 띠", "도식형", {
  ...H,
  groups: arr(obj({ title: str(12, "묶음 이름. 예: 현장, 서버"), from: int(1, 5, "묶음의 첫 단계 번호"), to: int(1, 5, "묶음의 끝 단계 번호") }), 1, 4, "단계 위에 놓는 묶음 줄. 같은 장소나 장비에 있는 단계를 묶는다"),
  stages: arr(obj({
    title: str(7, "단계 이름"),
    role: str(9, "단계가 하는 일"),
    key: flag("true면 진한 색으로 강조한다. 한 단계에만 쓴다"),
    items: arr(obj({ title: str(9, "이름"), desc: str(10, "설명") }, ["desc"]), 1, 5, "이 단계에 속한 것(장비, 프로그램, 처리 순서)"),
    link: obj({ name: str(6, "연결 이름. 예: 통신 방식"), desc: str(10, "연결 설명") }, ["desc"], "다음 단계로 넘어가는 연결. 아래 띠에 적는다. 마지막 단계에는 쓰지 않는다"),
  }, ["key", "link"]), 3, 5, "왼쪽에서 오른쪽으로 놓이는 단계. 번호는 자동으로 붙는다"),
  ...FOOT,
}, ["eyebrow", "subtitle", "groups", "footer"], (c) => {
  const s = new S(), N = c.stages.length, gap = 48, C = cols(N, gap), top = c.groups ? 228 : 190, bot = 652, H = bot - top;
  head(s, c);
  (c.groups || []).forEach((g) => {
    const x = C[g.from - 1].x, w = C[g.to - 1].x + C[g.to - 1].w - x, lw = Math.round(emW(g.title) * 20 + 32), cx = x + w / 2;
    s.el(x, 198, Math.max(0, cx - lw / 2 - x), 0, "rule", "", "height:2px");
    s.el(cx + lw / 2, 198, Math.max(0, x + w - cx - lw / 2), 0, "rule", "", "height:2px");
    s.txt(cx - lw / 2, 184, lw, tx(g.title), "font-size:20px;font-weight:800;color:var(--sub);text-align:center;white-space:nowrap");
  });
  const my = top + 82 + (H - 98) / 2;
  c.stages.forEach((v, i) => {
    const { x, w } = C[i], L = LOOK[v.key ? "key" : "done"], n = v.items.length, ih = rowsH(n, H - 112, 12, 84);
    s.el(x, top, w, H, L.card, `<div style="padding:16px 14px;height:100%;display:flex;flex-direction:column">
      <div style="display:flex;align-items:center;gap:12px"><div class="round" style="position:static;width:42px;height:42px;font-size:22px;font-weight:800;flex:none">${i + 1}</div><div><div style="font-size:25px;font-weight:800;letter-spacing:-0.02em;line-height:1.15;white-space:nowrap">${tx(v.title)}</div><div style="font-size:20px;font-weight:600;margin-top:2px;white-space:nowrap;${L.sub}">${tx(v.role)}</div></div></div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:12px;margin-top:12px">${v.items.map((t) => row(L.row, ih, t.title, t.desc, L.sub)).join("")}</div></div>`);
    if (i < N - 1) s.arrow([[x + w + 6, my], [C[i + 1].x - 8, my]]);
  });
  const links = c.stages.slice(0, -1).map((v, i) => [v.link, C[i].x + C[i].w + gap / 2]).filter(([l]) => l);
  if (links.length) {
    s.el(56, 683, 1488, 6, "", "", "background:var(--grad);border-radius:3px;z-index:2");
    links.forEach(([l, cx]) => {
      s.arrow([[cx, bot + 6], [cx, 668]], "dotl");
      s.pill(cx, 686, tx(l.name), "", "font-size:21px;font-weight:800");
      if (l.desc) s.txt(cx - 150, 716, 300, tx(l.desc), "text-align:center;font-size:20px;font-weight:600;color:var(--sub);white-space:nowrap");
    });
  }
  if (c.footer) foot(s, c.footer);
  return s;
}, (c) => {
  const N = c.stages.length, out = oneKey(c.stages, "stages", (v) => v.key);
  let end = 0;
  (c.groups || []).forEach((g, i) => {
    if (g.from > g.to || g.to > N) out.push(`groups[${i + 1}]: from은 to보다 작거나 같고, to는 단계 수(${N}) 이하여야 합니다`);
    else if (g.from <= end) out.push(`groups[${i + 1}]: 앞 묶음과 겹칩니다`);
    end = Math.max(end, g.to);
  });
  return out;
});

// S18 진행 범위 + 단계 카드
add("s18", "진행 범위 + 단계 카드", "도식형", {
  ...H,
  progress: obj({ done: str(9, "끝난 범위 끝에 붙는 깃발. 예: 여기까지 완료"), next: str(6, "아직인 범위에 붙는 글. 예: 다음 단계") }, ["next"], "카드 위 진행선. state가 next가 아닌 카드까지를 끝난 범위로 그린다"),
  cards: arr(obj({
    icon: ICON,
    title: str(6, "카드 제목"),
    desc: str(8, "제목 아래 한 줄"),
    state: STATE,
    items: arr(obj({ title: str(9, "이름"), desc: str(10, "설명") }, ["desc"]), 2, 4, "카드 안 항목"),
    link: str(5, "다음 카드로 가는 연결의 이름. 마지막 카드에는 쓰지 않는다", 2),
  }, ["link"]), 3, 4, "왼쪽에서 오른쪽으로 놓이는 카드. next 카드는 끝에 둔다"),
  metrics: arr(metric(3, 2, 6, 9), 3, 4, "아래쪽 수치 카드"),
  ...FOOT,
}, ["eyebrow", "subtitle", "progress", "footer"], (c) => {
  const s = new S(), N = c.cards.length, gap = 112, C = cols(N, gap), top = c.progress ? 240 : 190, bot = 614, H = bot - top, ay = top + H / 2;
  head(s, c);
  c.cards.forEach((v, i) => {
    const { x, w } = C[i], L = LOOK[v.state], ih = rowsH(v.items.length, H - 142, 10, 72);
    s.el(x, top, w, H, L.card, `<div style="padding:22px 22px 20px;height:100%;display:flex;flex-direction:column">
      <div style="display:flex;align-items:center;gap:14px">${ic(v.icon, 50, v.state === "next" ? "s2" : "")}<div><div style="font-size:26px;font-weight:800;letter-spacing:-0.02em;line-height:1.15;white-space:nowrap">${tx(v.title)}</div><div style="font-size:19px;font-weight:600;margin-top:3px;white-space:nowrap;${L.sub}">${tx(v.desc)}</div></div></div>
      <div style="height:1.5px;background:currentColor;opacity:.18;margin:16px 0 14px;flex:none"></div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:10px">${v.items.map((t) => row(L.row, ih, t.title, t.desc, L.sub)).join("")}</div></div>`);
    if (i < N - 1) {
      const gx = x + w + gap / 2;
      s.arrow([[x + w + 10, ay], [C[i + 1].x - 12, ay]], c.cards[i + 1].state === "next" ? "mute" : "wire");
      if (v.link) s.txt(gx - 56, ay + 14, 112, tx(v.link), "text-align:center;font-size:19px;font-weight:800;color:var(--a1);line-height:1.25");
    }
  });
  if (c.progress) {
    const cx = C.map((k) => k.x + k.w / 2), last = c.cards.map((v) => v.state !== "next").lastIndexOf(true), Y = 206;
    if (last >= 0) {
      const bx = last < N - 1 ? C[last].x + C[last].w + gap / 2 : cx[last];
      s.el(cx[0], Y - 2, Math.max(4, bx - cx[0]), 4, "", "", "background:var(--grad);border-radius:2px;z-index:2");
      if (last < N - 1) {
        s.el(bx, Y - 1, cx[N - 1] - bx, 0, "", "", "border-top:3px dashed var(--ghost-bd);z-index:2");
      }
      cx.forEach((x, i) => (i === N - 1 && last < N - 1 && c.progress.next) || s.el(x - 12, Y - 12, 24, 24, "", "", i <= last ? "border-radius:50%;background:var(--card);border:5px solid var(--a1);z-index:4" : "border-radius:50%;background:var(--bg);border:3px dashed var(--ghost-bd);z-index:4"));
      if (last < N - 1 && c.progress.next) s.pill(cx[N - 1], Y, tx(c.progress.next), "", "color:var(--sub);background:var(--bg);border:2px dashed var(--ghost-bd);box-shadow:none;font-size:19px");
      s.pill(bx, Y, tx(c.progress.done), "", "background:var(--grad);color:var(--g-ink);border-color:transparent;font-weight:800");
    }
  }
  const M = cols(c.metrics.length, 24);
  c.metrics.forEach((m, i) => s.el(M[i].x, 642, M[i].w, 134, "card", big(m, 18, 25, 26)));
  if (c.footer) foot(s, c.footer);
  return s;
}, (c) => oneKey(c.cards, "cards"));

// S19 단계 카드 + 용어 풀이
add("s19", "단계 카드 + 용어 풀이", "도식형", {
  ...H,
  cards: arr(obj({
    tag: str(8, "카드 위 작은 글. 'STEP 1 · '는 자동으로 붙는다. 예: 현장"),
    title: str(9, "카드 제목. 하는 일을 쉬운 말로"),
    desc: str(12, "제목 아래 한 줄"),
    state: STATE,
    rows: arr(obj({ title: str(7, "이름"), desc: str(8, "설명"), value: str(3, "오른쪽 큰 숫자. 예: 3대") }, ["desc", "value"]), 2, 4, "카드 안 항목"),
    link: obj({ name: str(5, "연결 이름"), desc: str(5, "연결 설명. 예: 3종") }, ["desc"], "다음 카드로 가는 연결. 마지막 카드에는 쓰지 않는다"),
  }, ["tag", "link"]), 3, 4, "왼쪽에서 오른쪽으로 놓이는 카드. next 카드는 끝에 둔다"),
  metrics: arr(obj({ value: str(3, "큰 숫자"), unit: str(2, "단위"), label: str(8, "숫자가 뜻하는 것"), desc: str(9, "덧붙이는 설명") }, ["unit", "desc"]), 2, 3, "왼쪽 아래 수치"),
  glossary: obj({
    title: str(8, "용어 풀이 제목. 예: 용어 풀이"),
    terms: arr(obj({ term: str(11, "용어"), desc: str(13, "쉬운 말 풀이") }), 2, 6, "그림에 나온 기술 용어와 풀이"),
  }, ["title"], "오른쪽 아래 용어 풀이"),
}, ["eyebrow", "subtitle"], (c) => {
  const s = new S(), N = c.cards.length, gap = 104, C = cols(N, gap), top = 186, bot = 576, H = bot - top, ay = top + H / 2;
  head(s, c);
  c.cards.forEach((v, i) => {
    const { x, w } = C[i], L = LOOK[v.state], ih = rowsH(v.rows.length, H - 146, 9, 70);
    const eb = `STEP ${i + 1}${v.tag ? ` · ${tx(v.tag)}` : ""}`;
    s.el(x, top, w, H, L.card, `<div style="padding:20px 18px 18px;height:100%;display:flex;flex-direction:column">
      <div style="font-size:18px;font-weight:800;letter-spacing:.04em;font-family:var(--font-eb);white-space:nowrap;${v.state === "key" ? "opacity:.8" : v.state === "next" ? "color:var(--mute)" : "color:var(--a1)"}">${eb}</div>
      <div style="font-size:28px;font-weight:800;letter-spacing:-0.025em;line-height:1.2;margin-top:4px;white-space:nowrap">${tx(v.title)}</div>
      <div style="font-size:20px;font-weight:600;margin-top:4px;white-space:nowrap;${L.sub}">${tx(v.desc)}</div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;gap:9px;margin-top:12px">${v.rows.map((t) => row(L.row, ih, t.title, t.desc, L.sub, t.value ? `<div style="font-size:28px;font-weight:800;letter-spacing:-0.02em;white-space:nowrap;${v.state === "done" ? "color:var(--a1)" : ""}">${tx(t.value)}</div>` : "")).join("")}</div></div>`);
    if (i < N - 1) {
      const gx = x + w + gap / 2;
      s.arrow([[x + w + 10, ay], [C[i + 1].x - 12, ay]], c.cards[i + 1].state === "next" ? "mute" : "wire");
      if (v.link) {
        s.txt(gx - 52, ay - 40, 104, tx(v.link.name), "text-align:center;font-size:20px;font-weight:800;white-space:nowrap");
        if (v.link.desc) s.txt(gx - 52, ay + 14, 104, tx(v.link.desc), "text-align:center;font-size:18px;font-weight:700;color:var(--a1);white-space:nowrap");
      }
    }
  });
  const MW = 660, M = cols(c.metrics.length, 0, 56, MW);
  s.el(56, 602, MW, 190, "card");
  c.metrics.forEach((m, i) => {
    if (i) s.el(M[i].x, 640, 0, 114, "rule", "", "width:1.5px");
    s.el(M[i].x, 602, M[i].w, 190, "t", `<div style="padding:0 22px;height:100%;display:flex;flex-direction:column;justify-content:center"><div style="white-space:nowrap"><span class="big" style="font-size:46px">${tx(m.value)}</span><span style="font-size:22px;font-weight:800;color:var(--a1)"> ${tx(m.unit || "")}</span></div><div style="font-size:20px;font-weight:800;margin-top:12px;white-space:nowrap">${tx(m.label)}</div>${m.desc ? `<div class="t2" style="font-size:18px;margin-top:3px;white-space:nowrap">${tx(m.desc)}</div>` : ""}</div>`);
  });
  const g = c.glossary, G = cols(3, 24, 740 + 24, 804 - 48);
  s.el(740, 602, 804, 190, "card");
  s.txt(764, 618, 600, tx(g.title || "용어 풀이"), "font-size:22px;font-weight:800");
  g.terms.forEach((t, i) => s.el(G[i % 3].x, 660 + Math.floor(i / 3) * 62, G[i % 3].w, 0, "t", `<div style="font-size:20px;font-weight:800;color:var(--a1);white-space:nowrap">${tx(t.term)}</div><div class="t2" style="font-size:18px;margin-top:2px;white-space:nowrap">${tx(t.desc)}</div>`));
  return s;
}, (c) => oneKey(c.cards, "cards"));

// S20 구역 토폴로지 + 예시 흐름
add("s20", "구역 토폴로지 + 예시 흐름", "도식형", {
  ...H,
  zones: arr(obj({
    label: str(9, "구역 위 작은 글. 예: FIELD, 1구역"),
    title: str(10, "구역 이름"),
    metric: str(6, "구역 오른쪽 위 꼬리표. 예: 7대"),
    next: flag("true면 아직인 구역(점선). 마지막 구역에만 쓴다"),
    nodes: arr(obj({ title: str(10, "이름"), desc: str(13, "설명"), key: flag("true면 진한 색으로 강조한다. 쪽 전체에서 한 상자만") }, ["desc", "key"]), 1, 4, "구역 안 상자. 위에서 아래로 놓인다"),
    note: str(15, "구역 아래 풀이 한 줄. **강조** 표기 가능"),
  }, ["label", "metric", "next", "note"]), 3, 4, "왼쪽에서 오른쪽으로 놓이는 구역. 이웃한 구역의 상자끼리 선으로 잇는다"),
  journey: obj({
    title: str(6, "띠 이름. 예: 값의 변화", 2),
    steps: arr(obj({ value: str(10, "보기 값"), desc: str(12, "설명"), key: flag("true면 강조") }, ["key"]), 3, 5, "예시 하나가 바뀌는 차례"),
  }, [], "아래쪽 띠: 예시 하나가 구역을 지나며 바뀌는 모습"),
}, ["eyebrow", "subtitle", "journey"], (c) => {
  const s = new S(), Z = c.zones, N = Z.length, gap = 40, C = cols(N, gap), top = 178, hasNote = Z.some((z) => z.note);
  const bot = (c.journey ? 674 : 808) - (hasNote ? 66 : 0);
  head(s, c);
  const ys = Z.map((z, i) => {
    const { x, w } = C[i], n = z.nodes.length, ih = rowsH(n, bot - top - 104, 14, 84), y0 = top + 88 + (bot - top - 104 - (n * ih + (n - 1) * 14)) / 2;
    s.el(x, top, w, bot - top, z.next ? "ghost" : `zone${i % 2 ? " z2" : ""}`);
    s.txt(x + 20, top + 16, w - 40, tx(z.label || ""), `font-size:18px;font-weight:800;letter-spacing:.08em;font-family:var(--font-eb);color:${z.next ? "var(--mute)" : "var(--a1)"};white-space:nowrap`);
    s.txt(x + 20, top + 40, w - 40, tx(z.title), `font-size:24px;font-weight:800;letter-spacing:-0.02em;white-space:nowrap${z.next ? ";color:var(--sub)" : ""}`);
    if (z.metric) s.el(x + w - 16, top + 14, 0, 0, "t", `<span class="chip" style="position:absolute;right:0;top:0">${tx(z.metric)}</span>`);
    return z.nodes.map((v, j) => {
      const y = Math.round(y0 + j * (ih + 14));
      s.el(x + 20, y, w - 40, ih, `n ${z.next ? "x" : v.key ? "g" : ""}`, `<div style="text-align:left;width:100%;padding:0 6px"><b style="font-size:22px;white-space:nowrap">${tx(v.title)}</b>${v.desc ? `<br><span style="font-size:19px;white-space:nowrap">${tx(v.desc)}</span>` : ""}</div>`);
      return y + ih / 2;
    });
  });
  Z.forEach((z, i) => { if (z.note) s.el(C[i].x, bot + 12, C[i].w, 54, "card", `<div style="display:flex;align-items:center;height:100%;padding:0 16px;font-size:19px;font-weight:600;color:var(--sub)"><div style="white-space:nowrap">${tx(z.note)}</div></div>`); });
  // 이웃 구역 잇기: 같은 개수·같은 높이면 곧게, 아니면 사이 세로줄로 모았다가 나눈다.
  for (let i = 0; i < N - 1; i++) {
    const A = ys[i], B = ys[i + 1], ax = C[i].x + C[i].w - 20 + 4, bx = C[i + 1].x + 20 - 8, gx = C[i].x + C[i].w + gap / 2, cls = Z[i + 1].next ? "mute" : "wire";
    if (A.length === B.length && A.every((y, k) => Math.abs(y - B[k]) < 1)) { A.forEach((y) => s.arrow([[ax, y], [bx, y]], cls)); continue; }
    const yc = Math.round((Math.min(...A, ...B) + Math.max(...A, ...B)) / 2);
    A.forEach((y) => s.arrow(Math.abs(y - yc) < 1 ? [[ax, y], [gx, y]] : [[ax, y], [gx, y], [gx, yc]], cls, { head: false }));
    B.forEach((y) => s.arrow(Math.abs(y - yc) < 1 ? [[gx, y], [bx, y]] : [[gx, yc], [gx, y], [bx, y]], cls));
  }
  if (c.journey) {
    const J = c.journey, K = J.steps.length, x0 = 290, sw = (1530 - x0) / K, Y = 728;
    s.el(56, 690, 1488, 118, "zone");
    s.txt(84, 749 - (J.title.includes("\n") || emW(J.title) > 6 ? 29 : 15), 190, tx(J.title), "font-size:22px;font-weight:800;line-height:1.3");
    const half = J.steps.map((v) => (emW(v.value) * 20.5 + 32) / 2);
    J.steps.forEach((v, i) => {
      const cx = Math.round(x0 + (i + 0.5) * sw);
      s.pill(cx, Y, tx(v.value), "", v.key ? "background:var(--grad);color:var(--g-ink);border-color:transparent;font-weight:800" : "font-weight:800");
      s.txt(cx - sw / 2, Y + 30, sw, tx(v.desc), "text-align:center;font-size:19px;font-weight:600;color:var(--sub);white-space:nowrap");
      if (i < K - 1) {
        const a = cx + half[i] + 8, b = Math.round(x0 + (i + 1.5) * sw) - half[i + 1] - 12;
        if (b - a > 14) s.arrow([[a, Y], [b, Y]], "mute");
      }
    });
  }
  return s;
}, (c) => {
  const out = oneKey(c.zones.flatMap((z) => z.nodes), "zones[].nodes", (v) => v.key);
  c.zones.forEach((z, i) => { if (z.next && i < c.zones.length - 1) out.push(`zones[${i + 1}].next: 아직인 구역은 마지막에만 둘 수 있습니다`); });
  return out;
});

// ───────────── 보고형: 두 줄 결론 제목 아래 도식과 설명 카드
const H2 = { eyebrow: H.eyebrow, title: str(30, "결론 제목. 이 쪽이 말하는 한 문장을 그대로 쓴다. **강조** 표기 가능", 2) };
const TODO_FLAG = flag("true면 자료에 없어서 이용자가 나중에 채울 자리다. 점선 칸에 '입력 필요'를 붙여 그린다. 글에는 무엇을 채울지 쓴다");
const TODO = (w, desc) => obj({ text: str(w, desc), todo: TODO_FLAG }, ["todo"]);
const ABC = "ABC";
const head2 = (s, c) => s.head(tx(c.eyebrow || ""), tx(c.title), "");
const badge = (d, t) => `<div class="round" style="position:static;width:${d}px;height:${d}px;font-size:${Math.round(d * 0.56)}px;font-weight:800;flex:none">${t}</div>`;
const todoTag = `<b style="font-weight:800;color:var(--sub)">입력 필요</b>&nbsp; `;
const todoBox = (s, x, y, w, h, t, fs = 20) => s.el(x, y, w, h, t.todo ? "ghost" : "card", `<div style="display:flex;align-items:center;height:100%;padding:0 18px;font-size:${fs}px"><div style="white-space:nowrap">${t.todo ? todoTag : ""}<span style="${t.todo ? "color:var(--sub);opacity:.8" : "font-weight:700"}">${tx(t.text)}</span></div></div>`, "border-radius:calc(var(--r)*.6)");
// 이웃한 두 단계의 상자를 잇는다. A, B는 { ys: 상자 가운데 높이들, l, r: 왼쪽·오른쪽 끝 }. 개수와 높이가 같으면 곧게, 아니면 사이 세로줄에 모았다가 나눈다.
const fan = (s, A, B, cls = "wire") => {
  const ax = A.r + 4, bx = B.l - 8, gx = Math.round((A.r + B.l) / 2);
  if (A.ys.length === B.ys.length && A.ys.every((y, k) => Math.abs(y - B.ys[k]) < 1)) return A.ys.forEach((y) => s.arrow([[ax, y], [bx, y]], cls));
  const all = [...A.ys, ...B.ys], yc = Math.round((Math.min(...all) + Math.max(...all)) / 2);
  A.ys.forEach((y) => s.arrow(Math.abs(y - yc) < 1 ? [[ax, y], [gx, y]] : [[ax, y], [gx, y], [gx, yc]], cls, { head: false }));
  B.ys.forEach((y) => s.arrow(Math.abs(y - yc) < 1 ? [[gx, y], [bx, y]] : [[gx, yc], [gx, y], [bx, y]], cls));
};

// S21 흐름도 + 표식 설명
add("s21", "흐름도 + 표식 설명", "보고형", {
  ...H2,
  stats: arr(obj({ value: str(5, "큰 숫자. 예: 7종"), label: str(8, "숫자가 뜻하는 것"), stage: int(1, 6, "몇 번째 단계 위에 놓을지") }), 1, 3, "도식 위에 놓는 숫자"),
  stages: arr(obj({
    title: str(9, "묶음 이름. 쓰면 상자들을 이름 붙은 큰 상자 하나에 담는다"),
    items: arr(str(7, "상자 이름"), 1, 4, "이 단계의 상자. 위에서 아래로 놓인다"),
    key: flag("true면 진한 색으로 강조한다"),
    round: flag("true면 원으로 그린다. 상자가 하나이고 여러 곳을 잇는 중심(중계)일 때만 쓴다"),
    note: str(11, "단계 아래 작은 설명. 예: 통신 방식"),
  }, ["title", "key", "round", "note"]), 3, 6, "왼쪽에서 오른쪽으로 흐르는 단계. 이웃한 단계의 상자끼리 선으로 잇는다"),
  marks: arr(obj({
    title: str(13, "표식 이름"),
    desc: str(20, "표식 설명", 2),
    from: int(1, 6, "도식에서 이 표식이 가리키는 첫 단계 번호"),
    to: int(1, 6, "도식에서 이 표식이 가리키는 끝 단계 번호"),
  }, ["from", "to"]), 2, 3, "아래 설명 카드. A, B, C가 차례로 붙는다. from과 to를 쓰면 도식 위 그 구간에도 같은 글자를 단다"),
  back: str(20, "마지막 단계에서 첫 단계로 돌아오는 점선의 이름. 예: 되먹임 제어"),
  footnote: str(60, "쪽 맨 아래 작은 글. 기준 날짜나 단서"),
}, ["eyebrow", "stats", "back", "footnote"], (c) => {
  const s = new S(), st = c.stages, N = st.length, gap = 46, T = 300, B = 548, MID = (T + B) / 2;
  const wt = st.map((v) => (v.title ? 1.4 : 1)), unit = (1488 - gap * (N - 1)) / wt.reduce((a, b) => a + b, 0);
  let px = 56;
  const C = st.map((v, i) => { const k = { x: Math.round(px), w: Math.round(unit * wt[i]) }; px += unit * wt[i] + gap; return k; });
  head2(s, c);
  (c.stats || []).forEach((m) => s.txt(C[Math.min(m.stage, N) - 1].x + 6, 204, 420, `<span class="big" style="font-size:36px">${tx(m.value)}</span><span style="font-size:20px;font-weight:700;color:var(--sub)">&nbsp; ${tx(m.label)}</span>`, "white-space:nowrap"));
  const P = st.map((v, i) => {
    const { x, w } = C[i], n = v.items.length;
    if (v.title) {
      const ih = rowsH(n, B - T - 76, 10, 58);
      s.el(x, T, w, B - T, v.key ? "hero" : "card", `<div style="padding:14px 16px;height:100%;display:flex;flex-direction:column"><div style="font-size:24px;font-weight:800;text-align:center;white-space:nowrap">${tx(v.title)}</div><div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:10px;margin-top:8px">${v.items.map((t) => `<div class="${v.key ? "glass" : "n tt"}" style="position:static;height:${ih}px;display:flex;align-items:center;justify-content:center;box-shadow:none;flex:none"><div style="font-size:21px;font-weight:700;white-space:nowrap">${tx(t)}</div></div>`).join("")}</div></div>`);
      return { ys: [MID], l: x, r: x + w };
    }
    if (v.round && n === 1) {
      const d = Math.min(w, 176), l = Math.round(x + (w - d) / 2);
      s.el(l, MID - d / 2, d, d, `n ${v.key ? "g" : ""}`, `<b style="font-size:24px">${tx(v.items[0])}</b>`, "border-radius:50%");
      return { ys: [MID], l, r: l + d };
    }
    const ih = n === 1 ? 124 : rowsH(n, B - T, 16, 84), y0 = T + (B - T - (n * ih + (n - 1) * 16)) / 2;
    return { l: x, r: x + w, ys: v.items.map((t, j) => { const y = Math.round(y0 + j * (ih + 16)); s.el(x, y, w, ih, `n ${v.key ? "g" : ""}`, `<b style="font-size:23px;white-space:nowrap">${tx(t)}</b>`); return y + ih / 2; }) };
  });
  for (let i = 0; i < N - 1; i++) fan(s, P[i], P[i + 1]);
  st.forEach((v, i) => { if (v.note) s.txt(C[i].x - gap / 2, 560, C[i].w + gap, tx(v.note), "text-align:center;font-size:19px;font-weight:600;color:var(--sub);white-space:nowrap"); });
  c.marks.forEach((m, k) => {
    if (m.from == null) return;
    const a = C[Math.min(m.from, N) - 1], b = C[Math.min(Math.max(m.to == null ? m.from : m.to, m.from), N) - 1], x1 = a.x + 6, x2 = b.x + b.w - 6, lw = Math.round(emW(m.title) * 20 + 40), lx = Math.round((x1 + x2 - lw) / 2);
    s.el(x1, 282, x2 - x1, 0, "", "", "height:2px;background:var(--a1);z-index:3");
    s.el(x1, 282, 2, 10, "", "", "background:var(--a1);z-index:3");
    s.el(x2 - 2, 282, 2, 10, "", "", "background:var(--a1);z-index:3");
    s.el(lx, 248, 28, 28, "round", `<b style="font-size:16px">${ABC[k]}</b>`);
    s.txt(lx + 36, 249, lw, tx(m.title), "font-size:20px;font-weight:800;color:var(--a1);white-space:nowrap");
  });
  if (c.back) {
    const f = P[0], l = P[N - 1], fy = f.ys[f.ys.length - 1], ly = l.ys[Math.floor((l.ys.length - 1) / 2)];
    s.arrow([[l.r + 4, ly], [1574, ly], [1574, 606], [26, 606], [26, fy], [f.l - 8, fy]], "ctl", { r: 14 });
    s.pill(800, 606, tx(c.back), "o");
  }
  const M = cols(c.marks.length, 30);
  c.marks.forEach((m, k) => s.el(M[k].x, 638, M[k].w, 164, "card", `<div style="padding:22px 24px"><div style="display:flex;align-items:center;gap:12px">${badge(34, ABC[k])}<div style="font-size:27px;font-weight:800;letter-spacing:-0.02em;white-space:nowrap">${tx(m.title)}</div></div><div class="t2" style="font-size:21px;margin-top:12px;line-height:1.45">${tx(m.desc)}</div></div>`));
  if (c.footnote) s.txt(56, 822, 1488, tx(c.footnote), "font-size:18px;font-weight:500;color:var(--mute);white-space:nowrap");
  return s;
}, (c) => {
  const N = c.stages.length, out = [];
  c.stages.forEach((v, i) => { if (v.round && (v.items.length > 1 || v.title)) out.push(`stages[${i + 1}].round: 원은 상자가 하나이고 묶음 이름(title)이 없을 때만 쓸 수 있습니다`); });
  c.marks.forEach((m, i) => { if (m.from != null && (m.from > N || (m.to != null && (m.to < m.from || m.to > N)))) out.push(`marks[${i + 1}]: from은 to보다 작거나 같고, 둘 다 단계 수(${N}) 이하여야 합니다`); });
  (c.stats || []).forEach((m, i) => { if (m.stage > N) out.push(`stats[${i + 1}].stage: 단계 수(${N}) 이하여야 합니다`); });
  return out;
});

// S22 전후 흐름 + 고민 카드
add("s22", "전후 흐름 + 고민 카드", "보고형", {
  ...H2,
  before: obj({ title: str(8, "칸 이름. 예: 이전"), desc: str(19, "설명", 2), steps: arr(str(7, "단계 이름"), 1, 5, "이전 흐름의 단계") }, [], "위 칸: 이전 모습. 흐리게 그린다"),
  after: obj({
    title: str(8, "칸 이름. 예: 지금"),
    desc: str(19, "설명", 2),
    steps: arr(str(7, "단계 이름"), 2, 5, "지금 흐름의 단계"),
    keep: int(0, 4, "앞에서 몇 단계가 이전과 같은지. 그 단계는 흰 상자, 나머지는 강조 상자로 그린다"),
    keepLabel: str(10, "이어 온 단계 아래 글. 예: 기존 역량"),
    newLabel: str(14, "새 단계 아래 글. 예: 새로 넓힌 범위"),
  }, ["keep", "keepLabel", "newLabel"], "아래 칸: 지금 모습"),
  points: obj({
    title: str(20, "카드 위 작은 제목. 예: 이 과정에서 고민한 것"),
    cards: arr(obj({ title: str(14, "카드 제목"), desc: str(20, "설명", 2), chip: str(13, "카드 아래 꼬리표. 예: 핵심 숫자") }, ["chip"]), 2, 3, "번호 카드. 번호는 자동으로 붙는다"),
  }, ["title"], "아래쪽 번호 카드"),
  ...MSG,
}, ["eyebrow", "message"], (c) => {
  const s = new S(), b = c.before, a = c.after, X = (j) => 524 + j * 204, keep = Math.min(a.keep || 0, a.steps.length);
  head2(s, c);
  const band = (y, h, v, hl) => {
    s.el(56, y, 1488, h, "card", "", hl ? "border:2.5px solid var(--a1)" : "box-shadow:none");
    s.txt(84, y + 18, 410, `<div style="font-size:28px;font-weight:800;letter-spacing:-0.02em;color:${hl ? "var(--a1)" : "var(--sub)"}">${tx(v.title)}</div><div class="t2" style="font-size:20px;margin-top:6px;line-height:1.42">${tx(v.desc)}</div>`);
  };
  band(206, 124, b, false);
  band(346, 174, a, true);
  b.steps.forEach((t, j) => { s.el(X(j), 232, 180, 72, "n", `<b style="font-size:22px;color:var(--sub)">${tx(t)}</b>`, "box-shadow:none"); if (j < b.steps.length - 1) s.arrow([[X(j) + 184, 268], [X(j + 1) - 7, 268]], "mute"); });
  a.steps.forEach((t, j) => { s.n(X(j), 374, 180, 78, tx(t), "", j < keep ? "" : "g", { fs: 22 }); if (j < a.steps.length - 1) s.arrow([[X(j) + 184, 413], [X(j + 1) - 7, 413]]); });
  if (keep) s.arrow([[X(0) + 90, 308], [X(0) + 90, 370]], "dotl");
  const under = (j0, j1, label, hl) => {
    if (!label || j1 < j0) return;
    const x1 = X(j0), x2 = X(j1) + 180;
    if (hl) { s.el(x1, 464, x2 - x1, 0, "", "", "height:2px;background:var(--a1);z-index:3"); s.el(x1, 456, 2, 10, "", "", "background:var(--a1);z-index:3"); s.el(x2 - 2, 456, 2, 10, "", "", "background:var(--a1);z-index:3"); }
    s.txt(x1 - 40, 472, x2 - x1 + 80, tx(label), `text-align:center;font-size:19px;font-weight:${hl ? 800 : 600};color:${hl ? "var(--a1)" : "var(--sub)"};white-space:nowrap`);
  };
  under(0, keep - 1, a.keepLabel, false);
  under(keep, a.steps.length - 1, a.newLabel, true);
  const p = c.points, M = cols(p.cards.length, 24);
  if (p.title) s.txt(56, 536, 1200, tx(p.title), "font-size:22px;font-weight:800;white-space:nowrap");
  p.cards.forEach((v, i) => s.el(M[i].x, 574, M[i].w, 190, "card", `<div style="padding:20px 24px"><div style="display:flex;align-items:center;gap:12px">${badge(34, i + 1)}<div style="font-size:27px;font-weight:800;letter-spacing:-0.02em;white-space:nowrap">${tx(v.title)}</div></div><div class="t2" style="font-size:21px;margin-top:8px;line-height:1.42">${tx(v.desc)}</div>${v.chip ? `<div style="position:absolute;left:24px;bottom:16px"><span class="chip">${tx(v.chip)}</span></div>` : ""}</div>`));
  if (c.message) msgbar(s, 780, c.message);
  return s;
});

// S23 문제 카드 + 사례 칸
const TICKS = {
  uneven: [0.04, 0.1, 0.32, 0.42, 0.66, 0.94],
  gap: [0.05, 0.95],
  burst: [0.08, 0.46, 0.52, 0.58, 0.64, 0.7, 0.76, 0.96],
};
add("s23", "문제 카드 + 사례 칸", "보고형", {
  ...H2,
  chart: obj({
    expect: str(8, "위 줄 이름. 예: 필요한 입력"),
    actual: str(8, "아래 줄 이름. 예: 실제 도착"),
    issues: arr(obj({ title: str(6, "문제 이름"), kind: pick(Object.keys(TICKS), "아래 줄의 모양. uneven=간격이 들쭉날쭉, gap=빈 구간, burst=한꺼번에 몰림") }), 1, 3, "아래 줄에서 짚는 문제. 번호는 자동으로 붙는다"),
    note: str(16, "그림 아래 작은 글. 예: 개념도 (실측 값 아님)"),
  }, ["note"], "왼쪽 위 개념도. 고르게 와야 하는 것(위 줄)과 실제로 온 모양(아래 줄)을 눈금으로 견준다. 시간 간격 문제가 아니면 쓰지 않는다"),
  problems: arr(obj({ title: str(14, "문제 제목"), desc: str(19, "문제 설명", 2) }), 2, 4, "문제 카드. 번호는 자동으로 붙는다"),
  side: obj({
    title: str(14, "오른쪽 칸 제목. 예: 현장에서 겪은 일"),
    cases: arr(obj({ title: str(8, "사례 이름"), desc: str(18, "사례 설명", 2), todo: TODO_FLAG }, ["todo"]), 1, 3, "사례"),
  }, [], "오른쪽 칸: 문제가 실제로 드러난 사례"),
  ...MSG,
}, ["eyebrow", "chart", "message"], (c) => {
  const s = new S(), top = c.chart ? 430 : 206, n = c.problems.length, R = Math.ceil(n / 2), ph = Math.min(190, Math.floor((766 - top - 16 * (R - 1)) / R));
  head2(s, c);
  if (c.chart) {
    const g = c.chart, X0 = 296, W = 660, K = g.issues.length, sw = W / K, tick = (x, y, col) => s.el(Math.round(x), y, 3, 32, "", "", `background:${col};border-radius:1.5px;z-index:3`);
    s.el(56, 206, 930, 208, "card");
    s.txt(82, 232, 210, tx(g.expect), "font-size:21px;font-weight:800;white-space:nowrap");
    s.txt(82, 296, 210, tx(g.actual), "font-size:21px;font-weight:800;white-space:nowrap");
    s.el(X0 - 8, 268, W + 16, 0, "rule", "", "height:1.5px");
    s.el(X0 - 8, 332, W + 16, 0, "rule", "", "height:1.5px");
    for (let i = 0; i < 16; i++) tick(X0 + (i * (W - 3)) / 15, 232, "var(--a1)");
    g.issues.forEach((v, k) => {
      const x = X0 + k * sw, lw = Math.round(emW(v.title) * 20 + 34), lx = Math.round(x + (sw - lw) / 2);
      TICKS[v.kind].forEach((f) => tick(x + f * (sw - 3), 296, "var(--ink)"));
      if (v.kind === "gap") s.el(Math.round(x + sw * 0.12), 296, Math.round(sw * 0.76), 32, "ghost", "", "border-radius:6px;border-width:1.5px");
      s.el(lx, 345, 24, 24, "round", `<b style="font-size:14px">${k + 1}</b>`, "box-shadow:none");
      s.txt(lx + 32, 344, lw, tx(v.title), "font-size:20px;font-weight:800;white-space:nowrap");
    });
    if (g.note) s.txt(82, 380, 400, tx(g.note), "font-size:18px;font-weight:500;color:var(--mute);white-space:nowrap");
  }
  c.problems.forEach((v, i) => s.el(56 + (i % 2) * 473, top + Math.floor(i / 2) * (ph + 16), 457, ph, "card", `<div style="padding:20px 22px"><div style="display:flex;align-items:center;gap:12px">${badge(32, i + 1)}<div style="font-size:25px;font-weight:800;letter-spacing:-0.02em;white-space:nowrap">${tx(v.title)}</div></div><div class="t2" style="font-size:21px;margin-top:10px;line-height:1.42">${tx(v.desc)}</div></div>`));
  const my = Math.round((top + 766) / 2), sd = c.side, k = sd.cases.length, ch = Math.min(150, Math.floor((560 - 82 - 22 - 14 * (k - 1)) / k));
  s.arrow([[996, my], [1038, my]]);
  s.el(1050, 206, 494, 560, "card");
  s.txt(1074, 226, 446, tx(sd.title), "font-size:26px;font-weight:800;letter-spacing:-0.02em;white-space:nowrap");
  sd.cases.forEach((v, i) => s.el(1074, 288 + i * (ch + 14), 446, ch, v.todo ? "ghost" : "n tt", `<div style="text-align:left;width:100%;padding:${v.todo ? "0 18px" : "0 10px"};height:100%;display:flex;flex-direction:column;justify-content:center"><div style="white-space:nowrap"><b style="font-size:24px;font-weight:800">${tx(v.title)}</b>${v.todo ? `<span style="font-size:19px;font-weight:700;color:var(--sub)">&nbsp; 입력 필요</span>` : ""}</div><div style="font-size:21px;font-weight:500;margin-top:6px;line-height:1.42;color:var(--sub);${v.todo ? "opacity:.8" : ""}">${tx(v.desc)}</div></div>`, "border-radius:calc(var(--r)*.6);align-items:stretch"));
  if (c.message) msgbar(s, 780, c.message);
  return s;
});

// S24 목표 카드 + 일정 칸
// 작은 그림. 220×70 칸에 선과 점으로 그린다(k는 배율).
const GLYPH = {
  network: (P, dot, line) => {
    const ring = (cx) => [0, 1, 2, 3, 4].map((i) => { const t = ((-90 + 72 * i) * Math.PI) / 180; return [cx + 40 * Math.cos(t), 37 + 31 * Math.sin(t)]; });
    const A = ring(45), M = ring(175);
    A.forEach((p) => line([[45, 37], p]));
    M.forEach((p, i) => { line([p, M[(i + 1) % 5]]); if (i < 2) line([p, M[(i + 2) % 5]]); });
    line([[98, 37], [122, 37]], "mute", true);
    A.forEach((p) => dot(p)); M.forEach((p) => dot(p)); dot([45, 37], true);
  },
  signal: (P, dot, line) => {
    line([[0, 56], [22, 56], [22, 14], [62, 14], [62, 56], [84, 56]], "wire", false, 2);
    line([[98, 35], [122, 35]], "mute", true);
    line([[134, 35], [146, 14], [170, 56], [194, 14], [212, 44], [220, 35]], "wire", false, 14);
  },
  slice: (P, dot, line, box) => {
    box(78, 2, 72, 66);
    line([[0, 42], [14, 28], [28, 44], [44, 24], [60, 42], [78, 30], [94, 46], [110, 22], [126, 44], [150, 28], [166, 44], [182, 26], [200, 40], [220, 30]], "wire", false, 3);
  },
  growth: (P, dot, line, box) => { [18, 34, 50, 66].forEach((h, i) => box(18 + i * 50, 70 - h, 34, h, i === 3)); },
};
const glyph = (s, x, y, k, kind) => {
  const P = ([a, b]) => [Math.round(x + a * k), Math.round(y + b * k)];
  const dot = (p, fill) => { const [cx, cy] = P(p), d = Math.round((fill ? 20 : 15) * k); s.el(cx - d / 2, cy - d / 2, d, d, "", "", `border-radius:50%;z-index:4;${fill ? "background:var(--a1)" : "background:var(--card);border:2.5px solid var(--a1)"}`); };
  const line = (pts, cls = "wire", head = false, r = 0) => s.arrow(pts.map(P), cls, { head, r: r * k });
  const box = (a, b, w, h, on) => { const [l, t] = P([a, b]); s.el(l, t, Math.round(w * k), Math.round(h * k), "", "", `z-index:2;border-radius:4px;${on ? "background:var(--a1)" : "background:var(--tint);border:2px solid var(--a1)"}`); };
  GLYPH[kind](P, dot, line, box);
};
add("s24", "목표 카드 + 일정 칸", "보고형", {
  ...H2,
  goals: arr(obj({
    title: str(22, "목표 이름"),
    desc: str(20, "목표 설명", 2),
    now: str(16, "지금 수준. 예: 지금은 손으로 정리"),
    target: TODO(24, "목표 수치와 시점"),
    pic: pick(Object.keys(GLYPH), "작은 그림. network=한 곳에 모인 모양에서 서로 이어진 모양으로, signal=켜고 끄는 신호에서 연속 값으로, slice=긴 기록에서 한 구간 잘라 내기, growth=커지는 막대"),
    picLabel: str(10, "그림 아래 글"),
  }, ["now", "target", "pic", "picLabel"]), 2, 3, "목표 카드. 번호는 자동으로 붙는다. 3개면 첫 목표를 왼쪽에 크게 그린다"),
  plans: arr(obj({ label: str(6, "칸 이름. 예: 상반기"), text: str(26, "일정이나 할 일"), todo: TODO_FLAG }, ["todo"]), 1, 2, "목표 아래 일정 칸"),
  ask: TODO(50, "맨 아래 띠. 듣는 사람에게 요청할 것이나 맺는 말"),
}, ["eyebrow", "plans", "ask"], (c) => {
  const s = new S(), G = c.goals, three = G.length === 3, T = 206, Bm = c.plans ? 684 : c.ask ? 760 : 820;
  head2(s, c);
  const bigCard = (v, i, x, w) => {
    const h = Bm - T;
    s.el(x, T, w, h, "card", `<div style="padding:24px 28px"><div style="display:flex;align-items:center;gap:14px">${badge(38, i + 1)}<div style="font-size:28px;font-weight:800;letter-spacing:-0.02em;white-space:nowrap">${tx(v.title)}</div></div><div class="t2" style="font-size:22px;margin-top:14px;line-height:1.42">${tx(v.desc)}</div></div>`, i === 0 && three ? "border:2.5px solid var(--a1)" : "");
    if (v.pic) {
      const py = T + 168, phh = h - 168 - (v.target ? 132 : 82), k = Math.min(1.5, (phh - 50) / 70), gw = 220 * k;
      s.el(x + 28, py, w - 56, phh, "", "", "background:var(--q);border-radius:calc(var(--r)*.6);z-index:2");
      glyph(s, x + (w - gw) / 2, py + (phh - 70 * k - (v.picLabel ? 34 : 0)) / 2, k, v.pic);
      if (v.picLabel) s.txt(x + 28, py + phh - 40, w - 56, tx(v.picLabel), "text-align:center;font-size:20px;font-weight:700;color:var(--sub);white-space:nowrap");
    }
    if (v.now) s.el(x + 28, T + h - (v.target ? 112 : 62), 0, 0, "t", `<span class="chip">${tx(v.now)}</span>`, "width:auto");
    if (v.target) todoBox(s, x + 28, T + h - 64, w - 56, 42, v.target);
  };
  const smallCard = (v, i, x, y, w, h) => {
    s.el(x, y, w, h, "card", `<div style="padding:18px 24px"><div style="display:flex;align-items:center;gap:12px">${badge(34, i + 1)}<div style="font-size:26px;font-weight:800;letter-spacing:-0.02em;white-space:nowrap">${tx(v.title)}</div></div><div class="t2" style="font-size:20px;margin-top:10px;line-height:1.42">${tx(v.desc)}</div></div>`);
    if (v.pic) {
      glyph(s, x + w - 254, y + 66, 1, v.pic);
      if (v.picLabel) s.txt(x + w - 274, y + 142, 260, tx(v.picLabel), "text-align:center;font-size:19px;font-weight:700;color:var(--sub);white-space:nowrap");
    }
    if (v.now) s.el(x + 24, y + 134, 0, 0, "t", `<span class="chip">${tx(v.now)}</span>`, "width:auto");
    if (v.target) todoBox(s, x + 24, y + h - 50, w - 48, 36, v.target, 19);
  };
  if (three) {
    const sh = Math.floor((Bm - T - 20) / 2);
    bigCard(G[0], 0, 56, 760);
    smallCard(G[1], 1, 840, T, 704, sh);
    smallCard(G[2], 2, 840, Bm - sh, 704, sh);
  } else G.forEach((v, i) => bigCard(v, i, 56 + i * 756, 732));
  if (c.plans) {
    const M = cols(c.plans.length, 16);
    c.plans.forEach((v, i) => s.el(M[i].x, 702, M[i].w, 62, v.todo ? "ghost" : "card", `<div style="display:flex;align-items:center;height:100%;padding:0 20px;font-size:21px"><div style="white-space:nowrap">${v.todo ? todoTag : ""}<b style="font-weight:800">${tx(v.label)}</b>&nbsp; <span style="color:var(--sub)">${tx(v.text)}</span></div></div>`, "border-radius:calc(var(--r)*.6)"));
  }
  if (c.ask) { if (c.ask.todo) todoBox(s, 56, 780, 1488, 56, c.ask, 21); else msgbar(s, 778, c.ask.text); }
  return s;
});

module.exports = { LAYOUTS };
