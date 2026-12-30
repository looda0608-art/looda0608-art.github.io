/* PDF Redactor — 100% client-side PDF personal-data masking.
 * pdf.js renders pages + exposes the text layer; pdf-lib assembles a fresh,
 * flattened (image-only) PDF from the masked page canvases.
 */
(function () {
  'use strict';

  var D = window.PdfDetector;
  var PDFLibRef = window.PDFLib;
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.js', document.baseURI).href;
  }

  // ------------------------------------------------------------------ i18n
  var I18N = {
    en: {
      "meta-title": "Redact Bank Statement PDF — No Upload, Text Really Removed",
      "meta-desc": "Redact bank statement PDF with no upload: auto-detect SSNs, EINs, credit cards, emails, phones, routing/account numbers, Korean 주민등록번호 and 계좌번호, and keep the last 4 digits with a manual box. Masked areas are flattened into the page pixels so the text cannot be copied or recovered. 100% client-side — no file upload, no sign-up.",
      "s3-1": "① Choose a PDF (0 bytes uploaded)",
      "s3-2": "② Review the boxes",
      "s3-3": "③ Download instantly",
      "s3-badge": "🔒 No upload · runs in your browser",
      "eat-tag": "About this tool",
      "eat-k-op": "Operated by",
      "eat-v-op": "LoodaTools",
      "eat-k-date": "Last reviewed",
      "eat-k-src": "Sources",
      "eat-v-src": "Processed locally in your browser (0 bytes uploaded) · public PDF standards",
      "eat-note": "Your PDF is read and rebuilt only inside this browser tab and is never uploaded. This is not legal advice — preview the flattened result before sharing it.",
      'nav-tool': 'Redact', 'nav-how': 'How it works', 'nav-why': 'Why flatten', 'nav-faq': 'FAQ', 'nav-all': 'All tools',
      'hero-chip': '100% in your browser · No upload · No sign-up',
      'hero-h1': 'Black out personal data in PDFs — <em>for real.</em>',
      'hero-lede': 'Drop in a bank statement, invoice or form. Presets find SSNs, EINs, card numbers, emails, phones, routing/account numbers and Korean 주민등록번호·계좌번호. Drag extra boxes, click once, and get a flattened PDF where the masked text is truly gone — not just covered by a rectangle.',
      'hero-c1': 'SSN · EIN · Card · Email', 'hero-c2': 'Routing & account numbers', 'hero-c3': '주민등록번호 · 사업자번호 · 계좌', 'hero-c4': 'Flattened — text removed',
      'tool-title': 'Redact a PDF',
      'drop-title': 'Drop a PDF here, or click to choose',
      'drop-sub': 'PDF only · stays on your device · nothing is uploaded',
      'drop-btn': 'Choose PDF',
      'sample-or': 'No PDF at hand?', 'sample-en': 'Try an English sample', 'sample-ko': '한국어 샘플 PDF',
      'privacy-line': 'Files are processed 100% in this browser tab. Nothing is uploaded or stored.',
      'redo-btn': 'Choose another PDF', 'reset-btn': 'Start over',
      'presets-title': 'Auto-detect presets',
      'presets-note': 'Ticked presets run immediately. Untick a group if you only need one country.',
      'grp-common': 'Common', 'grp-us': 'United States', 'grp-ko': 'Korea',
      'type-email': 'Email addresses', 'type-card': 'Card numbers (Luhn)', 'type-ssn': 'SSN (123-45-6789)', 'type-ein': 'EIN (12-3456789)',
      'type-phone': 'US phone numbers', 'type-routing': 'Routing / ABA number', 'type-account': 'Account number',
      'type-rrn': '주민등록번호', 'type-phone_kr': 'Korean phone numbers', 'type-brn': '사업자등록번호', 'type-account_kr': '계좌번호 (bank account)',
      'dpi-label': 'Image quality', 'dpi-150': '150 DPI · screen (smaller)', 'dpi-200': '200 DPI · recommended', 'dpi-300': '300 DPI · print / small text',
      'clear-btn': 'Remove all boxes', 'download-btn': 'Redact & Download PDF',
      'hint-draw': 'Tip: drag across any part of a page to add a black box. Press × on a box to remove it (or a false positive).',
      'pages-title': 'Pages', 'legend-auto': 'Detected', 'legend-manual': 'Manual box',
      'how-title': 'How it works', 'how-sub': 'Three steps, all inside this tab.',
      'how-1-t': 'Load a PDF', 'how-1-b': 'Pick a bank statement, invoice, contract or form. The file is read in this tab with pdf.js — it never goes to a server.',
      'how-2-t': 'Review the boxes', 'how-2-b': 'US and Korean ID, card, email, phone and bank-number presets are highlighted automatically. Drag anywhere on a page to add your own black box, or press × to drop a false positive.',
      'how-3-t': 'Download the flattened PDF', 'how-3-b': 'Every page is rendered to an image, the boxes are painted into the pixels, and a brand-new PDF is assembled with pdf-lib. No text layer, no hidden data — one click to save.',
      'why-title': 'Why a black box on top is not redaction',
      'why-sub': 'A rectangle drawn over a PDF still leaves the original words underneath. Anyone can select them, copy them, or extract the text with a script. This tool removes them instead.',
      'cmp-h1': 'Black rectangle only', 'cmp-h2': 'PDF Redactor (flattened)',
      'cmp-r1': 'Text under the box', 'cmp-r1a': 'Still in the file — copy & paste reveals it', 'cmp-r1b': 'Removed — the page is redrawn as pixels',
      'cmp-r2': 'pdftotext / pypdf extraction', 'cmp-r2a': 'Returns the “hidden” text', 'cmp-r2b': 'Returns nothing — there is no text layer',
      'cmp-r3': 'Fonts, metadata, bookmarks', 'cmp-r3a': 'Carried over as-is', 'cmp-r3b': 'Not copied — a fresh image-only PDF is written',
      'cmp-r4': 'Scanned PDFs (no text layer)', 'cmp-r4a': 'Overlay tool only', 'cmp-r4b': 'Yes — just drag boxes manually',
      'why-note': 'Trade-off to know: because each page becomes an image, text outside your boxes is no longer selectable or searchable in the output either. That is exactly what makes the redaction permanent.',
      'faq-title': 'Frequently asked questions',
      'faq-1-q': 'Is my PDF uploaded to a server?',
      'faq-1-a': 'No. The file is read inside your browser tab by pdf.js and the redacted PDF is built in the same tab with pdf-lib. Nothing about the document leaves your device and no copy is stored. Once the page has loaded you can even disconnect from the network and it still works. The only network request is a standard page-view analytics tag, which never receives your file.',
      'faq-2-q': 'What does a flattened (rasterized) PDF mean?',
      'faq-2-a': 'Each page is rendered to a high-resolution image (150–300 DPI), the black boxes are painted directly into those pixels, and a brand-new PDF is written that contains only those images. The original text objects, fonts, bookmarks and metadata are not copied into the output. That is why hidden text cannot be copied, searched or extracted.',
      'faq-3-q': 'Can the masked text be recovered from the downloaded PDF?',
      'faq-3-a': 'No. The output has no text layer at all — running pypdf, pdftotext or PyMuPDF on it returns an empty string, and the original sensitive strings do not appear anywhere in the file bytes. What remains visible is only the pixels you did not cover, so always check the preview before sharing the file.',
      'faq-4-q': 'Which patterns are detected automatically?',
      'faq-4-a': 'Common: email addresses and payment card numbers (Luhn-validated). US: SSN, EIN, US phone numbers, routing numbers shown with a routing/transit label, and account numbers printed after an Account/Acct label. Korea: 주민등록번호, Korean mobile and landline numbers, 사업자등록번호 (official checksum) and bank account numbers printed after 계좌/은행. Anything else — names, addresses, dates of birth, unlabeled numbers — can be boxed by dragging.',
      'faq-5-q': 'Does auto-detection work on scanned PDFs?',
      'faq-5-a': 'No — automatic detection reads the PDF text layer, and a pure image scan has none. The tool still works on scans: drag a box over anything you want to hide and the page is flattened with the box burned into the image. If you want auto-detection, run OCR somewhere first and load the searchable PDF here.',
      'faq-6-q': 'How do I hide a Korean 주민등록번호 or 계좌번호?',
      'faq-6-a': 'Open the PDF with the Korea presets checked. 주민등록번호, mobile/landline numbers, 사업자등록번호 and 계좌번호 are highlighted automatically; remove any false positive with its × button. Names and addresses are not auto-detected — drag a box over them. The interface switches to Korean with the KO button at the top right.',
      'faq-7-q': 'Which image quality should I choose?',
      'faq-7-a': '150 DPI is fine for on-screen reading and gives the smallest file. 200 DPI is the default and is sharp enough for printing. Choose 300 DPI for very small text or large prints. Higher DPI means larger files and a little more processing time on your device.',
      'faq-8-q': 'Is it free? Any page limit or watermark?',
      'faq-8-a': 'Completely free — no sign-up, no watermark, no page limit and no upload quota. Very large multi-page PDFs at 300 DPI simply take longer because every page is rendered and encoded locally.',
      'faq-9-q': 'Is covering with a black box enough?',
      'faq-9-a': 'Not if you only draw a box over a text PDF in a viewer — the text under the box can still be copied or extracted. This tool rasterizes each page, paints the masks into the pixels, and writes a new PDF containing only those images, so the text under a black box cannot be copied, searched or extracted.',
      'faq-10-q': 'Can I keep the last 4 digits when redacting a bank statement?',
      'faq-10-a': 'Yes. Drag a manual black box over the digits you want to hide and leave the last four visible, or use the auto-detect presets for full masking. The page is then flattened, so only what is visible in the image remains.',
      'footer-all': 'All tools', 'footer-privacy': 'Privacy', 'footer-note': 'PDF Redactor · runs locally in your browser · no upload, no sign-up · not a substitute for legal advice.',
      'idb-aria': 'Request a tool or report a problem', 'idb-tag': '💡 Missing tool · broken page', 'idb-t': 'Tell us in one line what you need', 'idb-d': 'Anonymous, no sign-up · new tools are built from these requests', 'idb-e': 'Korean is fine too.', 'idb-q': 'The tool you want or the problem you hit', 'idb-ph': 'e.g. HSA contribution limit checker / the result is cut off', 'idb-btn': 'Send', 'idb-lnk': 'Open the form directly',

      'statusLoading': 'Reading the PDF in your browser…',
      'statusNoMatch': 'No preset matches found. Drag on a page to add a black box manually.',
      'statusReady': '{n} areas ready to redact: {breakdown}',
      'statusExporting': 'Building the flattened PDF — page {i} of {n}…',
      'statusDone': 'Saved {name} — {n} areas flattened at {dpi} DPI ({kb} KB). The text layer is gone.',
      'errPdf': 'That file could not be read as a PDF.',
      'errPassword': 'This PDF is password-protected. Remove the password and try again.',
      'errSample': 'Could not load the sample file.',
      'errExport': 'Something went wrong while building the PDF. Try a lower DPI.',
      'fileMeta': '{pages} page(s) · {size} KB · processed locally',
      'pageLabel': 'Page {i}', 'pageSize': '{w} × {h} pt', 'pageAreas': '{n} boxes',
      'removeBox': 'Remove this box',
      'statusCleared': 'All boxes removed.'
    },
    ko: {
      "meta-title": "PDF 개인정보 가리기 — 업로드 없이 브라우저에서, 글자까지 삭제",
      "meta-desc": "계좌 거래내역서·청구서·계약서·신청서 PDF의 주민등록번호·계좌번호·사업자등록번호·카드번호·이메일·전화번호를 브라우저 안에서 자동으로 찾아 검게 가리고, 페이지 위에 상자를 그어 더 가린 뒤 글자층까지 지운 평탄화 PDF로 내려받습니다. 서버 업로드 0건, 가입 없음.",
      "s3-1": "① PDF 파일 선택(서버 전송 0건)",
      "s3-2": "② 상자 확인하기",
      "s3-3": "③ 즉시 다운로드",
      "s3-badge": "🔒 서버 업로드 0건 · 브라우저에서만 처리",
      "eat-tag": "운영 정보",
      "eat-k-op": "운영",
      "eat-v-op": "LoodaTools",
      "eat-k-date": "최종 검토일",
      "eat-k-src": "참고 출처",
      "eat-v-src": "로컬 브라우저 처리(파일 서버 업로드 0건) · 공개 PDF 표준",
      "eat-note": "PDF는 브라우저 탭 안에서만 읽고 다시 써서 저장하며 서버로 전송되지 않습니다. 법률 자문이 아니므로 제출 전 결과를 미리보기로 확인하세요.",
      'nav-tool': '마스킹', 'nav-how': '사용법', 'nav-why': '평탄화란', 'nav-faq': '자주 묻는 질문', 'nav-all': '전체 도구',
      'hero-chip': '100% 브라우저에서 처리 · 업로드 없음 · 가입 없음',
      'hero-h1': 'PDF의 개인정보를 <em>진짜로</em> 지우세요.',
      'hero-lede': '은행 거래내역서·청구서·계약서·신청서를 끌어다 놓으세요. 프리셋이 SSN·EIN·카드번호·이메일·전화번호·라우팅/계좌번호와 주민등록번호·사업자등록번호·계좌번호를 자동으로 찾아 검게 표시합니다. 페이지 위를 드래그해 상자를 더 그리고 한 번에 내려받으면, 가려진 글자는 단순히 덮인 것이 아니라 파일에서 완전히 사라집니다.',
      'hero-c1': 'SSN · EIN · 카드 · 이메일', 'hero-c2': '라우팅·계좌번호', 'hero-c3': '주민등록번호 · 사업자번호 · 계좌', 'hero-c4': '평탄화 — 글자 삭제',
      'tool-title': 'PDF 마스킹',
      'drop-title': 'PDF를 여기에 끌어다 놓거나 클릭해 선택하세요',
      'drop-sub': 'PDF 전용 · 기기 밖으로 나가지 않음 · 업로드 없음',
      'drop-btn': 'PDF 선택',
      'sample-or': '가지고 있는 PDF가 없다면?', 'sample-en': '영문 샘플 PDF', 'sample-ko': '한국어 샘플 PDF',
      'privacy-line': '파일은 이 브라우저 탭 안에서만 100% 처리됩니다. 업로드되거나 저장되지 않습니다.',
      'redo-btn': '다른 PDF 선택', 'reset-btn': '처음으로',
      'presets-title': '자동 탐지 프리셋',
      'presets-note': '체크한 프리셋은 즉시 적용됩니다. 한 국가만 필요하면 나머지 그룹을 해제하세요.',
      'grp-common': '공통', 'grp-us': '미국', 'grp-ko': '한국',
      'type-email': '이메일 주소', 'type-card': '카드번호 (Luhn 검증)', 'type-ssn': '미국 SSN (123-45-6789)', 'type-ein': '미국 EIN (12-3456789)',
      'type-phone': '미국 전화번호', 'type-routing': '라우팅(ABA) 번호', 'type-account': '계좌번호(미국)',
      'type-rrn': '주민등록번호', 'type-phone_kr': '한국 전화번호', 'type-brn': '사업자등록번호', 'type-account_kr': '계좌번호(한국)',
      'dpi-label': '이미지 품질', 'dpi-150': '150 DPI · 화면용 (작은 파일)', 'dpi-200': '200 DPI · 권장', 'dpi-300': '300 DPI · 인쇄 / 작은 글씨',
      'clear-btn': '모든 상자 지우기', 'download-btn': '가리고 PDF 다운로드',
      'hint-draw': '팁: 페이지 위를 드래그하면 직접 검은 상자를 그릴 수 있습니다. 상자의 × 를 누르면 삭제됩니다(잘못 잡힌 것도).',
      'pages-title': '페이지', 'legend-auto': '자동 탐지', 'legend-manual': '직접 그린 상자',
      'how-title': '사용 방법', 'how-sub': '세 단계, 모두 이 탭 안에서 끝납니다.',
      'how-1-t': 'PDF 불러오기', 'how-1-b': '거래내역서·청구서·계약서·신청서를 고르세요. 파일은 이 탭 안에서 pdf.js로만 읽히며 서버로 전송되지 않습니다.',
      'how-2-t': '상자 확인하기', 'how-2-b': '미국·한국 신분증, 카드, 이메일, 전화, 계좌번호 프리셋이 자동으로 표시됩니다. 페이지 위를 드래그해 직접 상자를 더하거나 × 로 잘못 잡힌 상자를 지우세요.',
      'how-3-t': '평탄화된 PDF 다운로드', 'how-3-b': '모든 페이지를 이미지로 다시 그리고 상자를 픽셀에 직접 입힌 뒤 pdf-lib로 새 PDF를 만듭니다. 글자층도 숨은 데이터도 없이 클릭 한 번으로 저장됩니다.',
      'why-title': '검은 상자만 덮는 것은 마스킹이 아닙니다',
      'why-sub': 'PDF 위에 사각형을 그려도 원래 글자는 그대로 남아 있습니다. 누구나 선택·복사할 수 있고 스크립트로 추출할 수도 있습니다. 이 도구는 글자를 실제로 제거합니다.',
      'cmp-h1': '검은 사각형만 덮은 경우', 'cmp-h2': 'PDF Redactor (평탄화)',
      'cmp-r1': '상자 아래 글자', 'cmp-r1a': '파일에 그대로 남음 — 복사·붙여넣기로 보임', 'cmp-r1b': '제거됨 — 페이지를 픽셀 이미지로 다시 그림',
      'cmp-r2': 'pdftotext / pypdf 추출', 'cmp-r2a': '“숨긴” 글자가 추출됨', 'cmp-r2b': '아무것도 추출되지 않음 — 글자층 없음',
      'cmp-r3': '글꼴·메타데이터·북마크', 'cmp-r3a': '원본 그대로 복사됨', 'cmp-r3b': '복사 안 됨 — 이미지 전용 새 PDF로 생성',
      'cmp-r4': '스캔 PDF (글자층 없음)', 'cmp-r4a': '덮개만 가능', 'cmp-r4b': '가능 — 직접 상자만 그리면 됨',
      'why-note': '알아 둘 점: 모든 페이지가 이미지로 바뀌므로 내려받은 PDF에서는 가리지 않은 글자도 선택·검색이 되지 않습니다. 바로 그 점이 마스킹을 되돌릴 수 없게 만듭니다.',
      'faq-title': '자주 묻는 질문',
      'faq-1-q': '파일이 서버로 업로드되나요?',
      'faq-1-a': '아니요. 파일은 브라우저 탭 안에서 pdf.js로 읽고 가려진 PDF도 같은 탭에서 pdf-lib로 만듭니다. 문서에 관한 어떤 정보도 기기 밖으로 나가지 않으며 사본도 저장되지 않습니다. 페이지가 한 번 열린 뒤에는 네트워크를 끊어도 그대로 작동합니다. 유일한 외부 요청은 페이지 조회수 통계 스니펫뿐이며 파일 내용은 전달되지 않습니다.',
      'faq-2-q': '평탄화(래스터화) PDF란 무엇이고 왜 안전한가요?',
      'faq-2-a': '페이지마다 고해상도 이미지(150~300 DPI)로 다시 그린 뒤 검은 상자를 픽셀에 직접 칠하고, 그 이미지만 담은 새 PDF를 만듭니다. 원본의 글자 객체·글꼴·북마크·메타데이터는 결과물로 복사되지 않습니다. 그래서 가려진 글자를 복사하거나 검색하거나 추출할 수 없습니다.',
      'faq-3-q': '다운로드한 PDF에서 가려진 글자를 복구할 수 있나요?',
      'faq-3-a': '아니요. 결과물에는 글자층 자체가 없어 pypdf·pdftotext·PyMuPDF로 추출하면 빈 문자열이 나오며, 원래의 민감한 문자열은 파일 바이트 어디에도 나타나지 않습니다. 보이는 것은 가리지 않은 픽셀뿐이므로 공유 전에 미리보기를 꼭 확인하세요.',
      'faq-4-q': '어떤 패턴을 자동으로 찾나요?',
      'faq-4-a': '공통: 이메일 주소, 카드번호(Luhn 검증). 미국: SSN, EIN, 전화번호, 라우팅/트랜짓 표기가 붙은 라우팅 번호, Account/Acct 표기 뒤의 계좌번호. 한국: 주민등록번호, 휴대폰·유선 전화번호, 사업자등록번호(공식 체크섬 검증), 계좌/은행 표기 뒤의 계좌번호. 이름·주소·생년월일·표기 없는 번호 등 나머지는 드래그로 직접 상자를 그리면 됩니다.',
      'faq-5-q': '스캔한 PDF도 자동 탐지되나요?',
      'faq-5-a': '아니요. 자동 탐지는 PDF의 글자층을 읽기 때문에 이미지 스캔에는 글자가 없습니다. 대신 스캔 문서에서도 드래그로 상자를 그리면 이미지에 상자를 입혀 평탄화할 수 있습니다. 자동 탐지를 원하면 먼저 다른 곳에서 OCR을 한 뒤 이 도구에 넣으세요.',
      'faq-6-q': '주민등록번호·계좌번호는 어떻게 가리나요?',
      'faq-6-a': '한국 프리셋을 켠 상태로 PDF를 열면 주민등록번호, 휴대폰·전화번호, 사업자등록번호, 계좌번호가 자동으로 강조 표시됩니다. 잘못 잡힌 것은 × 로 지우세요. 이름·주소 등은 자동 탐지되지 않으므로 드래그로 상자를 그리세요. 오른쪽 위 KO 버튼을 누르면 화면 전체가 한국어로 바뀝니다.',
      'faq-7-q': '이미지 품질은 무엇을 고르나요?',
      'faq-7-a': '150 DPI는 화면으로 읽기 충분하고 파일이 가장 작습니다. 200 DPI가 기본이며 인쇄해도 선명합니다. 글자가 아주 작거나 크게 인쇄할 때는 300 DPI를 고르세요. DPI가 높을수록 파일이 커지고 처리 시간이 조금 더 걸립니다.',
      'faq-8-q': '무료인가요? 페이지 제한이나 워터마크가 있나요?',
      'faq-8-a': '완전 무료이며 가입·워터마크·페이지 제한·업로드 할당량이 없습니다. 300 DPI의 아주 큰 다중 페이지 PDF는 모든 페이지를 기기에서 렌더링·인코딩하므로 시간이 더 걸릴 뿐입니다.',
      'faq-9-q': '검은 박스로 가리는 것만으로 충분한가요?',
      'faq-9-a': '텍스트 PDF 위에 박스만 그리면 박스 아래 글자가 복사·추출될 수 있어 충분하지 않습니다. 이 도구는 모든 페이지를 이미지로 렌더링해 마스크를 픽셀에 직접 칠하고 이미지만 담은 새 PDF를 만들기 때문에, 가린 부분의 글자는 복사·검색·추출이 되지 않습니다.',
      'faq-10-q': '은행 거래내역서에서 끝 4자리는 남길 수 있나요?',
      'faq-10-a': '네. 수동 박스로 숨길 숫자만 덮고 끝 4자리는 보이게 두거나, 자동 감지 프리셋으로 전체를 가리면 됩니다. 이후 페이지가 평탄화되어 이미지에 보이는 것만 남습니다.',
      'footer-all': '전체 도구', 'footer-privacy': '개인정보 처리방침', 'footer-note': 'PDF Redactor · 브라우저에서 로컬 실행 · 업로드 없음, 가입 없음 · 법률 자문을 대신하지 않습니다.',
      'idb-aria': '원하는 툴 · 불편한 점 제보', 'idb-tag': '💡 원하는 툴 · 불편한 점', 'idb-t': '없는 계산기, 막힌 부분 — 한 줄로 알려 주세요', 'idb-d': '로그인 없이 익명으로 접수됩니다 · 새 툴은 이 제보에서 만듭니다', 'idb-e': 'No sign-up — one line is enough.', 'idb-q': '원하는 툴이나 불편한 점', 'idb-ph': '예) 전세대출 이자 계산기 / 결과가 잘려요', 'idb-btn': '보내기', 'idb-lnk': '폼에서 직접 보내기',

      'statusLoading': '브라우저에서 PDF를 읽는 중…',
      'statusNoMatch': '프리셋에 걸린 항목이 없습니다. 페이지 위를 드래그해 직접 검은 상자를 그려 보세요.',
      'statusReady': '{n}개 영역 마스킹 준비 완료: {breakdown}',
      'statusExporting': '평탄화 PDF를 만드는 중 — {n}페이지 중 {i}페이지…',
      'statusDone': '{name} 저장 완료 — {n}개 영역을 {dpi} DPI로 평탄화했습니다 ({kb} KB). 글자층이 제거되었습니다.',
      'errPdf': '이 파일은 PDF로 읽을 수 없습니다.',
      'errPassword': '비밀번호가 걸린 PDF입니다. 비밀번호를 해제한 뒤 다시 시도해 보세요.',
      'errSample': '샘플 파일을 불러오지 못했습니다.',
      'errExport': 'PDF를 만드는 중 문제가 생겼습니다. DPI를 낮춰 다시 시도해 보세요.',
      'fileMeta': '{pages}페이지 · {size} KB · 기기에서만 처리',
      'pageLabel': '{i}페이지', 'pageSize': '{w} × {h} pt', 'pageAreas': '상자 {n}개',
      'removeBox': '이 상자 삭제',
      'statusCleared': '모든 상자를 지웠습니다.'
    }
  };

  var TYPE_LABELS = {
    en: { email: 'Email', card: 'Card', ssn: 'SSN', ein: 'EIN', phone: 'US phone', routing: 'Routing no.', account: 'Account no.', rrn: 'RRN (주민등록번호)', phone_kr: 'Korean phone', brn: 'Business no.', account_kr: 'Bank account (KR)', manual: 'Manual box' },
    ko: { email: '이메일', card: '카드번호', ssn: '미국 SSN', ein: '미국 EIN', phone: '미국 전화번호', routing: '라우팅 번호', account: '계좌번호(미국)', rrn: '주민등록번호', phone_kr: '한국 전화번호', brn: '사업자등록번호', account_kr: '계좌번호(한국)', manual: '직접 지정' }
  };

  var TYPE_ORDER = ['ssn', 'ein', 'card', 'email', 'phone', 'routing', 'account', 'rrn', 'phone_kr', 'brn', 'account_kr', 'manual'];

  // ------------------------------------------------------------------ state
  var state = {
    lang: 'en',
    pdfDoc: null,
    fileName: '',
    pdfBytes: 0,
    pages: [],
    masks: [],
    nextId: 1,
    busy: false,
    statusMode: 'key',
    statusInfo: { key: 'statusLoading', kind: '', params: {} },
    lastExport: null
  };

  function $(id) { return document.getElementById(id); }

  function t(key) {
    var d = I18N[state.lang] || I18N.en;
    if (d[key] != null) return d[key];
    if (I18N.en[key] != null) return I18N.en[key];
    return key;
  }

  function fmt(tpl, params) {
    if (!params) return tpl;
    return tpl.replace(/\{(\w+)\}/g, function (m, k) {
      return params[k] != null ? String(params[k]) : m;
    });
  }

  function typeLabel(type) {
    var d = TYPE_LABELS[state.lang] || TYPE_LABELS.en;
    return d[type] || type;
  }

  // ------------------------------------------------------------------ i18n apply
  function applyI18n() {
    document.documentElement.lang = state.lang;
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute('data-i18n');
      var d = I18N[state.lang];
      if (d[k] != null) nodes[i].textContent = d[k];
    }
    var phNodes = document.querySelectorAll('[data-i18n-ph]');
    for (var pi = 0; pi < phNodes.length; pi++) {
      var pk = phNodes[pi].getAttribute('data-i18n-ph');
      if (d[pk] != null) phNodes[pi].setAttribute('placeholder', d[pk]);
    }
    var ariaNodes = document.querySelectorAll('[data-i18n-aria]');
    for (var ai = 0; ai < ariaNodes.length; ai++) {
      var ak = ariaNodes[ai].getAttribute('data-i18n-aria');
      if (d[ak] != null) ariaNodes[ai].setAttribute('aria-label', d[ak]);
    }
    var htmlNodes = document.querySelectorAll('[data-i18n-html]');
    for (var j = 0; j < htmlNodes.length; j++) {
      var hk = htmlNodes[j].getAttribute('data-i18n-html');
      var dd = I18N[state.lang];
      if (dd[hk] != null) htmlNodes[j].innerHTML = dd[hk];
    }
    var btns = document.querySelectorAll('.lang-btn');
    for (var b = 0; b < btns.length; b++) {
      var on = btns[b].getAttribute('data-lang') === state.lang;
      btns[b].classList.toggle('active', on);
      btns[b].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    document.title = t('meta-title');
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', t('meta-desc'));
    if (state.statusMode === 'summary' && state.pdfDoc) showSummaryStatus();
    else if (state.statusInfo && state.statusInfo.key) renderStatusInfo();
    updateDynamicTexts();
  }

  function renderStatusInfo() {
    var s = state.statusInfo;
    var msg = fmt(t(s.key), s.params || {});
    setStatusText(msg, s.kind || '');
    /* 파일을 열기 전(작업 영역이 숨겨진 상태)의 오류는 드롭존 바로 아래에도 크게 보여 준다 */
    setDropErr((s.kind === 'err' && $('workspace').hidden) ? msg : '');
  }

  function setDropErr(text) {
    var el = $('dropErr');
    if (!el) return;
    if (text) {
      el.textContent = text; el.hidden = false;
      try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ }
    } else { el.textContent = ''; el.hidden = true; }
  }

  function updateDynamicTexts() {
    if (state.pdfDoc) {
      $('fileMeta').textContent = fmt(t('fileMeta'), { pages: state.pages.length, size: Math.max(1, Math.round(state.pdfBytes / 1024)) });
      for (var i = 0; i < state.pages.length; i++) {
        var p = state.pages[i];
        if (p.labelEl) p.labelEl.textContent = fmt(t('pageLabel'), { i: p.index + 1 });
        if (p.countEl) {
          var c = state.masks.filter(function (m) { return m.page === p.index; }).length;
          p.countEl.textContent = c ? fmt(t('pageAreas'), { n: c }) : '';
        }
        if (p.overlay) {
          var boxes = p.overlay.querySelectorAll('.mask:not(.drawing)');
          for (var k = 0; k < boxes.length; k++) {
            var id = Number(boxes[k].getAttribute('data-id'));
            var mask = findMask(id);
            if (mask) {
              boxes[k].title = typeLabel(mask.type) + (mask.text ? ': ' + mask.text : '');
              var tag = boxes[k].querySelector('.mask-tag');
              if (tag) tag.textContent = typeLabel(mask.type);
              var del = boxes[k].querySelector('.mask-del');
              if (del) {
                del.setAttribute('aria-label', t('removeBox') + ' — ' + typeLabel(mask.type));
                del.title = t('removeBox');
              }
            }
          }
        }
      }
    }
    $('downloadLabel').textContent = t('download-btn');
  }

  function setLang(lang) {
    if (lang !== 'en' && lang !== 'ko') return;
    state.lang = lang;
    try { localStorage.setItem('pdfredactor.lang', lang); } catch (e) { /* private mode */ }
    applyI18n();
  }

  // ------------------------------------------------------------------ status
  function setStatusText(text, kind) {
    var el = $('status');
    el.textContent = text || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }

  function setStatusKey(key, kind, params) {
    state.statusMode = 'key';
    state.statusInfo = { key: key, kind: kind || '', params: params || {} };
    renderStatusInfo();
  }

  function buildBreakdown() {
    var counts = {};
    for (var i = 0; i < state.masks.length; i++) {
      var ty = state.masks[i].type;
      counts[ty] = (counts[ty] || 0) + 1;
    }
    var parts = [];
    for (var k = 0; k < TYPE_ORDER.length; k++) {
      var ty2 = TYPE_ORDER[k];
      if (counts[ty2]) parts.push(typeLabel(ty2) + ' ×' + counts[ty2]);
    }
    return parts.join(', ');
  }

  function showSummaryStatus() {
    if (!state.pdfDoc) return;
    var n = state.masks.length;
    state.statusMode = 'summary';
    setDropErr('');
    if (n === 0) setStatusText(t('statusNoMatch'), 'warn');
    else setStatusText(fmt(t('statusReady'), { n: n, breakdown: buildBreakdown() }), 'ok');
  }

  // ------------------------------------------------------------------ masks
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function findMask(id) {
    for (var i = 0; i < state.masks.length; i++) if (state.masks[i].id === id) return state.masks[i];
    return null;
  }

  function addAutoMask(pageObj, f) {
    var padX = 1.6, padY = 1.1;
    var x0 = clamp(f.x0 - padX, 0, pageObj.width);
    var y0 = clamp(f.y0 - padY, 0, pageObj.height);
    var x1 = clamp(f.x1 + padX, 0, pageObj.width);
    var y1 = clamp(f.y1 + padY, 0, pageObj.height);
    if (x1 - x0 < 1 || y1 - y0 < 1) return;
    state.masks.push({ id: state.nextId++, page: pageObj.index, source: 'auto', type: f.type, text: f.text || '', x0: x0, y0: y0, x1: x1, y1: y1 });
  }

  function removeMask(id) {
    state.masks = state.masks.filter(function (m) { return m.id !== id; });
    refreshOverlays();
    updateSummary();
    showSummaryStatus();
  }

  function refreshOverlays() {
    for (var i = 0; i < state.pages.length; i++) renderOverlay(state.pages[i]);
  }

  function renderOverlay(p) {
    var ov = p.overlay;
    if (!ov) return;
    var olds = ov.querySelectorAll('.mask:not(.drawing)');
    for (var i = 0; i < olds.length; i++) olds[i].remove();
    var count = 0;
    for (var k = 0; k < state.masks.length; k++) {
      var m = state.masks[k];
      if (m.page !== p.index) continue;
      count++;
      var el = document.createElement('div');
      var wPt = m.x1 - m.x0;
      el.className = 'mask ' + (m.source === 'manual' ? 'manual' : 'auto') + (wPt >= 44 ? ' wide' : '');
      el.setAttribute('data-id', String(m.id));
      el.style.left = (m.x0 / p.width * 100) + '%';
      el.style.top = (m.y0 / p.height * 100) + '%';
      el.style.width = ((m.x1 - m.x0) / p.width * 100) + '%';
      el.style.height = ((m.y1 - m.y0) / p.height * 100) + '%';
      el.title = typeLabel(m.type) + (m.text ? ': ' + m.text : '');
      var tag = document.createElement('span');
      tag.className = 'mask-tag';
      tag.textContent = typeLabel(m.type);
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'mask-del';
      del.textContent = '×';
      del.title = t('removeBox');
      del.setAttribute('aria-label', t('removeBox') + ' — ' + typeLabel(m.type));
      (function (maskId) {
        del.addEventListener('click', function (ev) {
          ev.stopPropagation();
          removeMask(maskId);
        });
      })(m.id);
      el.appendChild(tag);
      el.appendChild(del);
      ov.appendChild(el);
    }
    if (p.countEl) p.countEl.textContent = count ? fmt(t('pageAreas'), { n: count }) : '';
  }

  function updateSummary() {
    var n = state.masks.length;
    var btn = $('downloadBtn');
    btn.disabled = state.busy || !state.pdfDoc || n === 0;
    var badge = $('downloadCount');
    badge.hidden = n === 0;
    badge.textContent = String(n);
    if (state.pdfDoc) {
      $('fileMeta').textContent = fmt(t('fileMeta'), { pages: state.pages.length, size: Math.max(1, Math.round(state.pdfBytes / 1024)) });
    }
  }

  // ------------------------------------------------------------------ text items → lines
  function itemsFromTextContent(tc, vp1) {
    var items = [];
    var list = (tc && tc.items) || [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it || typeof it.str !== 'string' || !it.str.length) continue;
      var tx = window.pdfjsLib.Util.transform(vp1.transform, it.transform);
      var fh = Math.hypot(tx[2], tx[3]) || it.height || 10;
      var len = Math.hypot(tx[0], tx[1]) || fh;
      var ax = tx[0] / len, ay = tx[1] / len;
      var w = (it.width || 0) * vp1.scale;
      var px = tx[4], py = tx[5];
      var ux = ay, uy = -ax; // "up" perpendicular to the text advance direction
      var topH = fh * 0.85, botH = fh * 0.2;
      var xs = [px + ux * topH, px - ux * botH, px + ax * w + ux * topH, px + ax * w - ux * botH];
      var ys = [py + uy * topH, py - uy * botH, py + ay * w + uy * topH, py + ay * w - uy * botH];
      items.push({
        str: it.str,
        x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs),
        yTop: Math.min.apply(null, ys), yBottom: Math.max.apply(null, ys),
        baseline: py
      });
    }
    return items;
  }

  function getEnabledTypes() {
    var boxes = document.querySelectorAll('.presets input[type="checkbox"]');
    var out = [];
    for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) out.push(boxes[i].getAttribute('data-type'));
    return out;
  }

  function redetect() {
    if (!state.pdfDoc) return;
    state.masks = state.masks.filter(function (m) { return m.source === 'manual'; });
    var enabled = getEnabledTypes();
    for (var i = 0; i < state.pages.length; i++) {
      var p = state.pages[i];
      var found = D.detect(p.lines, enabled);
      for (var k = 0; k < found.length; k++) addAutoMask(p, found[k]);
    }
    refreshOverlays();
    updateSummary();
    showSummaryStatus();
  }

  // ------------------------------------------------------------------ pointer drawing on overlay
  var drag = null;

  function toPt(p, ov, clientX, clientY) {
    var r = ov.getBoundingClientRect();
    var x = ((clientX - r.left) / Math.max(1, r.width)) * p.width;
    var y = ((clientY - r.top) / Math.max(1, r.height)) * p.height;
    return { x: clamp(x, 0, p.width), y: clamp(y, 0, p.height) };
  }

  function positionTemp(d) {
    var p = d.p;
    var x0 = Math.min(d.start.x, d.cur.x), x1 = Math.max(d.start.x, d.cur.x);
    var y0 = Math.min(d.start.y, d.cur.y), y1 = Math.max(d.start.y, d.cur.y);
    d.temp.style.left = (x0 / p.width * 100) + '%';
    d.temp.style.top = (y0 / p.height * 100) + '%';
    d.temp.style.width = ((x1 - x0) / p.width * 100) + '%';
    d.temp.style.height = ((y1 - y0) / p.height * 100) + '%';
  }

  function attachOverlayHandlers(p) {
    var ov = p.overlay;
    ov.addEventListener('pointerdown', function (e) {
      if (state.busy || state.exporting) return;
      if (e.target !== ov) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      var start = toPt(p, ov, e.clientX, e.clientY);
      var temp = document.createElement('div');
      temp.className = 'mask drawing';
      drag = { p: p, ov: ov, start: start, cur: start, temp: temp, pointerId: e.pointerId };
      ov.appendChild(temp);
      positionTemp(drag);
      try { ov.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    ov.addEventListener('pointermove', function (e) {
      if (!drag || drag.p !== p) return;
      drag.cur = toPt(p, ov, e.clientX, e.clientY);
      positionTemp(drag);
    });
    function finish(e) {
      if (!drag || drag.p !== p) return;
      var d = drag;
      drag = null;
      try { ov.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (d.temp && d.temp.parentNode) d.temp.parentNode.removeChild(d.temp);
      if (e.type === 'pointercancel') return;
      var x0 = Math.min(d.start.x, d.cur.x), x1 = Math.max(d.start.x, d.cur.x);
      var y0 = Math.min(d.start.y, d.cur.y), y1 = Math.max(d.start.y, d.cur.y);
      if (x1 - x0 >= 4 && y1 - y0 >= 4) {
        state.masks.push({ id: state.nextId++, page: p.index, source: 'manual', type: 'manual', text: '', x0: x0, y0: y0, x1: x1, y1: y1 });
        refreshOverlays();
        updateSummary();
        showSummaryStatus();
      }
    }
    ov.addEventListener('pointerup', finish);
    ov.addEventListener('pointercancel', finish);
  }

  // ------------------------------------------------------------------ load PDF
  function resetWorkspaceDom() {
    state.pages = [];
    state.masks = [];
    state.pdfDoc = null;
    var pagesEl = $('pages');
    if (pagesEl) pagesEl.innerHTML = '';
    $('workspace').hidden = true;
    $('dropCard').hidden = false;
    $('dropzone').classList.remove('dragover');
    setDropErr('');
    var prog = $('progress');
    if (prog) prog.hidden = true;
    drag = null;
  }

  function setBusy(b) {
    state.busy = b;
    var btn = $('downloadBtn');
    if (btn) btn.disabled = b || !state.pdfDoc || state.masks.length === 0;
    var ovs = document.querySelectorAll('.overlay');
    for (var i = 0; i < ovs.length; i++) ovs[i].classList.toggle('exporting', b);
  }

  function setProgress(i, n) {
    var prog = $('progress');
    if (!prog) return;
    if (n <= 0) { prog.hidden = true; return; }
    prog.hidden = false;
    var pct = Math.max(0, Math.min(100, Math.round((i / n) * 100)));
    $('progressBar').style.width = pct + '%';
  }

  async function openPdf(arrayBuffer, name) {
    if (state.busy) return;
    if (!window.pdfjsLib) { setStatusKey('errPdf', 'err'); return; }
    state.busy = true;
    setStatusKey('statusLoading', '');
    var doc;
    try {
      var task = window.pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer), isEvalSupported: false });
      doc = await task.promise;
    } catch (e) {
      state.busy = false;
      var isPw = e && (e.name === 'PasswordException' || /password/i.test(String(e.message || '')));
      setStatusKey(isPw ? 'errPassword' : 'errPdf', 'err');
      return;
    }

    // reset previous doc/state, but keep the drop card hidden during load
    state.pdfDoc = doc;
    state.fileName = name || 'document.pdf';
    state.pdfBytes = arrayBuffer.byteLength;
    state.pages = [];
    state.masks = [];
    drag = null;
    $('dropCard').hidden = true;
    $('workspace').hidden = false;
    var pagesEl = $('pages');
    pagesEl.innerHTML = '';
    $('fileName').textContent = state.fileName;
    $('fileMeta').textContent = fmt(t('fileMeta'), { pages: doc.numPages, size: Math.max(1, Math.round(state.pdfBytes / 1024)) });
    setProgress(0, 0);
    $('progress').hidden = true;

    var enabled = getEnabledTypes();
    try {
      for (var i = 1; i <= doc.numPages; i++) {
        var page = await doc.getPage(i);
        var vp1 = page.getViewport({ scale: 1 });
        var pageObj = {
          index: i - 1, page: page, width: vp1.width, height: vp1.height,
          vp1: vp1, canvas: null, overlay: null, lines: [], labelEl: null, countEl: null, stage: null
        };
        try {
          var tc = await page.getTextContent();
          pageObj.lines = D.buildLines(itemsFromTextContent(tc, vp1));
        } catch (te) {
          pageObj.lines = [];
        }
        var findings = D.detect(pageObj.lines, enabled);
        for (var f = 0; f < findings.length; f++) addAutoMask(pageObj, findings[f]);

        var card = document.createElement('article');
        card.className = 'page-card';
        var head = document.createElement('div');
        head.className = 'page-head';
        var labelEl = document.createElement('span');
        labelEl.textContent = fmt(t('pageLabel'), { i: i });
        var sizeEl = document.createElement('span');
        sizeEl.textContent = fmt(t('pageSize'), { w: Math.round(vp1.width), h: Math.round(vp1.height) });
        var countEl = document.createElement('span');
        countEl.className = 'page-count';
        head.appendChild(labelEl);
        head.appendChild(sizeEl);
        head.appendChild(countEl);

        var stage = document.createElement('div');
        stage.className = 'page-stage';
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vp1.width));
        canvas.height = Math.max(1, Math.round(vp1.height));
        var overlay = document.createElement('div');
        overlay.className = 'overlay';
        overlay.setAttribute('data-page', String(i - 1));
        stage.appendChild(canvas);
        stage.appendChild(overlay);
        card.appendChild(head);
        card.appendChild(stage);
        pagesEl.appendChild(card);

        pageObj.canvas = canvas;
        pageObj.overlay = overlay;
        pageObj.labelEl = labelEl;
        pageObj.countEl = countEl;
        pageObj.stage = stage;
        attachOverlayHandlers(pageObj);
        state.pages.push(pageObj);
      }

      // ---- preview rendering (after DOM is laid out so widths are known)
      var hostW = Math.min(860, Math.max(240, (pagesEl.clientWidth || 860) - 26));
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (var pi = 0; pi < state.pages.length; pi++) {
        var pg = state.pages[pi];
        var pxScale = Math.max(0.5, (hostW / pg.width) * dpr);
        var cw = Math.max(1, Math.round(pg.width * pxScale));
        var ch = Math.max(1, Math.round(pg.height * pxScale));
        pg.canvas.width = cw;
        pg.canvas.height = ch;
        var ctx = pg.canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);
        var vp = pg.page.getViewport({ scale: cw / pg.width });
        await pg.page.render({ canvasContext: ctx, viewport: vp }).promise;
        setProgress(pi + 1, state.pages.length);
      }
    } catch (err) {
      state.busy = false;
      setProgress(0, 0);
      resetWorkspaceDom();
      setStatusKey('errPdf', 'err');
      return;
    }

    refreshOverlays();
    updateSummary();
    updateDynamicTexts();
    state.busy = false;
    updateSummary();
    showSummaryStatus();
    try {
      var ws = $('workspace');
      var tb = document.querySelector('.topbar');
      var off = (tb ? tb.getBoundingClientRect().height : 0) + 10;
      var y = ws.getBoundingClientRect().top + window.pageYOffset - off;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    } catch (e2) { /* ignore */ }
  }

  // ------------------------------------------------------------------ export (flatten)
  function canvasToJpegBytes(canvas, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) { reject(new Error('toBlob failed')); return; }
        blob.arrayBuffer().then(function (buf) { resolve(new Uint8Array(buf)); }, reject);
      }, 'image/jpeg', quality);
    });
  }

  async function exportPdf() {
    if (!state.pdfDoc || state.busy || !state.masks.length) return;
    if (!PDFLibRef) { setStatusKey('errExport', 'err'); return; }
    state.exporting = true;
    setBusy(true);
    var dpi = Number($('dpiSelect').value) || 200;
    var scale = dpi / 72;
    var n = state.pages.length;
    try {
      var outDoc = await PDFLibRef.PDFDocument.create();
      outDoc.setTitle('Redacted document');
      outDoc.setAuthor('');
      outDoc.setSubject('');
      outDoc.setKeywords([]);
      outDoc.setProducer('pdf-redactor (client-side, flattened)');
      outDoc.setCreator('pdf-redactor');
      var now = new Date();
      outDoc.setCreationDate(now);
      outDoc.setModificationDate(now);

      for (var i = 0; i < n; i++) {
        setStatusKey('statusExporting', '', { i: i + 1, n: n });
        setProgress(i, n);
        await new Promise(function (r) { setTimeout(r, 0); });
        var p = state.pages[i];
        var vp = p.page.getViewport({ scale: scale });
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.ceil(vp.width));
        c.height = Math.max(1, Math.ceil(vp.height));
        var ctx = c.getContext('2d', { alpha: false });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        await p.page.render({ canvasContext: ctx, viewport: vp }).promise;

        // Paint every active mask straight into the pixels (black, opaque).
        ctx.fillStyle = '#000000';
        var sx = c.width / p.width, sy = c.height / p.height;
        for (var k = 0; k < state.masks.length; k++) {
          var m = state.masks[k];
          if (m.page !== i) continue;
          var rx = Math.floor(m.x0 * sx);
          var ry = Math.floor(m.y0 * sy);
          var rw = Math.ceil(m.x1 * sx) - rx;
          var rh = Math.ceil(m.y1 * sy) - ry;
          ctx.fillRect(rx, ry, Math.max(1, rw), Math.max(1, rh));
        }
        var jpegBytes = await canvasToJpegBytes(c, 0.93);
        var img = await outDoc.embedJpg(jpegBytes);
        var outPage = outDoc.addPage([p.width, p.height]);
        outPage.drawImage(img, { x: 0, y: 0, width: p.width, height: p.height });
        c.width = 0;
        c.height = 0;
      }
      setProgress(n, n);
      var pdfBytes = await outDoc.save();
      var blob = new Blob([pdfBytes], { type: 'application/pdf' });
      var url = URL.createObjectURL(blob);
      var stem = state.fileName.replace(/\.pdf$/i, '') || 'document';
      var outName = stem + '-redacted.pdf';
      var a = document.createElement('a');
      a.href = url;
      a.download = outName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      state.lastExport = { name: outName, areas: state.masks.length, dpi: dpi, bytes: pdfBytes.length };
      setStatusKey('statusDone', 'ok', { name: outName, n: state.masks.length, dpi: dpi, kb: Math.max(1, Math.round(pdfBytes.length / 1024)) });
    } catch (err) {
      setStatusKey('errExport', 'err');
    } finally {
      state.exporting = false;
      setBusy(false);
      updateSummary();
      setProgress(0, 0);
    }
  }

  // ------------------------------------------------------------------ samples & file input
  async function loadSample(which) {
    if (state.busy) return;
    try {
      var res = await fetch('samples/' + which, { cache: 'force-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var buf = await res.arrayBuffer();
      await openPdf(buf, which);
    } catch (e) {
      setStatusKey('errSample', 'err');
    }
  }

  async function handleFile(file) {
    if (!file || state.busy) return;
    var okName = /\.pdf$/i.test(file.name || '') || file.type === 'application/pdf';
    if (!okName) { setStatusKey('errPdf', 'err'); return; }
    try {
      var buf = await file.arrayBuffer();
      await openPdf(buf, file.name || 'document.pdf');
    } catch (e) {
      setStatusKey('errPdf', 'err');
    }
  }

  // ------------------------------------------------------------------ wiring
  function wire() {
    var fileInput = $('fileInput');
    var dropzone = $('dropzone');
    var dropCard = $('dropCard');

    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (f) handleFile(f);
      fileInput.value = '';
    });
    dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      dropCard.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); dropzone.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dropCard.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); dropzone.classList.remove('dragover'); });
    });
    dropCard.addEventListener('drop', function (e) {
      var dt = e.dataTransfer;
      if (!dt || !dt.files || !dt.files.length) return;
      handleFile(dt.files[0]);
    });

    $('sampleEn').addEventListener('click', function () { loadSample('sample-en.pdf'); });
    $('sampleKo').addEventListener('click', function () { loadSample('sample-ko.pdf'); });

    $('redoBtn').addEventListener('click', function () {
      if (state.busy) return;
      fileInput.click();
    });
    $('resetBtn').addEventListener('click', function () {
      if (state.busy) return;
      resetWorkspaceDom();
      state.statusMode = 'key';
      state.statusInfo = { key: '', kind: '', params: {} };
      setStatusText('', '');
    });

    var presetBoxes = document.querySelectorAll('.presets input[type="checkbox"]');
    for (var i = 0; i < presetBoxes.length; i++) {
      presetBoxes[i].addEventListener('change', function () {
        if (state.pdfDoc && !state.busy) redetect();
      });
    }

    $('clearBtn').addEventListener('click', function () {
      if (!state.pdfDoc || state.busy) return;
      state.masks = [];
      refreshOverlays();
      updateSummary();
      showSummaryStatus();
    });

    $('downloadBtn').addEventListener('click', function () { exportPdf(); });

    var langBtns = document.querySelectorAll('.lang-btn');
    for (var j = 0; j < langBtns.length; j++) {
      langBtns[j].addEventListener('click', function () {
        setLang(this.getAttribute('data-lang'));
      });
    }
  }

  function init() {
    var saved = null;
    try { saved = localStorage.getItem('pdfredactor.lang'); } catch (e) { /* ignore */ }
    var nav = (navigator.language || 'en').toLowerCase();
    state.lang = (saved === 'ko' || saved === 'en') ? saved : (nav.indexOf('ko') === 0 ? 'ko' : 'en');
    wire();
    applyI18n();
    state.statusMode = 'key';
    state.statusInfo = { key: '', kind: '', params: {} };
    setStatusText('', '');
    setDropErr('');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
