(function () {
  const STORE = "yijing-daily-v1";
  const Y = window.YiJing;
  const D = window.YI_DATA;

  const state = {
    view: "today",
    libraryTab: "hex",
    query: "",
    detail: null,
    studyingDay: 1,
    lessonIndex: 0,
    lessonRecap: false,
    quizIndex: 0,
    quizPicked: null,
    quizScore: 0,
    reviewQueue: [],
    reviewIndex: 0,
    reviewOpen: false,
    practiceMode: "time",
    practice: null,
    practiceGuess: { upper: "", lower: "", moving: "" },
    practiceChecked: false
  };

  function todayStr() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function load() {
    try {
      return JSON.parse(localStorage.getItem(STORE) || "null");
    } catch (err) {
      return null;
    }
  }

  function save(data) {
    localStorage.setItem(STORE, JSON.stringify(data));
  }

  function fresh(track) {
    return {
      track: track,
      started: todayStr(),
      completed: [],
      cards: {},
      streak: 0,
      lastDone: "",
      quiz: {}
    };
  }

  let db = load();

  function lessons() {
    return D.lessonsFor(db.track);
  }

  function nextOpenDay() {
    const total = db.track;
    for (let day = 1; day <= total; day++) {
      if (!db.completed.includes(day)) return day;
    }
    return total;
  }

  function studiedToday() {
    return db.lastDone === todayStr() && db.completed.length > 0;
  }

  function currentDay() {
    if (studiedToday() && !allDone()) return Math.max.apply(null, db.completed);
    return nextOpenDay();
  }

  function allDone() {
    return db.completed.length >= db.track;
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function learnedDay() {
    const done = db.completed.length ? Math.max.apply(null, db.completed) : 0;
    const studying = state.view === "lesson" ? state.studyingDay : 0;
    return Math.max(done, studying, currentDay());
  }

  function trigramLessonMeta(t) {
    const day = learnedDay();
    const track30 = db.track === 30;
    const natureDay = track30 ? 2 : 4;
    const imageDay = track30 ? 4 : 8;
    const numberDay = track30 ? 5 : 9;
    const placeDay = track30 ? 5 : 10;
    const elementDay = track30 ? 5 : 11;
    let html = "";
    if (day >= natureDay) html += "<p>性質：" + esc(t.nature) + "</p>";
    if (day >= numberDay || day >= elementDay) {
      html += "<p>";
      if (day >= numberDay) html += "先天數 " + t.number;
      if (day >= numberDay && day >= elementDay) html += " · ";
      if (day >= elementDay) html += esc(t.wuxing);
      html += "</p>";
    }
    if (day >= imageDay || day >= placeDay) {
      html += '<p class="muted">';
      const bits = [];
      if (day >= imageDay) bits.push(t.family, t.body);
      if (day >= placeDay) bits.push("後天" + t.direction);
      html += esc(bits.join(" · ")) + "</p>";
    }
    if (!html) html = "<p>先認卦畫、卦名和卦象。</p>";
    return html;
  }

  function yaoName(n) {
    return ["", "初爻", "二爻", "三爻", "四爻", "五爻", "上爻"][n] || ("第" + n + "爻");
  }

  function guaHtml(lines, moving, large) {
    const bits = lines.map((bit, idx) => {
      const n = idx + 1;
      const cls = (bit ? "yang" : "yin") + (moving === n ? " moving" : "");
      const inner = bit ? "<span></span>" : "<span></span><span></span>";
      return '<div class="yao ' + cls + '">' + inner + "</div>";
    }).join("");
    return '<div class="gua' + (large ? " lg" : "") + '" aria-hidden="true">' + bits + "</div>";
  }

  function trigramLines(id) {
    return Y.TRIGRAM_BY_ID[id].lines;
  }

  function hexLines(id) {
    const hx = D.HEX_BY_ID[id];
    return Y.hexagramLines(hx.upper, hx.lower);
  }

  function unlockedCards() {
    const reached = db.completed.length ? Math.max.apply(null, db.completed) : 0;
    const day = Math.max(reached, studiedToday() ? 0 : nextOpenDay());
    const key = db.track === 30 ? "unlock30" : "unlock60";
    return D.cardsFor().filter((c) => c[key] <= Math.max(day, 1) && (reached >= c[key] || c[key] <= nextOpenDay()));
  }

  function cardState(id) {
    if (!db.cards[id]) db.cards[id] = { box: 0, due: todayStr(), seen: 0 };
    return db.cards[id];
  }

  function dueCards() {
    const today = todayStr();
    return unlockedCards().filter((c) => {
      const st = db.cards[c.id];
      return !st || st.due <= today;
    });
  }

  function schedule(id, remembered) {
    const st = cardState(id);
    st.seen += 1;
    if (remembered) st.box = Math.min(4, st.box + 1);
    else st.box = 0;
    const gaps = [0, 1, 2, 4, 7];
    const due = new Date();
    due.setDate(due.getDate() + gaps[st.box]);
    const m = String(due.getMonth() + 1).padStart(2, "0");
    const day = String(due.getDate()).padStart(2, "0");
    st.due = due.getFullYear() + "-" + m + "-" + day;
    if (!remembered) st.due = todayStr();
    save(db);
  }

  function markDayDone(day) {
    if (!db.completed.includes(day)) db.completed.push(day);
    const today = todayStr();
    if (db.lastDone !== today) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const ys = y.getFullYear() + "-" + String(y.getMonth() + 1).padStart(2, "0") + "-" + String(y.getDate()).padStart(2, "0");
      db.streak = db.lastDone === ys ? db.streak + 1 : 1;
      db.lastDone = today;
    }
    unlockedCards().forEach((c) => cardState(c.id));
    save(db);
  }

  function nav(active) {
    const items = [
      ["today", "今日"],
      ["review", "溫習"],
      ["library", "卦典"],
      ["practice", "練習"],
      ["progress", "進度"]
    ];
    return '<nav class="nav">' + items.map(([id, label]) => {
      return '<button class="' + (active === id ? "active" : "") + '" data-go="' + id + '">' + label + "</button>";
    }).join("") + "</nav>";
  }

  function shell(inner, active) {
    return '<div class="shell">' + inner + "</div>" + (active ? nav(active) : "");
  }

  function renderOnboarding() {
    return shell(
      '<header class="topbar"><div><p class="kicker">每日一課</p><h1 class="brand">易課</h1></div></header>' +
      '<section class="card"><h2>沒學過，也可以從第一課開始</h2>' +
      "<p>每日先看講解，再記重點，最後做小測。不用預先上過課。每日大約十五至二十五分鐘。</p>" +
      "<p>內容分三段：先認陰陽與八卦，再記六十四卦的上下結構，然後按梅花易數的通行規則練習起卦、互卦、變卦與體用。</p>" +
      "<p>三十日可以建立骨架，並能自己排一卦。六十日可以把卦名記得較穩，並讀過六十四卦的卦辭大意與大象。</p>" +
      '<p class="note">這是記誦與方法練習。兩個月之後，適合繼續讀爻辭與注解；還不到通曉全部《易》學，也不能把排盤結果當作對未來的保證。</p></section>' +
      '<button class="track" data-start="30"><strong>三十日</strong><br><span class="muted">每日份量較密，先求會認、會排。</span></button>' +
      '<button class="track" data-start="60"><strong>六十日</strong><br><span class="muted">每日較從容，卦義讀得完整一些。</span></button>'
    );
  }

  function renderToday() {
    const day = currentDay();
    const lesson = lessons()[day - 1];
    const doneToday = studiedToday();
    const locked = doneToday && !allDone();
    const pct = Math.round((db.completed.length / db.track) * 100);
    const due = dueCards().length;
    const recite = lesson.recite.map((line) => "<li>" + esc(line) + "</li>").join("");
    return shell(
      '<header class="topbar"><div><p class="kicker">' + esc(lesson.stage) + " · 第 " + day + " 日 / " + db.track + '</p><h1 class="brand">易課</h1></div><div class="streak">連續 ' + db.streak + " 日</div></header>" +
      '<section class="card"><div class="progress"><span style="width:' + pct + '%"></span></div>' +
      '<p class="small muted">已完成 ' + db.completed.length + " / " + db.track + " 日</p>" +
      "<h2>" + esc(lesson.title) + "</h2><p>" + esc(lesson.goal) + "</p>" +
      '<p class="small muted">今日先看講解。讀完之後，再記下面這些。</p>' +
      "<h3>" + (locked || allDone() ? "今日要記得" : "讀完再記") + "</h3><ul class=\"steps\">" + recite + "</ul>" +
      (allDone()
        ? '<p class="note">這條路線已經走完。溫習頁會繼續安排卡片；卦典可以每日重看一卦。</p>'
        : locked
          ? '<p class="note">今日功課已完成。明日會開下一課。現在可以溫習卡片，或重看今日內容。</p><button class="btn secondary block" data-action="start-lesson">重看今日功課</button>'
          : '<button class="btn block" data-action="start-lesson">開始今日講解</button>') +
      "</section>" +
      '<section class="card"><h3>溫習</h3><p class="muted">今日到期 ' + due + " 張。先自己說，再翻開。</p>" +
      '<button class="btn secondary block" data-go="review"' + (due ? "" : " disabled") + ">開始溫習</button></section>" +
      (doneToday && !locked ? '<p class="small muted center">今日功課已完成。</p>' : "") +
      '<p class="note">梅花易數在這裡是傳統方法課，用來核對取數與體用，不作決策依據。</p>',
      "today"
    );
  }

  function renderLesson() {
    const day = state.studyingDay;
    const lesson = lessons()[day - 1];
    const card = lesson.cards[state.lessonIndex];
    const total = lesson.cards.length;
    let body = "";
    if (state.lessonRecap || !card) {
      const recite = lesson.recite.map((line) => "<li>" + esc(line) + "</li>").join("");
      body = '<section class="card"><p class="kicker">講解讀完</p><h2>先用自己的話說一次</h2>' +
        "<p>不用一次背熟。說得出大意，就可以做小測；說不出，可以重看講解。</p>" +
        '<ul class="steps">' + recite + "</ul>" +
        '<button class="btn block" data-action="start-quiz">開始小測</button>' +
        '<button class="btn ghost block mt" data-action="restart-lesson">重看今日講解</button></section>';
    } else if (card.type === "read") {
      body = '<section class="card"><p class="kicker">講解 ' + (state.lessonIndex + 1) + " / " + total + "</p><h2>" + esc(card.title) + "</h2>" +
        card.body.map((p) => "<p>" + esc(p) + "</p>").join("") + "</section>";
    } else if (card.type === "yao") {
      body = '<section class="card"><p class="kicker">講解 ' + (state.lessonIndex + 1) + " / " + total + "</p><h2>" + esc(card.title) + "</h2>" +
        '<div class="yao-demo">' + guaHtml(card.lines, 0, true) + "</div>" +
        card.body.map((p) => "<p>" + esc(p) + "</p>").join("") + "</section>";
    } else if (card.type === "trigram") {
      const t = Y.TRIGRAM_BY_ID[card.id];
      body = '<section class="card"><p class="kicker">講解 ' + (state.lessonIndex + 1) + " / " + total + '</p><div class="gua-wrap">' +
        guaHtml(t.lines, 0, true) + "<div><h2>" + esc(t.name) + "為" + esc(t.xiang) + "</h2>" +
        trigramLessonMeta(t) + "</div></div>" +
        '<p class="small muted">三爻由下而上畫。看的時候先說最下一爻。</p></section>';
    } else if (card.type === "hex") {
      const hx = D.HEX_BY_ID[card.id];
      const up = Y.TRIGRAM_BY_ID[hx.upper];
      const lo = Y.TRIGRAM_BY_ID[hx.lower];
      const glossReady = state.studyingDay >= (db.track === 30 ? 25 : 46);
      body = '<section class="card"><p class="kicker">第 ' + hx.id + " 卦 · 講解 " + (state.lessonIndex + 1) + " / " + total + '</p><div class="gua-wrap">' +
        guaHtml(hexLines(hx.id), 0, true) + "<div><h2>" + esc(hx.full) + "</h2><p>上" + esc(up.xiang) + " " + esc(up.name) + "，下" + esc(lo.xiang) + " " + esc(lo.name) + "</p></div></div>" +
        (glossReady
          ? '<p class="serif">' + esc(hx.gua) + "</p><p>" + esc(hx.gloss) + "</p><p class=\"small muted\">" + esc(hx.xiang) + "</p>"
          : '<p class="small muted">這一階段先記卦畫、全名、上卦和下卦。卦辭留到後面的卦義課再讀。</p>') +
        "</section>";
    } else if (card.type === "example") {
      body = '<section class="card"><p class="kicker">觀梅占</p><h2>辰年十二月十七日申時</h2>' +
        renderCast(Y.castFromNumbers(5, 12, 17, 9), true) + "</section>";
    }
    const nextLabel = card ? "下一張" : "";
    return shell(
      '<header class="topbar"><div><p class="kicker">第 ' + day + " 日</p><h1 class=\"brand\">功課</h1></div>" +
      '<button class="btn ghost" data-go="today">離開</button></header>' + body +
      (card && !state.lessonRecap ? '<button class="btn block" data-action="next-card">' + (state.lessonIndex + 1 === total ? "讀完，先回想" : nextLabel) + "</button>" : ""),
      "today"
    );
  }

  function currentQuiz() {
    const lesson = lessons()[state.studyingDay - 1];
    return lesson.quiz;
  }

  function renderQuiz() {
    const quiz = currentQuiz();
    if (!quiz.length || state.quizIndex >= quiz.length) {
      return shell(
        '<section class="card center"><h2>小測完成</h2><p>答對 ' + state.quizScore + " / " + quiz.length + "</p>" +
        '<button class="btn block" data-action="finish-day">完成今日功課</button></section>',
        "today"
      );
    }
    const item = quiz[state.quizIndex];
    if (!item._order) {
      item._order = item.choices.map((text, idx) => ({ text, idx }));
      for (let i = item._order.length - 1; i > 0; i--) {
        const j = (i * 3 + state.quizIndex + 1) % (i + 1);
        const tmp = item._order[i];
        item._order[i] = item._order[j];
        item._order[j] = tmp;
      }
    }
    const choices = item._order.map((choice) => {
      let cls = "choice";
      if (state.quizPicked !== null) {
        if (choice.idx === item.answer) cls += " correct";
        else if (choice.idx === state.quizPicked) cls += " wrong";
      }
      return '<button class="' + cls + '" data-choice="' + choice.idx + '"' + (state.quizPicked !== null ? " disabled" : "") + ">" + esc(choice.text) + "</button>";
    }).join("");
    return shell(
      '<header class="topbar"><div><p class="kicker">小測 ' + (state.quizIndex + 1) + " / " + quiz.length + '</p><h1 class="brand">今日</h1></div></header>' +
      '<section class="card"><h2>' + esc(item.prompt) + "</h2>" + choices +
      (state.quizPicked !== null ? '<p class="mt">' + esc(item.explain) + '</p><button class="btn block" data-action="next-quiz">繼續</button>' : "") +
      "</section>",
      "today"
    );
  }

  function renderReview() {
    if (!state.reviewQueue.length) {
      const due = dueCards();
      state.reviewQueue = due.slice(0, 30);
      state.reviewIndex = 0;
      state.reviewOpen = false;
    }
    if (!state.reviewQueue.length) {
      return shell('<section class="card"><h2>今日沒有到期卡片</h2><p class="muted">完成功課之後，新卡片會在之後的日子再出現。</p></section>', "review");
    }
    if (state.reviewIndex >= state.reviewQueue.length) {
      const n = state.reviewQueue.length;
      state.reviewQueue = [];
      return shell('<section class="card center"><h2>這輪溫習完成</h2><p>看過 ' + n + " 張。</p><button class=\"btn block\" data-go=\"today\">回到今日</button></section>", "review");
    }
    const card = state.reviewQueue[state.reviewIndex];
    let visual = "";
    if (card.kind === "trigram" && card.ref) visual = guaHtml(trigramLines(card.ref), 0, true);
    if (card.kind === "hex" && card.ref) visual = guaHtml(hexLines(card.ref), 0, true);
    return shell(
      '<header class="topbar"><div><p class="kicker">溫習 ' + (state.reviewIndex + 1) + " / " + state.reviewQueue.length + '</p><h1 class="brand">卡片</h1></div></header>' +
      '<section class="card flash">' + visual + '<div class="prompt">' + esc(card.front) + "</div>" +
      (state.reviewOpen ? "<p>" + esc(card.back) + "</p>" : '<button class="btn secondary" data-action="reveal">翻開答案</button>') +
      "</section>" +
      (state.reviewOpen
        ? '<div class="row"><button class="btn secondary grow" data-action="again">還未記得</button><button class="btn grow" data-action="good">記得</button></div>'
        : ""),
      "review"
    );
  }

  function renderLibrary() {
    const q = state.query.trim();
    let body = "";
    if (state.detail) {
      body = renderDetail(state.detail);
    } else if (state.libraryTab === "tri") {
      body = '<div class="tri-grid">' + Y.TRIGRAMS.map((t) => {
        return '<button class="tile" data-tri="' + t.id + '">' + guaHtml(t.lines) + "<strong>" + esc(t.name) + "為" + esc(t.xiang) + "</strong><span>先天 " + t.number + " · " + esc(t.wuxing) + "</span></button>";
      }).join("") + "</div>";
    } else {
      const list = D.HEXAGRAMS.filter((hx) => !q || hx.full.includes(q) || hx.name.includes(q) || String(hx.id) === q);
      body = '<input class="search" id="hex-search" placeholder="搜尋卦名或卦序" value="' + esc(state.query) + '">' +
        '<div class="hex-grid">' + list.map((hx) => {
          return '<button class="tile" data-hex="' + hx.id + '">' + guaHtml(hexLines(hx.id)) + "<strong>" + esc(hx.full) + "</strong><span>" + esc(hx.gloss) + "</span></button>";
        }).join("") + "</div>";
    }
    return shell(
      '<header class="topbar"><div><p class="kicker">隨時查</p><h1 class="brand">卦典</h1></div></header>' +
      (state.detail ? "" : '<div class="row mb"><button class="btn ' + (state.libraryTab === "hex" ? "" : "secondary") + '" data-lib="hex">六十四卦</button><button class="btn ' + (state.libraryTab === "tri" ? "" : "secondary") + '" data-lib="tri">八卦</button></div>') +
      body,
      "library"
    );
  }

  function renderDetail(detail) {
    if (detail.kind === "tri") {
      const t = Y.TRIGRAM_BY_ID[detail.id];
      return '<button class="btn ghost mb" data-action="close-detail">返回</button><section class="card"><div class="gua-wrap">' +
        guaHtml(t.lines, 0, true) + "<div><h2>" + esc(t.name) + "為" + esc(t.xiang) + "</h2><p>先天數 " + t.number + "</p></div></div>" +
        "<p>性質：" + esc(t.nature) + "。五行：" + esc(t.wuxing) + "。</p>" +
        "<p>家人：" + esc(t.family) + "。身體：" + esc(t.body) + "。後天方位：" + esc(t.direction) + "。</p>" +
        '<p class="small muted">三爻由下而上：' + t.lines.map((n) => (n ? "陽" : "陰")).join("、") + "。</p></section>";
    }
    const hx = D.HEX_BY_ID[detail.id];
    const up = Y.TRIGRAM_BY_ID[hx.upper];
    const lo = Y.TRIGRAM_BY_ID[hx.lower];
    return '<button class="btn ghost mb" data-action="close-detail">返回</button><section class="card"><div class="gua-wrap">' +
      guaHtml(hexLines(hx.id), 0, true) + "<div><p class=\"kicker\">第 " + hx.id + " 卦</p><h2>" + esc(hx.full) + "</h2>" +
      "<p>上" + esc(up.name) + " " + esc(up.xiang) + "，下" + esc(lo.name) + " " + esc(lo.xiang) + "</p></div></div>" +
      "<h3>卦辭</h3><p class=\"serif\">" + esc(hx.gua) + "</p><h3>大意</h3><p>" + esc(hx.gloss) + "</p><h3>大象</h3><p class=\"serif\">" + esc(hx.xiang) + "</p>" +
      '<p class="note">白話大意是記誦提示，不是卦辭的逐字翻譯。爻辭請對照《周易》原文繼續讀。</p></section>';
  }

  function renderCast(cast, showAll) {
    const hx = D.HEX_BY_PAIR[cast.upper.id + "-" + cast.lower.id];
    const hu = D.HEX_BY_PAIR[cast.huUpper.id + "-" + cast.huLower.id];
    const bian = D.HEX_BY_PAIR[cast.bianUpper.id + "-" + cast.bianLower.id];
    let html = '<div class="gua-wrap mb">' + guaHtml(cast.lines, cast.moving, true) +
      "<div><h3>" + esc(hx.full) + "</h3><p>上" + esc(cast.upper.name) + "，下" + esc(cast.lower.name) + "，" + yaoName(cast.moving) + "動</p></div></div>";
    if (!showAll) return html;
    html += "<ol class=\"steps\">";
    if (cast.meta.method === "time") {
      html += "<li>上卦：年 " + cast.meta.year + " ＋月 " + cast.meta.month + " ＋日 " + cast.meta.day + " ＝ " + cast.meta.upperSum + "，除八取 " + cast.upperNum + "，得" + esc(cast.upper.name) + "。</li>";
      html += "<li>下卦：再加時 " + cast.meta.hour + " ＝ " + cast.meta.total + "，除八取 " + cast.lowerNum + "，得" + esc(cast.lower.name) + "。</li>";
      html += "<li>動爻：" + cast.meta.total + " 除六取 " + cast.moving + "。</li>";
    } else {
      html += "<li>上卦：" + cast.meta.a + " 除八取 " + cast.upperNum + "，得" + esc(cast.upper.name) + "。</li>";
      html += "<li>下卦：" + cast.meta.b + " 除八取 " + cast.lowerNum + "，得" + esc(cast.lower.name) + "。</li>";
      html += "<li>動爻：" + cast.meta.total + " 除六取 " + cast.moving + "。</li>";
    }
    html += "<li>互卦：上" + esc(cast.huUpper.name) + "下" + esc(cast.huLower.name) + "，" + esc(hu.full) + "。</li>";
    html += "<li>變卦：" + esc(bian.full) + "。</li>";
    html += "<li>體" + esc(cast.ti.name) + cast.ti.wuxing + "，用" + esc(cast.yong.name) + cast.yong.wuxing + "。" + esc(cast.relation.label) + "。" + esc(cast.relation.note) + "</li>";
    html += "</ol>";
    return html;
  }

  function renderPractice() {
    const mode = state.practiceMode;
    let form = "";
    if (mode === "time") {
      form = '<div class="row"><label class="field grow">年支數 1–12<input id="p-year" type="number" min="1" max="12" value="5"></label>' +
        '<label class="field grow">農曆月<input id="p-month" type="number" min="1" max="12" value="12"></label></div>' +
        '<div class="row"><label class="field grow">農曆日<input id="p-day" type="number" min="1" max="30" value="17"></label>' +
        '<label class="field grow">時支數 1–12<input id="p-hour" type="number" min="1" max="12" value="9"></label></div>' +
        '<p class="small muted">地支：子1、丑2、寅3、卯4、辰5、巳6、午7、未8、申9、酉10、戌11、亥12。預設是觀梅占的四數，方便對答案。</p>';
    } else {
      form = '<div class="row"><label class="field grow">第一數，作上卦<input id="p-a" type="number" min="1" max="999" value="8"></label>' +
        '<label class="field grow">第二數，作下卦<input id="p-b" type="number" min="1" max="999" value="5"></label></div>';
    }
    let result = "";
    if (state.practice) {
      result = '<section class="card"><h3>先自己寫</h3>' +
        '<div class="row"><label class="field grow">上卦先天數<input id="g-upper" type="number" min="1" max="8" value="' + esc(state.practiceGuess.upper) + '"></label>' +
        '<label class="field grow">下卦先天數<input id="g-lower" type="number" min="1" max="8" value="' + esc(state.practiceGuess.lower) + '"></label>' +
        '<label class="field grow">動爻<input id="g-moving" type="number" min="1" max="6" value="' + esc(state.practiceGuess.moving) + '"></label></div>' +
        '<button class="btn secondary block" data-action="check-practice">核對並顯示步驟</button>';
      if (state.practiceChecked) {
        const ok = Number(state.practiceGuess.upper) === state.practice.upperNum &&
          Number(state.practiceGuess.lower) === state.practice.lowerNum &&
          Number(state.practiceGuess.moving) === state.practice.moving;
        result += '<p class="mt"><strong>' + (ok ? "上卦、下卦、動爻都對。" : "先看步驟，再重算一次。") + "</strong></p>" + renderCast(state.practice, true);
      }
      result += "</section>";
    }
    const practiceReady = (db.completed.length ? Math.max.apply(null, db.completed) : 0) >= (db.track === 30 ? 18 : 31);
    if (!practiceReady) {
      return shell(
        '<header class="topbar"><div><p class="kicker">稍後再練</p><h1 class="brand">練習</h1></div></header>' +
        '<section class="card"><h2>先把前面的課讀完</h2>' +
        "<p>起卦要用到八卦、先天數和除法取餘。這些會在之後的每日講解裡逐步教。學到起卦那一課並完成後，這裡就會打開。</p>" +
        '<button class="btn block" data-go="today">回到今日</button></section>',
        "practice"
      );
    }
    return shell(
      '<header class="topbar"><div><p class="kicker">核對規則</p><h1 class="brand">練習</h1></div></header>' +
      '<div class="row mb"><button class="btn ' + (mode === "time" ? "" : "secondary") + '" data-pmode="time">時間起卦</button>' +
      '<button class="btn ' + (mode === "pair" ? "" : "secondary") + '" data-pmode="pair">兩數起卦</button></div>' +
      '<section class="card">' + form + '<button class="btn block" data-action="make-cast">排出這一卦</button></section>' +
      result +
      '<p class="note">步驟按通行梅花易數：先天數、整除取滿數、動爻所在為用。結果只供核對算法。</p>',
      "practice"
    );
  }

  function masteredCount() {
    return unlockedCards().filter((c) => (db.cards[c.id] && db.cards[c.id].box >= 3)).length;
  }

  function renderProgress() {
    const totalCards = unlockedCards().length;
    return shell(
      '<header class="topbar"><div><p class="kicker">' + db.track + " 日路線</p><h1 class=\"brand\">進度</h1></div></header>" +
      '<section class="card"><p>開始日期：' + esc(db.started) + "</p><p>完成日數：" + db.completed.length + " / " + db.track + "</p>" +
      "<p>連續溫習：" + db.streak + " 日</p><p>已解鎖卡片：" + totalCards + "，其中較穩 " + masteredCount() + " 張</p>" +
      '<p class="small muted">「較穩」表示這張卡連續記得，並已排到較後的複習。</p></section>' +
      '<section class="card"><h3>兩條路線</h3><p>三十日重在會認八卦、卦名結構，並會排梅花。六十日加上六十四卦卦辭大意。</p>' +
      '<button class="btn secondary block" data-action="switch-track">改為 ' + (db.track === 60 ? "三十日" : "六十日") + " 路線</button></section>" +
      '<section class="card"><h3>重新開始</h3><p class="muted">會清除這部裝置上的進度。</p>' +
      '<button class="btn danger block" data-action="reset">清除進度</button></section>',
      "progress"
    );
  }

  function render() {
    const app = document.getElementById("app");
    if (!db) {
      app.innerHTML = renderOnboarding();
      return;
    }
    if (state.view === "lesson") app.innerHTML = renderLesson();
    else if (state.view === "quiz") app.innerHTML = renderQuiz();
    else if (state.view === "review") app.innerHTML = renderReview();
    else if (state.view === "library") app.innerHTML = renderLibrary();
    else if (state.view === "practice") app.innerHTML = renderPractice();
    else if (state.view === "progress") app.innerHTML = renderProgress();
    else app.innerHTML = renderToday();

    const search = document.getElementById("hex-search");
    if (search) {
      search.addEventListener("input", function () {
        state.query = search.value;
        const pos = search.selectionStart;
        render();
        const again = document.getElementById("hex-search");
        if (again) {
          again.focus();
          again.setSelectionRange(pos, pos);
        }
      });
    }
  }

  function readNum(id, min, max) {
    const el = document.getElementById(id);
    const n = Number(el && el.value);
    if (!Number.isInteger(n) || n < min || n > max) return null;
    return n;
  }

  document.getElementById("app").addEventListener("click", function (event) {
    const btn = event.target.closest("button");
    if (!btn) return;

    if (btn.dataset.start) {
      db = fresh(Number(btn.dataset.start));
      save(db);
      state.view = "today";
      render();
      return;
    }
    if (btn.dataset.go) {
      state.view = btn.dataset.go;
      state.detail = null;
      if (state.view === "review") {
        state.reviewQueue = [];
        state.reviewIndex = 0;
      }
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (btn.dataset.lib) {
      state.libraryTab = btn.dataset.lib;
      state.detail = null;
      render();
      return;
    }
    if (btn.dataset.hex) {
      state.detail = { kind: "hex", id: Number(btn.dataset.hex) };
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (btn.dataset.tri) {
      state.detail = { kind: "tri", id: btn.dataset.tri };
      render();
      return;
    }
    if (btn.dataset.pmode) {
      state.practiceMode = btn.dataset.pmode;
      state.practice = null;
      state.practiceChecked = false;
      render();
      return;
    }
    if (btn.dataset.choice !== undefined && state.view === "quiz" && state.quizPicked === null) {
      const quiz = currentQuiz();
      const item = quiz[state.quizIndex];
      state.quizPicked = Number(btn.dataset.choice);
      if (state.quizPicked === item.answer) state.quizScore += 1;
      render();
      return;
    }

    const action = btn.dataset.action;
    if (action === "start-lesson") {
      state.view = "lesson";
      state.studyingDay = currentDay();
      state.lessonIndex = 0;
      state.lessonRecap = false;
      render();
      window.scrollTo(0, 0);
    } else if (action === "next-card") {
      const lesson = lessons()[state.studyingDay - 1];
      if (state.lessonIndex < lesson.cards.length - 1) state.lessonIndex += 1;
      else state.lessonRecap = true;
      render();
      window.scrollTo(0, 0);
    } else if (action === "restart-lesson") {
      state.lessonIndex = 0;
      state.lessonRecap = false;
      render();
      window.scrollTo(0, 0);
    } else if (action === "start-quiz") {
      state.view = "quiz";
      state.quizIndex = 0;
      state.quizPicked = null;
      state.quizScore = 0;
      render();
    } else if (action === "next-quiz") {
      state.quizIndex += 1;
      state.quizPicked = null;
      render();
      window.scrollTo(0, 0);
    } else if (action === "finish-day") {
      const day = state.studyingDay;
      db.quiz[day] = state.quizScore;
      if (!db.completed.includes(day)) markDayDone(day);
      state.view = "today";
      render();
      window.scrollTo(0, 0);
    } else if (action === "reveal") {
      state.reviewOpen = true;
      render();
    } else if (action === "again" || action === "good") {
      const card = state.reviewQueue[state.reviewIndex];
      schedule(card.id, action === "good");
      state.reviewIndex += 1;
      state.reviewOpen = false;
      render();
    } else if (action === "close-detail") {
      state.detail = null;
      render();
    } else if (action === "make-cast") {
      if (state.practiceMode === "time") {
        const year = readNum("p-year", 1, 12);
        const month = readNum("p-month", 1, 12);
        const day = readNum("p-day", 1, 30);
        const hour = readNum("p-hour", 1, 12);
        if ([year, month, day, hour].some((n) => n === null)) {
          alert("請輸入範圍內的整數。年支與時支是一至十二，月是一至十二，日是一至三十。");
          return;
        }
        state.practice = Y.castFromNumbers(year, month, day, hour);
      } else {
        const a = readNum("p-a", 1, 999);
        const b = readNum("p-b", 1, 999);
        if (a === null || b === null) {
          alert("請輸入兩個正整數。");
          return;
        }
        state.practice = Y.castFromPair(a, b);
      }
      state.practiceGuess = { upper: "", lower: "", moving: "" };
      state.practiceChecked = false;
      render();
    } else if (action === "check-practice") {
      state.practiceGuess = {
        upper: (document.getElementById("g-upper") || {}).value || "",
        lower: (document.getElementById("g-lower") || {}).value || "",
        moving: (document.getElementById("g-moving") || {}).value || ""
      };
      state.practiceChecked = true;
      render();
    } else if (action === "switch-track") {
      const next = db.track === 60 ? 30 : 60;
      if (confirm("改路線會按新的日數重新計算進度位置，已記得的卡片會保留。要改嗎？")) {
        db.track = next;
        db.completed = db.completed.filter((day) => day <= next);
        save(db);
        state.view = "today";
        render();
      }
    } else if (action === "reset") {
      if (confirm("確定清除全部學習進度？")) {
        localStorage.removeItem(STORE);
        db = null;
        state.view = "today";
        render();
      }
    }
  });

  render();
})();
