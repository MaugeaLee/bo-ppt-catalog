# bo-ppt-catalog 작업 안내

이 파일은 이 저장소에서 일하는 AI 에이전트가 매 세션 처음에 읽는 문서다. 사람용 소개는 README.md에 있다.

## 프로젝트가 하는 일

발표자료 디자인 카탈로그(13 컨셉 × 24 레이아웃)와, 내용 JSON을 그 디자인의 슬라이드로 바꾸는 변환기를 만든다. 사용자는 주로 채팅 앱(Claude, Gemini, GPT)에서 내용을 쓰고, 모델은 내용만 쓰며 그리는 일은 이 저장소의 코드가 맡는다. 그래야 어떤 모델을 써도 모양이 같다.

기획 의도는 성능이 낮은 모델로도 일정한 품질의 발표자료가 나오게 하는 것이다. 이 저장소는 공장의 작업 매뉴얼(모델용 지침)과 금형(디자인과 변환기)을 제공한다. 이 저장소가 모델을 부르지 않는다. 여러 사람이 쓰므로 운영자의 토큰이나 API 키가 드는 구조로 만들지 않는다. 쓰는 흐름은 "디자인 고르기 → 지침 복사 → 자기 채팅 앱에 자료와 함께 붙여 넣기 → 받은 JSON을 만들어 보기 화면에 붙여 넣기 → PPTX 내려받기"이고, 전부 정적 파일로 돌아간다.

책임 범위는 "같은 내용 JSON과 같은 컨셉이면 같은 모양이 나온다"까지다. 문장의 질과 레이아웃 선택은 범위 밖이다.

## 정해진 것

- 출력 모드는 두 가지다. 이미지 모드(쪽마다 그림 한 장)와 PPTX 모드(편집 가능한 도형). 설명은 docs/modes.md.
- PPTX 모드 규칙은 docs/pptx-mode-rules.md에 있고, 요점은 세 가지다.
  - 글자는 항상 글자로 넣는다.
  - 그림은 슬라이드 배경과 아이콘에만 쓴다. 나머지는 도형이다. 예외는 이용자가 넣는 사진 자리(사진형 S13~S16)다. 변환기는 사진을 넣지 않고 빈 그림 개체 틀만 둔다.
  - 도형으로 못 살리는 효과(유리 흐림, 빛 번짐, 입체 두께)는 포기하고 단색·선으로 바꾼다. 그림으로 대신하지 않는다.
  - 그라데이션은 등록된 컴포넌트(lib/pptx.js의 `PARTS`: 강조 카드, 바닥 띠, 화살표 띠 등)에만 넣는다. 변환기가 그 도형에 ID(예: `hero-3`)를 이름으로 달고, 내보낼 때(`exportPptx`) 그 도형의 단색 채우기 한 곳만 그라데이션 채우기로 바꿔 쓴다. 자리를 정확히 하나 찾지 못하거나 결과가 XML로 읽히지 않으면 단색으로 남긴다. 표 머리는 칸을 투명하게 두고 표 밑에 그라데이션 도형을 깐다. 글자 그라데이션은 글상자에 ID(`text-…`)를 달고 그 안의 글자 조각 채우기를 바꾼다. PowerPoint는 글자 그라데이션을 글상자 전체에 펼치므로, 일부에만 칠한 글은 조각이 놓인 구간에 맞춰 색 단계 위치를 옮긴다(가로 방향일 때만).
- 이미지 모드는 지금 방식(HTML → Chrome 캡처)을 유지한다.
- PPTX 모드 변환기는 브라우저에서 돈다(만들어 보기 화면의 "PPTX 내려받기"). pptxgenjs의 브라우저 번들(vendor/)을 쓴다. 채팅 앱 사용자가 설치 없이 쓰기 위해서다.
- PPTX 변환기는 레이아웃마다 따로 그리지 않는다. 브라우저가 그린 슬라이드의 상자·글자·선을 재서 도형으로 옮긴다. 레이아웃·컨셉을 더해도 변환기는 그대로다.
- 결과물은 쓰는 사람의 브라우저에서 만들어 내려받는다. 서버에 올리거나 쌓지 않는다.
- 쪽 수는 지침이나 화면에서 제한하지 않는다. 모델이 자료를 정리한 대로 따른다.
- 내용은 덱 JSON 한 파일에 담는다(컨셉 하나 + 쪽 목록, 쪽마다 레이아웃 번호와 내용). 키는 영어, 값은 한국어다. 글자 표기는 `**강조**`와 줄바꿈(`\n`) 두 가지만 받고 HTML은 받지 않는다.
- 글자 수 한도는 글자 수가 아니라 폭으로 센다. 한글 1, 영문·숫자 약 0.6, 공백 약 0.3. 양식에는 `x-maxWidth`, `x-maxLines`로 적는다.
- 공개 저장소다. 견본 문구는 가상의 예시만 쓴다. 실제 기관명, 장비명, 사업 수치를 넣지 않는다.

