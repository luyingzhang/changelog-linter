/* app.js — 檢查邏輯與介面。規則設定請見 rules.js */
(function () {
  "use strict";
  var R = window.RULES;
  var LS_INPUT = "clcheck.input", LS_THEME = "clcheck.theme";

  var SAMPLES = {
    good: [
      "- [Added] Add dark mode toggle to the settings page (#101)",
      "- [Fixed] Fix crash when the config file is empty (#102)",
      "- [Changed] Update default timeout to 30 seconds (#103)",
      "- [Removed] Remove deprecated legacy export API (#104)",
      "- [Security] Escape user input in the search results (#105)",
      "- [Added] 新增繁體中文語系檔與翻譯流程說明 (#106)"
    ].join("\n"),
    bad: [
      "- [Added] Add dark mode toggle to the settings page (#101)",
      "- [Fixed] Fixed crash when the config file is empty (#102)",
      "- [Changed] Updating the default timeout value to thirty seconds. (#103)",
      "- [Added] Add dark mode toggle to the settings page (#101)",
      "- Remove old API (#104)",
      "* [Removed] Remove deprecated legacy export API (#105)",
      "- [fixed] Fix typo in docs without a PR number",
      "- [Security] Fix it (#106)",
      "- [Added] Added support for exporting reports to CSV, JSON and XML formats with custom column ordering and filters for large datasets (#107)"
    ].join("\n")
  };

  var $ = function (id) { return document.getElementById(id); };
  var input = $("input"), results = $("results");

  function len(s) { return Array.from(s).length; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ---------- 規則 4：動詞轉原形 ---------- */
  var eSet = {};
  R.verbCheck.eVerbs.forEach(function (v) { eSet[v] = 1; });
  var allow = {};
  R.verbCheck.allowWords.forEach(function (v) { allow[v] = 1; });

  function baseForm(word) {
    var w = word.toLowerCase(), stem, kind;
    if (allow[w]) return null;
    if (R.verbCheck.irregular[w] && R.verbCheck.irregular[w] !== w) {
      return { kind: "ed", base: R.verbCheck.irregular[w] };
    }
    if (/.{2,}ing$/.test(w)) { stem = w.slice(0, -3); kind = "ing"; }
    else if (/.{2,}ed$/.test(w)) { stem = w.slice(0, -2); kind = "ed"; }
    else return null;
    if (stem.length < 2) return null;
    var base = stem;
    if (eSet[stem + "e"]) base = stem + "e";
    else if (kind === "ed" && /[^aeiou]ied$/.test(w)) base = w.slice(0, -3) + "y"; // tried → try
    else if (/([^aeiou])\1$/.test(stem) && !/(ll|ss|ff|zz|dd)$/.test(stem)) base = stem.slice(0, -1); // stopped → stop
    return { kind: kind, base: base };
  }

  /* ---------- 解析單行 ---------- */
  function normDesc(d) { return d.toLowerCase().replace(/\s+/g, " ").trim(); }

  function checkLine(raw, seen) {
    var issues = [];           // {msg, hint}
    var line = raw.replace(/\s+$/, "");
    var rest = line, hasPrefix = false, tag = null, tagOk = false, canonTag = null;
    var pr = null, desc, trailingPunct = false;

    // 規則 1a：前綴
    if (line.indexOf(R.prefix) === 0) { hasPrefix = true; rest = line.slice(R.prefix.length).trim(); }
    else {
      var stripped = line.replace(/^\s*[-*+•]?\s*/, "");
      issues.push({ msg: "行首必須是「" + R.prefix + "」（減號加空白）", hint: "改成：" + R.prefix + stripped });
      rest = stripped;
    }

    // 規則 1b：分類標籤
    var tm = rest.match(/^\[([^\]]*)\]\s*/);
    if (tm) {
      tag = tm[1].trim();
      rest = rest.slice(tm[0].length);
      if (R.categories.indexOf(tag) >= 0) { tagOk = true; canonTag = tag; }
      else {
        var ci = R.categories.filter(function (c) { return c.toLowerCase() === tag.toLowerCase(); })[0];
        if (ci) { canonTag = ci; issues.push({ msg: "分類標籤大小寫不正確：[" + tag + "]", hint: "改成 [" + ci + "]" }); }
        else issues.push({ msg: "未知的分類標籤：[" + tag + "]", hint: "可用分類：" + R.categories.map(function (c) { return "[" + c + "]"; }).join("、") });
      }
    } else {
      issues.push({ msg: "缺少分類標籤", hint: "在「" + R.prefix + "」之後加上其中之一：" + R.categories.map(function (c) { return "[" + c + "]"; }).join("、") });
    }

    // 規則 3：PR 編號
    var gre = new RegExp(R.prPattern.source, "g"), m, all = [];
    while ((m = gre.exec(rest))) all.push(m);
    if (all.length) {
      pr = all[all.length - 1][1];
      rest = rest.replace(gre, " ");
      if (R.prAtEnd && !new RegExp(R.prPattern.source + "[\\s.。．]*$").test(line)) {
        issues.push({ msg: "PR 編號應放在行尾", hint: "把 (#" + pr + ") 移到句尾" });
      }
    } else {
      var loose = rest.match(/#(\d+)/);
      issues.push({ msg: "缺少 PR 編號（格式 (#123)）", hint: loose ? "把 #" + loose[1] + " 改成 (#" + loose[1] + ")" : "在行尾加上 (#你的PR編號)" });
      if (loose) { pr = loose[1]; rest = rest.replace(/\(?#\d+\)?/, " "); }
    }
    desc = rest.replace(/\s+/g, " ").trim();

    // 規則 2：結尾標點、長度
    var endRe = new RegExp("[" + R.forbiddenEndings.map(function (c) { return c.replace(/[\]\\^-]/g, "\\$&"); }).join("") + "]+$");
    if (endRe.test(desc)) {
      trailingPunct = true;
      issues.push({ msg: "描述結尾不應加句號", hint: "移除結尾的「" + desc.slice(-1) + "」" });
      desc = desc.replace(endRe, "").trim();
    } else if (all.length && /[.。．]\s*$/.test(line)) {
      issues.push({ msg: "行尾不應加句號", hint: "移除 (#" + pr + ") 後面的句號" });
    }
    var n = len(desc);
    if (n < R.minLength) issues.push({ msg: "描述太短（" + n + " 字，至少 " + R.minLength + " 字）", hint: "補充改了什麼、影響哪裡" });
    else if (n > R.maxLength) issues.push({ msg: "描述太長（" + n + " 字，最多 " + R.maxLength + " 字）", hint: "精簡 " + (n - R.maxLength) + " 字以上；細節請放在 PR 說明" });

    // 規則 4：動詞原形
    var descFixed = desc;
    if (R.verbCheck.enabled) {
      var fw = desc.match(/^[A-Za-z]+/);
      if (fw && desc.charAt(fw[0].length) !== "-") {
        var b = baseForm(fw[0]);
        if (b) {
          var nb = cap(b.base);
          issues.push({ msg: "動詞應使用原形／祈使句，不要用 " + (b.kind === "ed" ? "過去式 (-ed)" : "進行式 (-ing)") + "：" + fw[0],
                        hint: "把 " + fw[0] + " 改成 " + nb });
          descFixed = nb + desc.slice(fw[0].length);
        }
      }
    }

    // 規則 5：重複
    var key = normDesc(desc);
    if (R.duplicates.enabled && key) {
      if (R.duplicates.byText && seen.text[key] !== undefined) {
        issues.push({ msg: "與第 " + seen.text[key] + " 行的描述重複", hint: "合併或刪除其中一行" });
      } else if (R.duplicates.byText) seen.text[key] = seen.n;
    }
    if (R.duplicates.enabled && R.duplicates.byPr && pr) {
      if (seen.pr[pr] !== undefined) issues.push({ msg: "PR #" + pr + " 已在第 " + seen.pr[pr] + " 行出現過", hint: "同一 PR 若有多項變更，請確認是否為重複或誤植編號" });
      else seen.pr[pr] = seen.n;
    }

    var suggestion = "- " + (canonTag ? "[" + canonTag + "]" : "[Changed]") + " " + descFixed + " (#" + (pr || "編號") + ")";
    return { pass: issues.length === 0, issues: issues, line: line, suggestion: suggestion, clean: suggestion };
  }

  /* ---------- 渲染 ---------- */
  var lastPassed = [];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function run() {
    var lines = input.value.split(/\r?\n/);
    var seen = { text: {}, pr: {}, n: 0 };
    var total = 0, pass = 0;
    lastPassed = [];
    results.textContent = "";
    lines.forEach(function (raw, i) {
      if (!raw.trim()) return;
      seen.n = i + 1;
      var r = checkLine(raw, seen);
      total++;
      var li = el("li", "item " + (r.pass ? "ok" : "bad"));
      var head = el("div", "head");
      head.appendChild(el("span", "badge", r.pass ? "✓ 通過" : "✗ 未通過"));
      head.appendChild(el("span", "ln", "第 " + (i + 1) + " 行"));
      li.appendChild(head);
      li.appendChild(el("code", "src", r.line));
      if (r.pass) { pass++; lastPassed.push(r.clean); }
      else {
        var ul = el("ul", "issues");
        r.issues.forEach(function (is) {
          var x = el("li");
          x.appendChild(el("strong", null, is.msg));
          x.appendChild(el("span", "hint", " → " + is.hint));
          ul.appendChild(x);
        });
        li.appendChild(ul);
        var sg = el("div", "sugg");
        sg.appendChild(el("span", "lbl", "建議改成（請確認 [分類] 與 PR 編號）："));
        sg.appendChild(el("code", null, r.suggestion));
        var cb = el("button", "mini", "複製建議");
        cb.type = "button";
        cb.addEventListener("click", function () { copy(r.suggestion, cb); });
        sg.appendChild(cb);
        li.appendChild(sg);
      }
      results.appendChild(li);
    });
    $("empty").hidden = total > 0;
    // 統計
    var rate = total ? Math.round(pass / total * 100) : 0;
    $("stTotal").textContent = total;
    $("stPass").textContent = pass;
    $("stFail").textContent = total - pass;
    $("stRate").textContent = total ? rate + "%" : "—";
    var bar = $("bar");
    bar.style.width = rate + "%";
    $("meter").setAttribute("aria-valuenow", rate);
    $("copyOk").disabled = !lastPassed.length;
    try { localStorage.setItem(LS_INPUT, input.value); } catch (e) {}
  }

  function copy(text, btn) {
    var done = function (ok) {
      var old = btn.dataset.label || btn.textContent;
      btn.dataset.label = old;
      btn.textContent = ok ? "已複製 ✓" : "複製失敗，請手動選取";
      setTimeout(function () { btn.textContent = old; }, 1600);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(); });
    } else fallback();
    function fallback() {
      var t = document.createElement("textarea");
      t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(t); done(ok);
    }
  }

  /* ---------- 事件 ---------- */
  input.addEventListener("input", run);
  $("sampleGood").addEventListener("click", function () { input.value = SAMPLES.good; run(); });
  $("sampleBad").addEventListener("click", function () { input.value = SAMPLES.bad; run(); });
  $("clear").addEventListener("click", function () {
    input.value = "";
    try { localStorage.removeItem(LS_INPUT); } catch (e) {}
    run(); input.focus();
  });
  $("copyOk").addEventListener("click", function () { copy(lastPassed.join("\n"), this); });
  $("wipe").addEventListener("click", function () {
    try { localStorage.removeItem(LS_INPUT); localStorage.removeItem(LS_THEME); } catch (e) {}
    input.value = ""; applyTheme(null); run();
    var b = this, o = b.textContent; b.textContent = "已清除 ✓"; setTimeout(function () { b.textContent = o; }, 1600);
  });

  // 規則說明（由設定動態產生，改規則後說明自動同步）
  function renderRules() {
    var ul = $("ruleList");
    [
      "每行以「" + R.prefix + "」開頭，後接分類標籤：" + R.categories.map(function (c) { return "[" + c + "]"; }).join(" "),
      "描述長度 " + R.minLength + "～" + R.maxLength + " 字，結尾不加句號",
      "必須附 PR 編號，格式 (#123)" + (R.prAtEnd ? "，放在行尾" : ""),
      "英文描述以原形動詞／祈使句開頭（Fix 而非 Fixed／Fixing）",
      "偵測重複的描述" + (R.duplicates.byPr ? "與重複的 PR 編號" : "")
    ].forEach(function (t) { ul.appendChild(el("li", null, t)); });
  }

  /* ---------- 主題 ---------- */
  function applyTheme(t) {
    if (t) document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
    var dark = t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    $("theme").setAttribute("aria-pressed", dark ? "true" : "false");
    $("theme").textContent = dark ? "☀ 淺色" : "🌙 深色";
  }
  $("theme").addEventListener("click", function () {
    var cur = document.documentElement.getAttribute("data-theme") ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    var next = cur === "dark" ? "light" : "dark";
    try { localStorage.setItem(LS_THEME, next); } catch (e) {}
    applyTheme(next);
  });

  var savedTheme = null, savedInput = "";
  try { savedTheme = localStorage.getItem(LS_THEME); savedInput = localStorage.getItem(LS_INPUT) || ""; } catch (e) {}
  applyTheme(savedTheme);
  input.value = savedInput;
  renderRules();
  run();
})();
