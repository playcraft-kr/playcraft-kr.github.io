// ELIX in Zany Studio (request #239): luke's own AI "ELIX" (made only from code, no outside AI) is now the Studio's helper.
// ELIX talks first: who it is, feelings, jokes, math, time and date, quick quizzes and facts (preview/elix/kb.js, loaded
// when the Studio is idle). Anything about making or changing games goes to the game engine in preview/echo.js, which
// keeps every game power (3D and 2D games, questions first, "not X", sports, "add 5 trees", code help, Smart ELIX).
// Everything runs in this browser: nothing typed is sent anywhere. The gold hologram core is drawn here (from ELIX's Holo).
// Loaded by app.js after echo.js; window.ZanyEcho stays (old callers), window.ZanyElix is the same helper plus talk().
(function () {
  const G = window.ZanyEcho; if (!G || G.elix) return;
  const me = document.currentScript && document.currentScript.src || '';
  const base = me.replace(/elix\.js(?:\?.*)?$/, ''), ver = (me.match(/[?&]v=(\w+)/) || [])[1] || '1';
  const SAY = (K, ko, en) => K ? ko : en, R = a => a[Math.floor(Math.random() * a.length)];
  const isKo = t => /[가-힣ㄱ-ㅎ]/.test(t);
  const jong = w => { const c = String(w).trim().slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 !== 0 : /[0136789]$/.test(String(w).trim()); };
  const ieyo = w => w + (jong(w) ? '이에요' : '예요'), ieosseo = w => w + (jong(w) ? '이었어요' : '였어요');

  // ---------- knowledge (lazy) ----------
  let KB = null, kbLoading = false;
  function loadKB() {
    if (KB || kbLoading) return; kbLoading = true;
    const s = document.createElement('script'); s.src = base + 'kb.js?v=' + ver; s.async = true;
    s.onload = () => { const k = window.ZanyElixKB; if (k) KB = index(k); }; s.onerror = () => { kbLoading = false; };
    document.head.append(s);
  }
  const norm = s => String(s || '').toLowerCase().replace(/[“”"'‘’`?!.,~…:;()]/g, ' ').replace(/\s+/g, ' ').trim();
  function index(k) {
    const al = [];
    for (const lang of ['ko', 'en']) (k[lang] || []).forEach((e, i) => e[0].split('|').forEach(n => { n = norm(n); if (n) al.push({ n, nz: n.replace(/\s+/g, ''), lang, e }); }));
    al.sort((a, b) => b.nz.length - a.nz.length); // longest names first ("블랙홀" before "블랙")
    return { al };
  }
  // the thing a question asks about: "목성이 뭐야" → 목성, "what is a black hole" → black hole
  const KSUF = /(?:이란|란|이라는\s*건|라는\s*건|이라는\s*게|라는\s*게|은|는|이|가|을|를|에\s*대해서?|에\s*대한|에\s*관해서?|이야|야|예요|이에요)$/;
  function subject(t) {
    let m = t.match(/^(?:what(?:'s| is| are| was| were)|who (?:is|was|were)|tell me (?:about|a fact about|something about)|do you know (?:about|what)|facts? about)\s+(?:an?\s+|the\s+)?(.+?)\s*\??$/i);
    if (m) return { s: m[1], en: true };
    m = t.match(/^(.+?)\s*(?:이|가|은|는|이란|란)?\s*(?:뭐야|뭐예요|뭔가요|뭐지|뭐임|무엇인가요|무엇이야|뭐니|누구야|누구예요|누구인가요|에\s*대해\s*(?:알려|말해|설명해)\s*(?:줘|주세요|줄래)?|알려\s*(?:줘|주세요|줄래)|설명해\s*(?:줘|주세요|줄래))\s*\??$/);
    if (m) return { s: m[1].replace(KSUF, '').trim(), en: false };
    return null;
  }
  function lookup(s) {
    if (!KB) return null; const q = norm(s), qz = q.replace(/\s+/g, '');
    if (!qz) return null;
    return KB.al.find(a => a.nz === qz) || KB.al.find(a => a.nz.length >= 2 && (qz === a.nz + '은' || qz.startsWith(a.nz) && qz.length - a.nz.length <= 2)) || null;
  }

  // ---------- small tools ----------
  const KNUM = { 영: 0, 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9, 십: 10, 하나: 1, 둘: 2, 셋: 3, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 백: 100 };
  const ENUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, hundred: 100 };
  // "12 곱하기 8", "what is 7 times 6", "(3+4)*2" → a number; null if it isn't math
  function calc(t) {
    let s = ' ' + t.toLowerCase() + ' ';
    s = s.replace(/what(?:'s| is)|how much is|calculate|equals?|=|\?|는|은|몇이야|몇이에요|얼마야|얼마예요|뭐야|계산해\s*줘|계산|해\s*줘/g, ' ');
    s = s.replace(/더하기|플러스|plus|add/g, '+').replace(/빼기|마이너스|minus/g, '-').replace(/곱하기|times|multiplied by|x(?=\s*\d)|×/g, '*').replace(/나누기|divided by|÷/g, '/').replace(/제곱/g, '^2');
    s = s.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|hundred)\b/g, w => ENUM[w]);
    s = s.replace(/(^|[\s+\-*/(])(하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|열|영|일|이|삼|사|오|육|칠|팔|구|십|백)(?=[\s+\-*/)]|$)/g, (x, a, w) => a + KNUM[w]);
    s = s.replace(/\s+/g, '');
    if (!/^[\d.+\-*/^()]+$/.test(s) || !/\d[+\-*/^]+[\d(]|\)\s*[+\-*/^]/.test(s)) return null;
    let i = 0; const peek = () => s[i], num = () => { const m = s.slice(i).match(/^\d+(?:\.\d+)?/); if (!m) throw 0; i += m[0].length; return +m[0]; };
    const prim = () => { if (peek() === '-') { i++; return -prim(); } if (peek() === '(') { i++; const v = add(); if (s[i++] !== ')') throw 0; return v; } return num(); };
    const pw = () => { const b = prim(); if (peek() === '^') { i++; return Math.pow(b, pw()); } return b; };
    const mul = () => { let v = pw(); while (peek() === '*' || peek() === '/') { const o = s[i++], r = pw(); v = o === '*' ? v * r : v / r; } return v; };
    const add = () => { let v = mul(); while (peek() === '+' || peek() === '-') { const o = s[i++], r = mul(); v = o === '+' ? v + r : v - r; } return v; };
    try { const v = add(); if (i !== s.length || !isFinite(v)) return null; return Math.round(v * 1e6) / 1e6; } catch { return null; }
  }
  const WD = ['일', '월', '화', '수', '목', '금', '토'], WE = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const JOKES = {
    ko: ['바다가 갑자기 웃은 이유는? 파도가 간지럽혀서! 🌊', '세상에서 제일 뜨거운 과일은? 천도복숭아! 🍑', '컴퓨터가 제일 좋아하는 과자는? 칩! 💾', '눈사람이 제일 싫어하는 계절은? 녹는 여름이요! ⛄', '로봇이 배고프면 먹는 건? 볼트 비빔밥! 🤖', '자동차가 제일 무서워하는 말은? "펑크 났다!" 🚗', '게임 속 캐릭터가 계단을 좋아하는 이유는? 레벨 업이 되니까! 🎮', '별이 학교에 안 가는 이유는? 이미 반짝반짝 빛나니까! ⭐'],
    en: ['Why did the computer go to the doctor? It had a virus! 💾', 'What do you call a sleeping dinosaur? A dino-snore! 🦖', 'Why did the cookie go to the nurse? It felt crummy! 🍪', 'What did the ocean say to the beach? Nothing, it just waved! 🌊', 'Why do robots never get scared? They have nerves of steel! 🤖', 'Why was the math book sad? It had too many problems! 📘', 'What game do stars play? Twinkle tag! ⭐', 'Why did the game character bring a ladder? To reach the next level! 🎮'],
  };
  const QUIZ = [
    ['태양계에서 가장 큰 행성은?', 'Which is the biggest planet?', /목성|jupiter/i, '목성', 'Jupiter'],
    ['다리가 8개인 바다 동물은?', 'Which sea animal has eight arms?', /문어|octopus/i, '문어', 'An octopus'],
    ['물은 몇 도에서 얼까요? (섭씨)', 'At what temperature (°C) does water freeze?', /^\s*(?:0|영|zero)\s*(?:도|°c|c|degrees?)?\s*$/i, '0도', '0°C'],
    ['땅 위에서 가장 빠른 동물은?', 'What is the fastest land animal?', /치타|cheetah/i, '치타', 'The cheetah'],
    ['빨간 행성이라고 불리는 행성은?', 'Which planet is called the red planet?', /화성|mars/i, '화성', 'Mars'],
    ['식물이 햇빛으로 양분을 만드는 것을 뭐라고 할까요?', 'What is it called when plants make food from sunlight?', /광합성|photosynthesis/i, '광합성', 'Photosynthesis'],
    ['어른의 뼈는 몇 개일까요?', 'How many bones does an adult have?', /206|이백육/, '206개', '206'],
    ['지구에서 가장 큰 바다는?', 'What is the biggest ocean?', /태평양|pacific/i, '태평양', 'The Pacific'],
  ];
  const CTX = { quiz: null, talks: 0 };

  // ---------- what ELIX says by itself (null = it's about games, the engine answers) ----------
  // anything about making, changing or coding games goes to the engine
  const GAMEY = /만들|만들어|게임|game|\bmake\b|\bbuild\b|\bcreate\b|\badd\b|넣어|추가|놓아|바꿔|바꾸|change|\bturn\b|\bremove\b|지워|빼\s*줘|없애|boss|보스|level|레벨|faster|slower|빠르|느리|harder|easier|어렵|쉽게|\bundo\b|되돌|취소|code|코드|explain|설명해|idea|아이디어|timer|타이머|theme|테마|color|colou?r|색깔|색으로|neon|네온|jump|점프|enemy|enemies|적을|robot|zombie|좀비|night|밤으로|낮으로|day\b|sunset|노을|tree|나무|coin|동전|my-code|recipe|publish|올려|help|도와|what can you do|뭐\s*할\s*수/i;
  function talk(raw, st) {
    const t = String(raw || '').trim(), K = isKo(t) || (!/[a-z]/i.test(t) && /^ko/i.test(navigator.language || '')), low = t.toLowerCase();
    if (!t || (G.asking && G.asking())) return null;
    if (!KB && window.ZanyElixKB) KB = index(window.ZanyElixKB);
    CTX.talks++;
    // a quiz answer
    if (CTX.quiz) {
      const q = CTX.quiz; CTX.quiz = null;
      if (/^(?:몰라|모르겠|힌트|포기|i don'?t know|no idea|give up|pass)/i.test(t)) return SAY(K, `정답은 ${ieyo(q[3])}! 다음 문제 원하면 "퀴즈"라고 말해 줘요.`, `The answer is ${q[4]}! Say "quiz" for another one.`);
      if (q[2].test(t)) return SAY(K, `딩동댕! 🎉 정답은 ${ieyo(q[3])}. 하나 더? "퀴즈"라고 말해 줘요.`, `Correct! 🎉 It's ${q[4]}. Want another? Say "quiz".`);
      if (!GAMEY.test(t) && !subject(t) && !/[?？]\s*$/.test(t) && t.length < 40) return SAY(K, `아쉬워요! 정답은 ${ieosseo(q[3])}. 다시 도전하려면 "퀴즈"!`, `Not quite! It was ${q[4]}. Say "quiz" to try another.`);
    }
    // who ELIX is
    if (/(?:who|what) are you|what(?:'s| is) your name|your name|are you (?:an? )?(?:ai|robot|real|human|person)|what is elix|who is elix|tell me about (?:you|yourself)|너\s*(?:는|넌)?\s*(?:누구|뭐야|정체)|넌\s*누구|이름이\s*뭐|이름\s*뭐야|엘릭스\s*(?:가|는|야)?\s*(?:누구|뭐)|너\s*AI|인공지능이야|사람이야|자기\s*소개/i.test(t))
      return SAY(K, '저는 엘릭스(ELIX)예요! ✦ 다른 회사의 AI를 빌려 쓰지 않고, 처음부터 코드로만 만든 AI예요. 이 브라우저 안에서만 생각해서, 여기 쓴 말은 어디에도 보내지 않아요.\n같이 게임을 만들고, 궁금한 것에 답하고, 퀴즈도 내요. "좀비 게임 만들어줘"나 "목성이 뭐야?"처럼 말해 봐요!',
        'I\'m ELIX! ✦ I\'m an AI made only from code, not borrowed from some other company. I think right here in your browser, so nothing you type is sent anywhere.\nI make games with you, answer questions and give quizzes. Try "make a zombie game" or "what is Jupiter?"');
    if (/^(?:how are you|how'?s it going|how do you feel|what'?s up|잘\s*지내|기분\s*(?:어때|좋아)|뭐\s*해|뭐하고\s*있어|잘\s*있었어)/i.test(t))
      return SAY(K, R(['저는 아주 좋아요! 회로가 반짝반짝해요. ✨ 오늘은 뭘 만들어 볼까요?', '좋아요! 새 게임 아이디어가 머릿속에서 빙글빙글 돌고 있어요. 🌀 같이 만들래요?']), R(['Great! My circuits are all sparkly. ✨ What should we make today?', 'Super! Game ideas are spinning around in my core. 🌀 Want to build one?']));
    if (/^(?:bye|goodbye|see you|see ya|good ?night|잘\s*가|안녕히|바이|잘\s*자|나중에\s*봐|다음에\s*봐)[\s!.~]*$/i.test(t))
      return SAY(K, '다음에 또 만나요! 만든 게임은 저절로 저장돼요. 👋', 'See you next time! Your games save by themselves. 👋');
    if (/^(?:you'?re|you are|ur)\s+(?:so\s+)?(?:smart|cool|awesome|the best|great|amazing)|^(?:good job|nice|well done|awesome|great job)[\s!.~]*$|똑똑|최고야|대단해|멋져|잘했어|천재/i.test(t))
      return SAY(K, '고마워요! 😊 그래도 진짜 게임 디자이너는 당신이에요. 다음엔 뭘 바꿔 볼까요?', 'Thank you! 😊 You\'re the real game designer, though. What should we change next?');
    if (/(?:i'?m|i am|i feel|feeling)\s+(?:so\s+)?(?:sad|bored|tired|happy|angry|lonely|great)|^(?:bored|sad|tired)[\s!.~]*$|심심|지루|슬퍼|우울|피곤|졸려|기뻐|신나|화나|외로워/i.test(t)) {
      if (/bored|심심|지루/i.test(t)) return { say: SAY(K, '심심할 땐 게임 만들기가 최고예요! 이 중에 하나 골라 볼래요? 🎮', 'When you\'re bored, making a game is the best! Pick one? 🎮'), chips: G.ideas ? G.ideas(K, 3) : G.chips(K) };
      if (/happy|great|기뻐|신나/i.test(t)) return SAY(K, '와, 좋아요! 기분 좋은 날엔 신나는 게임이 딱이에요. 🎉', 'Yay! A happy day is perfect for a fun game. 🎉');
      if (/tired|피곤|졸려/i.test(t)) return SAY(K, '피곤하면 잠깐 쉬어도 돼요. 물 한 잔 마시고 기지개 쭉! 게임은 여기 그대로 있을게요. 💛', 'If you\'re tired, take a little break: a sip of water and a big stretch! Your game will wait right here. 💛');
      return SAY(K, '그런 날도 있어요. 💛 힘든 일이 있으면 가족이나 선생님처럼 믿는 어른에게 꼭 말해 줘요. 저는 옆에서 재밌는 게임을 같이 만들어 줄게요.', 'Some days are like that. 💛 If something is bothering you, tell a grown-up you trust, like family or a teacher. I\'ll be here to make something fun with you.');
    }
    if (/joke|make me laugh|something funny|농담|웃긴\s*(?:얘기|이야기|거)|재밌는\s*(?:얘기|이야기)|웃겨\s*줘|개그|넌센스/i.test(t)) return SAY(K, R(JOKES.ko), R(JOKES.en));
    if (/quiz|quizz|trivia|퀴즈|문제\s*(?:내|줘)/i.test(t)) { const q = R(QUIZ); CTX.quiz = q; return SAY(K, '🧠 퀴즈! ' + q[0] + '\n(모르면 "몰라"라고 해요.)', '🧠 Quiz time! ' + q[1] + '\n(Say "I don\'t know" to see the answer.)'); }
    // time and date
    if (/what time|time is it|몇\s*시(?:야|예요|에요|지|니)?|지금\s*시간/i.test(t)) { const d = new Date(), h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'); return SAY(K, `지금은 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시 ${+m}분이에요. ⏰`, `It's ${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}. ⏰`); }
    if (/what(?:'s| is) (?:the )?date|what day is (?:it|today)|today'?s date|오늘\s*(?:며칠|몇\s*일|날짜|무슨\s*요일)|며칠이야|무슨\s*요일/i.test(t)) { const d = new Date(); return SAY(K, `오늘은 ${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일이에요. 📅`, `Today is ${WE[d.getDay()]}, ${MO[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}. 📅`); }
    // math
    const v = calc(t);
    if (v !== null) { const n = v.toLocaleString('ko-KR'); return SAY(K, n + ('013678'.includes(n.slice(-1)) ? '이에요' : '예요') + '! 🧮', `That's ${v.toLocaleString('en-US')}! 🧮`); } // 영·일·삼·육·칠·팔 end in a consonant
    // facts ("more" goes on with the last thing)
    if (CTX.fact && /^(?:more|tell me more|and\??|what else|더\s*(?:알려|말해)?\s*(?:줘|주세요)?|또|그리고\??|더\s*궁금해)[\s!.~?]*$/i.test(t)) { const f = CTX.fact; return f.i < f.e.length - 1 ? facts(f.e, f.i, K) : SAY(K, '그게 제가 아는 전부예요! 다른 것도 물어봐요. ✦', 'That\'s all I know about it! Ask me something else. ✦'); }
    if (GAMEY.test(t)) return null;
    const sj = subject(t);
    if (sj) {
      if (!KB) { loadKB(); return null; }
      const hit = lookup(sj.s);
      if (hit) {
        // the same thing in the asked language when there is one ("jupiter이 뭐야" → the Korean facts about 목성)
        const want = K ? 'ko' : 'en', twin = hit.lang === want ? hit : KB.al.find(a => a.lang === want && a.e !== hit.e && a.e[0].split('|').some(n => hit.e[0].split('|').some(m => norm(m) === norm(n))));
        const e = (twin || hit).e, i0 = CTX.fact && CTX.fact.e === e ? CTX.fact.i : 0;
        return facts(e, i0 >= e.length - 1 ? 0 : i0, K);
      }
      if (/^(?:이게|이거|그게|그거|저게|저거|여기|this|that|it|these|those)$/i.test(sj.s.trim())) return null;
      if (sj.s.length <= 24 && !/[0-9]/.test(sj.s)) return SAY(K, `“${sj.s.slice(0, 24)}”${/[가-힣]$/.test(sj.s) && (sj.s.charCodeAt(sj.s.length - 1) - 0xAC00) % 28 ? '은' : '는'} 아직 제 지식 창고에 없어요. 저는 지어내지 않아요! 우주, 동물, 과학, 한국 같은 걸 물어보거나, 그걸로 게임을 만들어 볼까요?`, `“${sj.s.slice(0, 24)}” isn't in my knowledge yet, and I don't make things up! Ask me about space, animals or science, or shall we make a game about it?`);
    }
    return null;
  }

  function facts(e, i, K) {
    const use = e.slice(1 + i, 3 + i), next = i + use.length; CTX.fact = { e, i: next };
    return '✦ ' + use.join(' ') + (next < e.length - 1 ? SAY(K, '\n더 알고 싶으면 "더 알려줘"!', '\nSay "more" to learn more!') : '');
  }

  // ---------- ELIX in front of the engine ----------
  const reply0 = G.reply, world0 = G.world;
  G.reply = function (text, st) {
    const a = talk(text, st || {});
    if (a) { const o = typeof a === 'string' ? { say: a } : a, s = st || {}, K = isKo(text); if (!o.chips) o.chips = s.recipe && G.chips3 ? G.chips3(s.recipe, K) : s.code ? G.editChips(K) : G.chips(K); if (!s.code && !s.recipe) o.gallery = true; o.elix = true; return o; }
    const r = reply0.apply(this, arguments);
    if (r && /^(?:hi|hey|hello|yo|안녕|하이|헬로|엘릭스|elix)/i.test(String(text).trim()) && /오늘은 어떤 게임|What game should we make today/.test(r.say || '')) r.say = SAY(isKo(text), '안녕하세요! 저는 엘릭스예요. ✦ 오늘은 어떤 게임을 만들어 볼까요? 궁금한 것도 물어봐요!', 'Hi, I\'m ELIX! ✦ What game should we make today? You can ask me things too!');
    return r;
  };
  G.world = function (text, TYPES) {
    const r = world0.apply(this, arguments);
    if (r && (r.op || !r.say)) return r;
    const a = talk(text, {}); if (a) return { say: typeof a === 'string' ? a : a.say };
    return r;
  };
  G.talk = talk; G.elix = true;

  // ---------- the gold hologram core (from ELIX's Holo, made lighter for a small corner) ----------
  class Orb {
    constructor(c, o) {
      this.c = c; this.x = c.getContext('2d'); this.o = Object.assign({ segs: 150, shells: [0.55, 0.8, 1] }, o || {}); this.t = Math.random() * 9; this.busy = 0; this.pulse = 0;
      let s = 20261213; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
      this.sh = this.o.shells.map((rad, i) => ({ rad, ax: [r() - 0.5, 1, r() - 0.5], sp: (i % 2 ? -1 : 1) * (0.2 + r() * 0.3), tilt: r() * Math.PI }));
      this.seg = []; for (let i = 0; i < this.o.segs; i++) this.seg.push({ sh: Math.floor(r() * this.sh.length), lat: Math.asin(r() * 2 - 1) * 0.95, lon: r() * 6.283, len: 0.12 + r() * 0.45, b: 0.35 + r() * 0.65, ph: r() * 6.28 });
      this.resize(); this.run = false;
    }
    resize() { const d = Math.min(2, devicePixelRatio || 1), w = this.c.clientWidth || 40, h = this.c.clientHeight || 40; this.W = this.c.width = Math.max(2, Math.round(w * d)); this.H = this.c.height = Math.max(2, Math.round(h * d)); }
    rot(p, ax, a) { const [x, y, z] = p; let [u, v, w] = ax; const L = Math.hypot(u, v, w); u /= L; v /= L; w /= L; const c = Math.cos(a), s = Math.sin(a), d = (u * x + v * y + w * z) * (1 - c); return [u * d + x * c + (-w * y + v * z) * s, v * d + y * c + (w * x - u * z) * s, w * d + z * c + (-v * x + u * y) * s]; }
    start() {
      if (this.run) return; this.run = true; let last = performance.now();
      const f = now => {
        if (!this.run) return; if (!this.c.isConnected) { this.run = false; orbs.delete(this); return; }
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!document.hidden && this.c.offsetParent) { this.t += dt * (1 + this.busy * 2.5); this.pulse = Math.max(0, this.pulse - dt * 1.5); if (Math.abs(this.c.clientWidth * Math.min(2, devicePixelRatio || 1) - this.W) > 2) this.resize(); this.draw(); }
        this.raf = requestAnimationFrame(f);
      };
      this.raf = requestAnimationFrame(f);
    }
    stop() { this.run = false; cancelAnimationFrame(this.raf); }
    think(on) { this.busy = on ? 1 : 0; if (!on) this.pulse = 1; }
    draw() {
      const X = this.x, W = this.W, H = this.H, cx = W / 2, cy = H / 2, R0 = Math.min(W, H) * 0.4, t = this.t, P = this.pulse + this.busy * 0.4;
      X.clearRect(0, 0, W, H); X.globalCompositeOperation = 'lighter'; X.lineCap = 'round';
      const cg = R0 * (0.3 + 0.06 * Math.sin(t * 2.1) + 0.15 * P), g = X.createRadialGradient(cx, cy, 0, cx, cy, cg * 2.4);
      g.addColorStop(0, 'rgba(255,240,200,.95)'); g.addColorStop(0.3, 'rgba(255,180,60,.5)'); g.addColorStop(1, 'rgba(255,140,20,0)'); X.fillStyle = g; X.beginPath(); X.arc(cx, cy, cg * 2.4, 0, 6.29); X.fill();
      const sr = this.sh.map(s => ({ a: t * s.sp + s.tilt, ax: s.ax })), lw = Math.max(1, W / 70);
      for (const s of this.seg) {
        const rad = R0 * this.sh[s.sh].rad, q = sr[s.sh], pts = [];
        for (let i = 0; i <= 4; i++) { const lon = s.lon + i / 4 * s.len / Math.cos(s.lat), p = this.rot([Math.cos(s.lat) * Math.cos(lon), Math.sin(s.lat), Math.cos(s.lat) * Math.sin(lon)], q.ax, q.a); pts.push([cx + p[0] * rad, cy + p[1] * rad, p[2]]); }
        const z = (pts[0][2] + pts[4][2]) / 2; let a = s.b * (0.2 + 0.8 * (z + 1) / 2) * (0.6 + 0.4 * Math.sin(t * 1.3 + s.ph)) * (1 + P * 0.7); if (z < 0) a *= 0.45;
        X.strokeStyle = z > 0.3 ? `rgba(255,226,170,${Math.min(1, a)})` : `rgba(255,170,45,${Math.min(1, a * 0.9)})`; X.lineWidth = lw * (z > 0.3 ? 0.6 : 0.45);
        X.beginPath(); X.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 5; i++) X.lineTo(pts[i][0], pts[i][1]); X.stroke();
      }
      for (let i = 0; i < 2; i++) { const rr = R0 * (0.5 + i * 0.22); X.strokeStyle = `rgba(255,${215 - i * 25},${130 - i * 40},${0.6 - i * 0.2})`; X.lineWidth = lw * (0.8 - i * 0.2); X.beginPath(); X.ellipse(cx, cy, rr, rr * (0.32 + 0.25 * Math.abs(Math.sin(t * 0.4 + i))), t * (0.6 + i * 0.3) * (i ? -1 : 1), 0, 6.29); X.stroke(); }
      X.strokeStyle = 'rgba(255,235,190,.8)'; X.lineWidth = lw * 0.7; X.beginPath(); X.arc(cx, cy, R0 * 0.3, t * 1.4, t * 1.4 + 4.2); X.stroke();
      X.globalCompositeOperation = 'source-over';
    }
  }
  const orbs = new Set();
  // a small live core in a canvas (one per chat header); low-power phones and "reduce motion" get the still CSS core
  function orb(canvas) {
    if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const o = new Orb(canvas); o.start(); orbs.add(o); for (const x of orbs) if (!x.c.isConnected) orbs.delete(x); return o;
  }
  function think(on) { for (const o of orbs) if (o.c.isConnected) o.think(on); }
  // the ELIX look for chats: the round gold avatar, and the header with the live core
  const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
  function avatar() { const s = h('span', 'cd-av elix-av'); s.setAttribute('aria-hidden', 'true'); return s; }
  function head(sub) {
    const w = h('span', 'elix-head'), c = h('canvas', 'elix-core'); c.setAttribute('aria-hidden', 'true');
    const tx = h('span', 'elix-ht'); tx.append(h('b', 'elix-name', 'ELIX'), h('small', '', sub || ''));
    w.append(c, tx); requestAnimationFrame(() => orb(c)); return w;
  }

  // styles for ELIX and the polished Studio (preview/elix/elix.css)
  if (!document.querySelector('link[data-elix]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base + 'elix.css?v=' + ver; l.dataset.elix = '1'; document.head.append(l); }
  // the knowledge loads when the browser has a free moment
  (window.requestIdleCallback || (f => setTimeout(f, 1500)))(loadKB);

  G.ui = { avatar, head, orb, think };
  window.ZanyElix = G;
})();