## 현재 상태와 다음 작업

끝난 것: 카탈로그 생성기(이미지 모드), 견본 312장, 모드·규칙 문서, 내용과 레이아웃 분리(덱 JSON → 슬라이드, 레이아웃별 내용 양식과 검사기), 보기용 서버, 만들어 보기 화면(붙여 넣고 바로 미리보기, PNG·PPTX 내려받기), 모델용 지침 첫 판(prompts/deck-prompt.md, 화면의 "지침 복사"), PPTX 모드 변환기(13개 컨셉 × 12개 레이아웃, PowerPoint 16에서 열어 견본과 비교함), GitHub Pages 배포(https://maugealee.github.io/bo-ppt-catalog/, .github/workflows/pages.yml이 main에 catalog/가 바뀌어 올라오면 catalog/ 폴더를 그대로 올린다. Pages에서는 주소가 /bo-ppt-catalog/ 아래이므로 화면 코드에서 "/"를 사이트 첫 화면으로 가정하지 않는다).

남은 것, 순서대로:

1. 지침을 여러 모델로 시험. 지금까지는 가상의 자료 하나를 Claude Haiku에 한 번 돌려 본 것이 전부다(8쪽, 고칠 곳 0군데). GPT와 Gemini의 작은 모델, 다른 종류의 자료(회의록, 기술 설명)로 돌려 보고 어디서 틀리는지 센 뒤 지침을 고친다.
2. 항목 수 가변. 지금은 레이아웃마다 개수(카드 3개, 단계 7개 등)가 견본과 같게 고정이다. 시험에서 모델이 개수를 맞추려고 내용을 억지로 늘리거나 줄이는 것이 보였다(행이 4개뿐인 표, 단계 7개를 채우려고 나눈 계획). 레이아웃마다 허용 범위를 정하고 그 안에서 간격을 자동으로 나눈다. 표의 행·열 수, 표지(S1)의 단계 수(3~6개), 사진형(S13~S16)과 S17~S20의 항목 수는 이미 가변이다. 남은 것은 S2~S12.
3. 조각 조합과 관계 도식. 쪽 하나를 "제목 + 조각 한두 개"로 짜는 방식과, 상자와 연결만 받아 자동으로 배치하는 도식. 틀에 없는 배치를 덮는 길이다.
4. PPTX 글자 넘침. 받는 PC에 Pretendard가 없으면 글자 폭이 달라진다. 글꼴 파일 동봉 여부(재배포 가능한 라이선스)와 함께 정한다.
5. 넘침 검사. 지금 검사기는 글자 폭을 어림해서 한도를 본다. 실제로 상자 밖으로 나가는지는 브라우저에서 재야 한다.
6. 덱 공통 요소(쪽 번호·바닥글 자동 채움). 지금은 쪽마다 footer를 직접 적는다.
7. 레이아웃·컨셉 선택 규칙 문서. 지금은 지침 안의 "쓰는 때" 한 줄씩이 전부다.

## 코드 구조 (scripts/)

- `lib/themes.js` — `THEMES`: 컨셉 하나가 CSS 변수 한 묶음(`v`)과 짧은 추가 CSS(`css`)다. 컨셉을 더할 때는 여기에 한 묶음만 추가한다. 레이아웃 코드는 색을 직접 쓰지 않고 변수만 쓴다.
- `lib/slide.js` — 아이콘, 공통 CSS(`BASE`), 슬라이드 조립기(`class S`), 글자 표기 변환(`tx`), 글자 폭 어림(`emW`).
  - 슬라이드는 1600×900 HTML이다. 요소는 절대 좌표로 놓는다.
  - `BASE`의 클래스: card, hero, ghost, zone, n, pill, chip, big, t1, t2, glass, cover, cnode, chev, round, msg, footbar, tb, bl, rule.
  - `class S`: el(상자), n(노드), txt, pill, arrow(꺾인 화살표), head(머리말·제목·부제), html(테마 적용).
  - 화살표는 SVG이고 클래스(wire, wire2, ctl, cw, mute, dotl)로 색을 받는다.
- `lib/layouts.js` — `LAYOUTS`: s1~s24. s1~s5는 도식형, s6~s12는 본문형, s13~s16은 사진형(사진 자리 `PHOTO` = 무엇의 사진인지 hint + 자료 속 위치 from), s17~s20은 단계·구역 수(3~5개 등)에 맞춰 폭을 나누는 도식형(`cols`로 나누고, 카드 상태 done·key·next를 `LOOK`으로 그린다), s21~s24는 두 줄 결론 제목(`H2`, `head2`) 아래 도식과 설명 카드를 놓는 보고형이다. 보고형에는 자료에 없어 이용자가 나중에 채울 자리(`todo: true`, 점선 칸에 "입력 필요")가 있고, s24의 작은 그림(`GLYPH`)은 그림 파일이 아니라 선과 점으로 그린다. 레이아웃 하나는 내용 양식(`schema`)과 그리는 함수(`render(내용)`)다. 문구를 여기에 두지 않는다. 내용에서 온 글자는 반드시 `tx()`를 거쳐 넣는다.
- `lib/schema.js` — 양식 도우미(str, obj, arr …)와 검사기(`checkDeck`). 외부 패키지 없이 도우미가 만드는 범위만 검사한다.
- `lib/capture.js` — Chrome 캡처, 덱 파일 읽기·검사.
- `build_catalog.js` — examples/sample-deck.json을 13개 컨셉으로 그려 catalog/를 만든다. 캡처한 PNG마다 카드용 작은 그림(catalog/<컨셉>/thumb/sN.webp, 680×383)도 만든다. PNG보다 오래된 것만 다시 만든다.
- `lib/thumbs.js` — 작은 그림을 굽는다. 새 패키지 없이 Chrome을 원격 조종 모드로 띄워 Node 내장 fetch·WebSocket으로 붙고, 캔버스에서 WebP로 바꾼다. Windows Chrome은 --dump-dom을 표준 출력으로 내놓지 않아서 이 방식을 쓴다. 그냥 프로세스를 끝내면 Chrome 하위 프로세스가 남으므로 Browser.close로 닫는다. 같은 PNG면 같은 WebP가 나온다.
- `build_deck.js` — 덱 JSON 하나를 out/<파일 이름>/에 그린다.
- `build_schemas.js` — 양식을 schemas/*.json으로 내보낸다. 원본은 lib/layouts.js이고 schemas/는 생성 결과다. 레이아웃 양식을 고치면 다시 돌린다.
- `lib/prompt.js` — 모델용 지침을 짓는다(`buildPrompt`). 문장은 이 파일에, 양식 부분은 lib/layouts.js에서 자동으로 뽑는다. 레이아웃마다 "쓰는 때" 한 줄(`USE`)이 여기 있다. 레이아웃을 더하면 `USE`에도 한 줄 더한다.
- `build_prompt.js` — 지침을 prompts/deck-prompt.md로 내보낸다. prompts/는 생성 결과다. lib/prompt.js나 레이아웃 양식을 고치면 다시 돌린다.
- `lib/pptx.js` — PPTX 모드 변환기. 브라우저 전용이다(DOM을 읽는다). 그려진 슬라이드 문서를 훑어 상자(`box`), 글자(`textBox`), 선(`wires`), 아이콘(`icon`), 표(`table`), 배경(`background`)을 pptxgenjs 호출로 옮긴다. 1px = 1/120인치 = 0.6pt.
- `lib/studio.js`, `studio.template.html` — 만들어 보기 화면(catalog/studio.html). 사이트의 첫 화면 `/`는 랜딩(catalog/index.html)이고 landing/build.js가 만든다(아래). 컨셉 목록은 catalog/catalog.html이고, catalog/try.html은 옛 주소라 studio.html로 넘기기만 한다. 카탈로그 쪽 화면(catalog.html, 컨셉별 페이지)을 주소로 바로 열면 studio.html로 돌려보낸다. 한 파일 안에서 세 단계로 나뉜다(1 디자인 고르기: 디자인마다 견본을 옆으로 넘겨 보는 줄, 2 지침 복사: 복사해야 다음 단추가 열림, 3 붙여 넣고 확인하기: 왼쪽 JSON·오른쪽 미리보기). 단계는 `go(n)`으로 옮기고 주소 끝 `#3`으로 바로 갈 수 있다. 3단계 미리보기에서는 글자를 바로 고칠 수 있다. 그려진 요소의 글자(`**`·공백 뺀 것)가 JSON 값과 같으면 그 요소에 `data-ed`(값의 경로)를 달고, 누르면 그 자리를 편집칸으로 바꾼다. 저장 전에 `checkDeck`으로 그 쪽을 검사해 한도를 넘으면 저장하지 않는다. 값의 일부만 그리는 곳(쪽 번호, 숫자+단위 등)은 짝이 없어 고칠 수 없다. 디자인 고르기 카드는 thumb/의 WebP를 쓰고, 줄이 화면 가까이 오면 앞 5장만, 옆으로 넘기기 시작하면 나머지를 넣는다. lib의 slide·schema·themes·layouts·prompt·pptx 모듈과 예시 덱을 한 HTML에 넣어 브라우저에서 그대로 돌린다. 그래서 이 모듈들은 Node 전용 기능(fs, path 등)을 쓰지 않는다. pptxgenjs 번들은 vendor/에서 catalog/pptxgen.bundle.js로 복사해 따로 읽는다. build_catalog.js가 만든다(nocap으로도 된다). lib이나 예시를 고친 뒤에는 다시 만들어야 화면에 반영된다.
- `build_guide.js` — 사용 방법 안내 창(1단계 제목 오른쪽 ? 단추, 4쪽)에 넣는 장면 그림을 만든다(catalog/guide/pN-K.webp, 960×540, 14장). lib/thumbs.js의 Chrome 연결(`openChrome`)로 실제 화면(catalog/index.html)을 조작하며 찍고, 누를 곳에 주황 동그라미를 그려 넣는다. 채팅 앱 장면은 특정 회사 화면이 아니라 이 파일에서 그린 중립적인 채팅 화면이다. 안내 창은 그림 여러 장을 2.2초마다 바꿔 보여 준다(GIF는 쓰지 않는다). 화면 모양을 고치면 `build_catalog.js nocap` 뒤에 다시 돌리고, 장면 수를 바꾸면 studio.template.html의 `GUIDE`(media)도 같이 고친다.
- `landing/build.js` — 사이트 첫 화면(catalog/index.html)과 디자인 캔버스용 시안을 만든다. 문구는 landing/landing.json에만 있고, 모양은 landing/design-a~d.js(시안 4개)에 있다. 사이트 첫 화면은 시안 D(C01 느낌)이고, 단추는 studio.html·catalog.html·GitHub 저장소로 간다(`SITE_LINKS`). 문구를 고치면 `node landing/build.js`를 돌린다. 옛 주소 `/#1`~`/#3`으로 오면 studio.html로 넘긴다. landing/out/(캔버스·미리보기용)은 저장소에 올리지 않는다.
- `serve.js` — 보기용 정적 서버. 모든 파일에 ETag와 Cache-Control: no-cache를 준다. 두 번째 방문부터는 304만 오가고, 견본을 다시 만들면 새로고침만으로 바로 보인다. `/`는 catalog/, `/out/`은 out/(build_deck.js 결과). 파일을 받아 저장하는 기능은 두지 않는다. 만들어 보기 화면의 PNG·PPTX 내려받기는 전부 브라우저 안에서 만든다(PNG는 그려진 문서를 SVG에 넣어 캔버스로 굽는다).

글자 수 한도는 그 글자가 놓이는 상자의 폭과 글자 크기에서 나온 값이다. 좌표나 글자 크기를 바꾸면 lib/layouts.js의 한도도 같이 고친다.

실행:

```bash
node scripts/build_catalog.js                       # 전체 캡처, 몇 분 걸림
node scripts/build_catalog.js nocap                 # HTML만
THEME=c12_navy_teal ONLY=s4 node scripts/build_catalog.js   # 하나만
node scripts/build_deck.js examples/mini-deck.json  # 덱 하나를 out/에 그림
node scripts/build_deck.js examples/mini-deck.json c01      # 컨셉만 바꿔서
node scripts/build_schemas.js                       # schemas/ 다시 내보내기
node scripts/build_prompt.js                        # prompts/ 다시 내보내기
node scripts/build_guide.js                         # 안내 창 장면 그림(catalog/guide/) 다시 찍기
node landing/build.js                               # 랜딩(catalog/index.html)과 캔버스 시안 다시 만들기
node scripts/serve.js                               # http://localhost:4173
```

개요 화면(catalog/overview.png)은 생성기가 만들지 않는다. catalog/catalog.html을 Chrome 헤드리스로 따로 캡처한다(창 크기 1600×10786, 컨셉이나 레이아웃이 늘면 높이를 늘린다. 문서 높이 `document.documentElement.scrollHeight`를 재서 맞추면 된다).

## 겪은 문제

- Chrome 헤드리스 캡처는 Chrome이 끝난 뒤에야 파일이 생기거나 아예 빠질 때가 있다. lib/capture.js는 파일이 생길 때까지 3초 기다리고, 없으면 4번까지 다시 띄운다. 직접 캡처할 때도 파일이 생겼는지 확인하고 다시 시도한다. 캡처 두 개를 동시에 돌리지 않는다.
- CSS 클래스 이름 충돌. 표의 가운데 정렬 클래스를 `c`로 지었다가 flex 도우미 `.c`와 겹쳐 표가 깨졌다. 지금은 `ctr`이다. 짧은 클래스 이름을 더할 때 BASE에 같은 이름이 있는지 확인한다.
- 표 머리 배경은 `thead tr`에 준다. 칸마다 주면 그라데이션이 칸마다 반복된다.
- 한글이 고정폭 글꼴 대체로 넓게 그려질 수 있다. 영문 고정폭 글꼴 뒤에 Pretendard를 꼭 넣는다.
- flex 상자 안에 글자와 강조(span)를 섞어 넣으면 강조 앞뒤 공백이 사라진다. 요약 띠(.msg) 안쪽 div를 flex로 두지 않는 이유다.
- pptxgenjs: 색은 `#` 없이 6자리, 그라데이션 채우기는 지원하지 않는다(그래서 만든 파일의 XML을 고쳐 쓴다), 옵션 객체를 여러 호출에 같이 쓰지 않는다.
- pptxgenjs 4.0.1: 슬라이드 마스터(`defineSlideMaster`)에 배경 그림을 주면 PowerPoint가 파일을 열지 못한다(0x808D1003). 배경 그림은 쪽마다 넣는다. 그라데이션 배경을 PNG로 넣으면 한 장에 수백 KB라서 JPEG로 넣는다.
- 컨셉의 글꼴 목록 첫 이름(예: Inter)이 PC에 없을 수 있다. 그 이름을 PPTX에 적으면 PowerPoint가 엉뚱한 글꼴로 바꾼다. lib/pptx.js는 목록에서 실제로 깔려 있는 첫 글꼴을 골라 적는다.
- PowerPoint를 스크립트(COM)로 띄워 확인할 때는 먼저 PowerPoint가 켜져 있는지 본다. 켜져 있던 것에 `Quit()`을 부르면 사용자가 열어 둔 창이 닫힌다.
- 만든 PPTX의 XML에서 요소를 찾을 때 `<a:ln`으로 찾으면 자유 도형의 `<a:lnTo>`가 먼저 걸린다. 이름 뒤 글자(`[ >/]`)까지 본다.
- PowerPoint로 열려 있는 PPTX는 덮어쓸 수 없다(EBUSY). 다른 이름으로 저장한다.

## 확인하는 방법

- 디자인을 바꾸면 반드시 캡처한 PNG를 직접 열어 본다. 13개 컨셉에 모두 영향이 가므로 바꾼 견본을 전 컨셉으로 모아 한 장으로 확인한다.
- 캡처는 같은 HTML이면 같은 PNG 파일을 낸다. 레이아웃 코드를 정리만 했다면 전체를 다시 캡처한 뒤 `git status`에 바뀐 PNG가 없어야 한다.
- 사용자는 그림으로 보고 판단한다. 설명보다 캡처를 먼저 보여 준다.
- PPTX 변환기를 고치면 실제 파일을 만들어 PowerPoint로 열어 본다. 화면의 `makePptx()`를 헤드리스 Chrome에서 불러 파일로 받고, PowerPoint로 쪽마다 PNG로 내보내 견본(catalog/*/png)과 나란히 놓고 본다. 열리는지와 모양을 둘 다 본다.
- 모델용 지침을 고치면 가상의 자료를 붙여 작은 모델에 돌려 보고, 받은 답을 검사기(`checkDeck`)에 넣어 고칠 곳이 몇 군데 나오는지 센다.

## 문서와 답변

- 답변과 문서는 한국어로 쓴다.
- 글씨가 작으면 안 된다. 사용자는 큼직한 글자를 원한다. 슬라이드에서 가장 작은 글자는 18px, 본문은 20px(1600 폭 기준) 아래로 내리지 않는다. 글자를 키우면 한 칸에 들어가는 글자 수가 줄어드니 한도(lib/layouts.js)와 견본 문구를 같이 고친다.
