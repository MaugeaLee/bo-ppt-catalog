// 카탈로그와 만든 덱을 브라우저에서 보기 위한 정적 서버. 의존성 없음.
//   /        → catalog/ (카탈로그)
//   /out/    → out/ (build_deck.js로 만든 덱)
//   node scripts/serve.js            → http://localhost:4173
//   PORT=8080 node scripts/serve.js  → 포트 변경
//   HOST=0.0.0.0 node scripts/serve.js → 같은 네트워크의 다른 기기에서도 접속
// 저장소 최상위의 .env 파일에 HOST, PORT를 적어 두어도 된다. 명령줄에서 준 값이 .env보다 먼저다.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', 'catalog');
const OUT = path.resolve(__dirname, '..', 'out');
// .env 파일(이름=값, 한 줄에 하나, #은 주석)을 읽는다. 없으면 넘어간다.
const ENV = {};
try {
  for (const line of fs.readFileSync(path.resolve(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_]\w*)\s*=\s*(.*?)\s*$/);
    if (m) ENV[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
} catch (e) { if (e.code !== 'ENOENT') throw e; }
const PORT = Number(process.env.PORT || ENV.PORT) || 4173;
const HOST = process.env.HOST || ENV.HOST || 'localhost';
fs.mkdirSync(OUT, { recursive: true });

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'text/plain; charset=utf-8' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  let rel;
  try {
    rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    return send(res, 400, '잘못된 주소');
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, '지원하지 않는 요청');
  // /out/ 아래는 out 폴더, 나머지는 catalog 폴더에서 찾는다. 두 폴더 밖은 내주지 않는다.
  const inOut = rel === '/out' || rel.startsWith('/out/');
  const base = inOut ? OUT : ROOT;
  let file = path.resolve(base, '.' + (inOut ? rel.slice(4) : rel));
  if (file !== base && !file.startsWith(base + path.sep)) return send(res, 403, '접근 불가');

  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) {
      // 상대 경로 링크가 깨지지 않도록 폴더 주소는 /로 끝나게 한다.
      if (!rel.endsWith('/')) {
        res.writeHead(301, { Location: rel + '/' });
        return res.end();
      }
      const dir = file;
      file = path.join(dir, 'index.html');
      // out 폴더 맨 위에는 index.html이 없으므로 만든 덱 목록을 보여 준다.
      if (dir === OUT) {
        const decks = fs.readdirSync(OUT).filter((d) => fs.existsSync(path.join(OUT, d, 'index.html')));
        return send(res, 200, '<!doctype html><meta charset="utf-8"><title>만든 덱</title><body style="font:18px/1.8 Pretendard,Malgun Gothic,sans-serif;padding:40px"><h1>만든 덱</h1>' + (decks.length ? decks.map((d) => '<div><a href="' + encodeURIComponent(d) + '/">' + d.replace(/[<&]/g, '') + '</a></div>').join('') : '<p>아직 없습니다. node scripts/build_deck.js 로 만듭니다.</p>') + '</body>', 'text/html; charset=utf-8');
      }
    }
    fs.stat(file, (err2, st2) => {
      if (err2 || !st2.isFile()) return send(res, 404, '없는 파일: ' + rel);
      // 브라우저가 받아 둔 것을 다시 쓰되, 쓸 때마다 바뀌었는지 묻게 한다(no-cache + ETag).
      // 바뀌지 않았으면 내용 없이 304만 보내므로 두 번째부터는 빠르고, 견본을 다시 만들면 새로고침만으로 바로 보인다.
      const tag = 'W/"' + st2.size.toString(36) + '-' + Math.floor(st2.mtimeMs).toString(36) + '"';
      const head = { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: tag };
      if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
      fs.readFile(file, (err3, buf) => {
        if (err3) return send(res, 404, '없는 파일: ' + rel);
        res.writeHead(200, head);
        res.end(req.method === 'HEAD' ? undefined : buf);
      });
    });
  });
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`포트 ${PORT}이(가) 이미 쓰이고 있습니다. PORT=다른번호 로 다시 실행하세요.`);
  } else {
    console.error(e.message);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const all = HOST === '0.0.0.0' || HOST === '::';
  const here = all ? 'localhost' : HOST;
  console.log(`카탈로그: http://${here}:${PORT}/`);
  console.log(`만든 덱: http://${here}:${PORT}/out/`);
  if (all) {
    // 모든 주소에서 받는 설정이면 다른 기기에서 쓸 주소(이 PC의 IP)도 알려 준다
    const ips = Object.values(require('os').networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address);
    console.log(`접속 범위: 모든 주소(${HOST}). 같은 네트워크의 다른 기기에서도 열립니다.`);
    for (const ip of ips) console.log(`다른 기기에서: http://${ip}:${PORT}/`);
  } else if (here === 'localhost' || here === '127.0.0.1') {
    console.log('접속 범위: 이 PC에서만 열립니다. 다른 기기에서도 열려면 HOST=0.0.0.0');
  }
  console.log('끝내려면 Ctrl+C');
});
