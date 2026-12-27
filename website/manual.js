{
const $ = id => document.getElementById(id), root = document.documentElement;
const store = (k, v) => { try { if (v === undefined) return localStorage[k]; localStorage[k] = v } catch {} };
const { GROUPS, PAGES, TOUR, KEYS } = window.MANUAL;
const DEVICES = [["windows", "Windows"], ["mac", "Mac"], ["linux", "Linux"], ["android", "Android"]];
let lang = store("lang") || (/^th/i.test(navigator.language) ? "th" : "en");
let device = store("editorDevice"); if (!DEVICES.some(d => d[0] === device)) device = /Android/i.test(navigator.userAgent) ? "android" : /Mac/i.test(navigator.userAgent) ? "mac" : /Linux/i.test(navigator.userAgent) ? "linux" : "windows";
let read = new Set((store("editorRead") || "").split(",").filter(id => PAGES.slice(1).some(p => p.id === id)));
const TOTAL = PAGES.length - 1; // the welcome page is not a chapter
let page = PAGES[0];
const L = (th, en) => lang === "th" ? th : en, T = p => p[lang === "th" ? "th" : "en"];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e };
const button = (cls, text, f) => { const b = el("button", cls, text); b.type = "button"; b.onclick = f; return b };

/* The mascot, simplified from the logo so its face can change. */
const EYES = {
  open: `<g class="lid"><ellipse cx="511" cy="546" rx="30" ry="40" fill="#050a30"/><ellipse cx="739" cy="546" rx="30" ry="40" fill="#050a30"/></g>`,
  happy: `<path d="M476 560q35-48 70 0M704 560q35-48 70 0"/>`,
  wink: `<ellipse cx="511" cy="546" rx="30" ry="40" fill="#050a30" stroke="none"/><path d="M704 552q35-34 70 0"/>`,
  sleep: `<path d="M476 540q35 38 70 0M704 540q35 38 70 0"/>`,
  look: `<circle cx="511" cy="546" r="46" fill="#fff" stroke-width="14"/><circle cx="739" cy="546" r="46" fill="#fff" stroke-width="14"/><circle cx="528" cy="550" r="22" fill="#050a30" stroke="none"/><circle cx="756" cy="550" r="22" fill="#050a30" stroke="none"/>`
};
EYES.wow = EYES.open;
let drawn = 0;
const cat = (mood = "open") => { const id = "cat" + drawn++, body = "M286 420Q286 370 336 370H916Q966 370 966 420V650Q966 725 885 795 790 875 650 926 626 935 602 926 462 875 367 795 286 725 286 650Z"; return `<svg class="cat" viewBox="250 160 752 806" aria-hidden="true"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="330" y1="400" x2="880" y2="850"><stop stop-color="#00d2ff"/><stop offset=".55" stop-color="#1a7ae6"/><stop offset="1" stop-color="#204bd8"/></linearGradient><clipPath id="${id}c"><path d="${body}"/></clipPath></defs><path fill="#050a30" stroke="light-dark(#050a30,#eef3ff)" stroke-width="8" d="M262 270Q262 172 360 172H430Q478 172 502 210L540 268H712L750 210Q774 172 822 172H892Q990 172 990 270V650Q990 740 900 815 800 900 660 950 626 962 592 950 450 900 352 815 262 740 262 650Z"/><path fill="#00c8ff" d="M292 360V275Q292 202 362 202H432Q462 202 478 226L522 290H380Q328 290 328 348 305 350 292 360Z"/><path fill="#0a84ff" d="M960 360V275Q960 202 890 202H820Q790 202 774 226L730 290H872Q924 290 924 348 947 350 960 360Z"/><path fill="#fff" d="M352 348V345Q352 307 390 307H862Q900 307 900 345V348Z"/><path fill="none" stroke="#37d9b8" stroke-width="20" stroke-linecap="round" d="M398 334H710"/><path fill="none" stroke="#cdf5ea" stroke-width="20" stroke-linecap="round" d="M746 334H854"/><path fill="url(#${id})" d="${body}"/><path fill="#fff" d="M383 565Q383 480 435 430 475 400 515 430L560 463Q566 467 575 467H677Q686 467 692 463L737 430Q777 400 817 430 867 480 867 565 867 708 626 708 383 708 383 565Z"/><g fill="none" stroke="#050a30" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">${(EYES[mood] || EYES.open).replace('<g class="lid">', '<g class="lid" stroke="none">')}${mood === "wow" ? `<ellipse cx="626" cy="648" rx="22" ry="26" fill="#050a30" stroke="none"/>` : `<path d="M553 605Q555 630 588 630 626 630 626 598 626 630 664 630 697 630 699 605"/>`}</g><path fill="#050a30" d="M601 575Q601 564 615 564H637Q651 564 651 575 651 588 626 606 601 588 601 575Z"/><g clip-path="url(#${id}c)"><path fill="#fff" stroke="#050a30" stroke-width="14" d="M534 960V752Q534 734 552 734H672L716 778V960Z"/></g><path fill="none" stroke-width="14" stroke-linecap="round" d="M568 780H640" stroke="#2b8df0"/><path fill="none" stroke-width="14" stroke-linecap="round" d="M568 809H664" stroke="#f7b21c"/><path fill="none" stroke-width="14" stroke-linecap="round" d="M568 838H640" stroke="#9457f5"/><path fill="none" stroke-width="14" stroke-linecap="round" d="M568 867H624" stroke="#4bd05c"/><g transform="translate(648 906) rotate(45)" stroke="#050a30" stroke-width="13" stroke-linejoin="round"><path fill="#ffce9c" d="M0 0-28-60H28Z"/><path fill="#2b9bf5" d="M-28-60H28V-160H-28Z"/><path fill="#eef3ff" d="M-28-160H28V-182Q28-198 12-198H-12Q-28-198-28-182Z"/><path fill="#050a30" d="M0 0-9-20H9Z"/></g></svg>` };

/* The same folder with a job on its front instead of a face. */
const JOBS = {
  install: `<path d="M626 440V690M520 590 626 696 732 590M500 790H752"/>`,
  files: `<path d="M500 440H670L770 540V790H500ZM670 440V540H770M570 630H700M570 710H700"/>`,
  claude: `<path d="M430 450H822V710H640L530 800V710H430ZM530 580H532M626 580H628M722 580H724"/>`,
  search: `<circle cx="590" cy="570" r="120"/><path d="M680 660 780 760"/>`,
  plugins: `<path d="M450 520H560A62 62 0 1 1 684 520H800V640A62 62 0 1 0 800 760V800H450Z"/>`,
  thai: `<path d="M500 780V560Q500 450 626 450 752 450 752 560V780M500 640Q590 640 590 580"/>`
};
const badge = id => { const s = cat().replace(/<path fill="#fff" d="M383[^>]*>.*<\/svg>/, ""); return `${s}<g fill="none" stroke="#fff" stroke-width="42" stroke-linecap="round" stroke-linejoin="round">${JOBS[id]}</g></svg>` };

const keyText = s => device !== "mac" ? s : ({ "Ctrl+Tab": "⌃Tab", "Ctrl+Shift+Tab": "⌃⇧Tab", "Ctrl+`": "⌃`", "Ctrl+G": "⌃G", "Ctrl+H": "⌥⌘F", "Alt": "⌥" }[s] || s.replaceAll("Ctrl+", "⌘").replaceAll("Alt+", "⌥").replaceAll("Shift+", "⇧"));
const here = p => p.split(" ").some(x => x === device || x === "pc" && device !== "android");
/* [[Ctrl+F]] is a key, {{Copy}} a button in the app. */
const inline = s => s.replace(/\[\[(.+?)\]\]/g, (_, k) => `<kbd>${keyText(k)}</kbd>`).replace(/\{\{(.+?)\}\}/g, `<b class="ui">$1</b>`);
const plain = s => { const d = new DOMParser().parseFromString(inline(s), "text/html"); d.querySelectorAll("[data-p]").forEach(e => { if (!here(e.dataset.p)) e.remove() }); if (window.RELEASE.published && !window.RELEASE.platforms.find(p => p.id === device).soon) d.querySelectorAll("[data-unreleased]").forEach(e => e.remove()); return d.body };

const picture = f => {
  const n = f.dataset.shot, phone = n.startsWith("phone"), fr = el("div", "fr"), m = new Image(...(phone ? [820, 1711] : [1600, 1000]));
  if (phone) f.classList.add("ph");
  m.loading = "lazy"; m.alt = f.dataset.alt; m.src = `img/app/${n}.webp`; fr.append(m);
  f.prepend(fr); f.append(el("figcaption", "", f.dataset.alt)); return fr;
};

const DEMOS = {
  tour(box) {
    const f = el("figure", "pic"); f.dataset.shot = device === "android" ? "phone-editor" : "editor"; f.dataset.alt = L("แตะตัวเลขบนภาพ หรือแตะรายการด้านล่าง", "Tap a number on the picture, or an item below"); box.className = ""; box.append(f);
    const fr = picture(f), list = el("ol", "spots"), all = [];
    const pick = n => all.forEach(([a, b], i) => [a, b].forEach(x => x.setAttribute("aria-pressed", i === n)));
    TOUR[device === "android" ? "android" : "pc"].forEach(([x, y, th, en, th2, en2], i) => {
      const p = button("pin", i + 1, () => pick(i)); p.style.left = x + "%"; p.style.top = y + "%"; p.setAttribute("aria-label", L(th, en)); fr.append(p);
      const b = button("", undefined, () => pick(i)), t = el("span"); b.append(el("i", "", i + 1), t); t.append(el("b", "", L(th, en))); const d = el("span"); d.innerHTML = inline(L(th2, en2)); t.append(d);
      const li = el("li"); li.append(b); list.append(li); all.push([p, b]);
    });
    box.append(list); pick(0);
  },
  palette(box, say) {
    const files = ["src/menu.ts", "src/order.ts", "src/report.py", "public/index.html", "package.json", "README.md"], i = el("input"), chips = el("div", "chips"), list = el("ul", "pickr");
    const cmds = KEYS.flatMap(g => g.rows).map(r => [L(r.th, r.en[0].toUpperCase() + r.en.slice(1)), keyText(r.k[0])]);
    i.type = "text"; i.autocomplete = "off"; i.setAttribute("aria-label", L("ชื่อไฟล์หรือคำสั่ง", "File name or command"));
    const draw = () => {
      const cmd = i.value.startsWith(">"), q = i.value.replace(/^>/, "").trim().toLowerCase();
      const hit = (cmd ? cmds : files.map(f => [f.split("/").pop(), f.includes("/") ? f.split("/")[0] : ""])).filter(([n]) => n.toLowerCase().includes(q)).slice(0, 5);
      list.replaceChildren(...hit.map(([n, x]) => { const li = el("li"), b = button("f", n, () => say(cmd ? L("ในแอพจริงจะทำคำสั่ง: ", "The real app would run: ") + n : L("ในแอพจริงจะเปิด ", "The real app would open ") + n)); b.append(el(cmd ? "kbd" : "small", "", x)); li.append(b); return li }));
      say(hit.length ? L("กดรายการเพื่อเลือก", "Press an item to choose it") : L("ไม่พบรายการที่ตรงกัน", "Nothing matches"));
    };
    [["order", "order"], [">", L("> คำสั่ง", "> commands")], [L(">ค้นหา", ">find"), L(">ค้นหา", ">find")]].forEach(([v, t]) => chips.append(button("btn", t, () => { i.value = v; draw() })));
    i.oninput = draw; box.append(i, chips, list); draw();
  },
  approve(box, say) {
    const same = ["def total(items, member=False):", "    price = sum(items)"], old = "    return price", fresh = ["    if member:", "        price = price * 0.9", "    return round(price)"], code = el("pre", "dl2"), acts = el("div", "acts");
    const line = (t, c) => el("span", c, t);
    const ask = () => { code.replaceChildren(...same.map(t => line(t)), line(old, "old"), ...fresh.map(t => line(t, "new"))); acts.replaceChildren(button("btn go", L("ใช้การแก้นี้", "Apply"), yes), button("btn", L("ไม่ใช้", "Decline"), no)); say(L("Claude: ลดให้สมาชิก 10% และปัดเป็นจำนวนเต็ม ใช้การแก้นี้ไหม", "Claude: 10% off for members, rounded to a whole number. Apply this?")) };
    const focus = () => acts.firstChild.focus({ preventScroll: true });
    const yes = () => { code.replaceChildren(...same.concat(fresh).map(t => line(t))); acts.replaceChildren(button("btn", L("ย้อนกลับ", "Undo"), () => { ask(); say(L("ย้อนกลับแล้ว ไฟล์เหมือนเดิม ลองอีกครั้งได้", "Undone. The file is as it was. Try again if you like.")); focus() })); say(L("บันทึกแล้ว เปลี่ยนใจก็ย้อนกลับได้", "Saved. You can still undo it.")); focus() };
    const no = () => { code.replaceChildren(...same.concat(old).map(t => line(t))); acts.replaceChildren(button("btn", L("ลองใหม่", "Try again"), () => { ask(); focus() })); say(L("ไฟล์ไม่เปลี่ยน บอก Claude ได้ว่าอยากได้แบบไหน", "The file did not change. Tell Claude what you would prefer.")); focus() };
    box.append(code, acts); ask();
  },
  thai(box, say) {
    const text = "เรียน ผู้ปกครองทุกท่าน", latin = [...text].map(c => c < "\u0e01" ? c : String.fromCharCode(c.charCodeAt(0) - 0xe00 + 0xa0)).join(""), p = el("p", "garble"), acts = el("div", "acts");
    const list = [["Western (Windows-1252)", latin, L("ยังอ่านไม่ออก ลองรหัสอื่น", "Still unreadable. Try another.")], ["UTF-8", latin.replace(/[^ ]/g, "\ufffd"), L("ยังไม่ใช่ ไฟล์นี้เก่ากว่า UTF-8", "Not this one. The file is older than UTF-8.")], ["Thai (Windows-874 / TIS-620)", text, L("ถูกแล้ว ภาษาไทยกลับมาครบ", "That’s it. The Thai is back.")]];
    const pick = n => { [...acts.children].forEach((b, i) => b.setAttribute("aria-pressed", i === n)); p.textContent = list[n][1]; say(list[n][2]) };
    acts.append(...list.map(([n], i) => button("btn", n, () => pick(i)))); box.append(p, acts); pick(0);
  },
  quiz(box, say) {
    const pool = KEYS.flatMap(g => g.rows).filter(r => r.quiz), ask = el("p"), acts = el("div", "acts"); let last, score = 0, n = 0;
    const next = () => {
      const q = pool.filter(r => r !== last).sort(() => Math.random() - .5)[0]; last = q; ask.textContent = L("อยาก", "You want to: ") + L(q.th, q.en) + L(" กดปุ่มไหน", "");
      const opts = [q, ...pool.filter(r => r !== q).sort(() => Math.random() - .5).slice(0, 2)].sort(() => Math.random() - .5);
      acts.replaceChildren(...opts.map(o => button("btn", keyText(o.k[0]), () => { n++; if (o === q) score++; say((o === q ? L("ถูกต้อง เก่งมาก", "Right, well done") : L("ข้อที่แล้วยังไม่ใช่ คำตอบคือ ", "Not quite. The last answer was ") + keyText(q.k[0])) + L(`  ได้ ${score} จาก ${n}`, `  Score ${score} of ${n}`)); next(); acts.firstChild.focus({ preventScroll: true }) })));
    };
    box.append(ask, acts); next(); say(L("เลือกคำตอบได้เลย", "Pick an answer"));
  }
};
const TITLES = { palette: ["ลองเล่น: หาไฟล์และคำสั่ง", "Try it: find files and commands"], approve: ["ลองเล่น: อนุญาตการแก้", "Try it: allow a change"], thai: ["ลองเล่น: อ่านไฟล์ให้ออก", "Try it: make it readable"], quiz: ["เกมทายคีย์ลัด", "Shortcut quiz"] };

const keyTable = box => KEYS.forEach(g => {
  const w = el("div", "wide"), t = el("table"), h = el("tr"); h.append(el("th", "", L(g.th, g.en)), el("th", "", L("ปุ่ม", "Keys"))); t.append(h);
  g.rows.forEach(r => { const tr = el("tr"), k = el("td"); r.k.forEach(x => k.append(el("kbd", "", keyText(x)))); tr.append(el("td", "", L(r.th, r.en[0].toUpperCase() + r.en.slice(1))), k); t.append(tr) }); w.append(t); box.append(w);
});

const drawNav = () => {
  $("nav").replaceChildren(...GROUPS.flatMap(g => [el("h2", "", L(g.th, g.en)), ...PAGES.filter(p => p.g === g.id).flatMap(p => { const n = PAGES.indexOf(p), a = el("a"); a.href = "#" + p.id; const t = el("span", "tick" + (read.has(p.id) ? " y" : ""), read.has(p.id) ? "" : n || ""); if (!n) t.innerHTML = cat("happy"); if (read.has(p.id)) { t.setAttribute("role", "img"); t.setAttribute("aria-label", L("อ่านแล้ว", "Read")) } a.append(t, el("span", "", T(p).t)); if (p !== page) return a; a.setAttribute("aria-current", "page"); return [a, ...(n ? [...$("page").querySelectorAll("h2")].map((h, i) => { const x = el("a", "sub", `${n}.${i + 1} ${h.textContent}`); x.href = "#" + h.id; return x }) : [])] })]));
  const n = read.size, all = TOTAL, d = el("div"), b = el("div", "bar"), i = el("i"); i.style.width = n / all * 100 + "%"; b.append(i);
  d.append(el("span", "", n === all ? L("อ่านครบทุกบทแล้ว เก่งมาก", "Every page read. Well done!") : L(`อ่านแล้ว ${n} จาก ${all} บท`, `${n} of ${all} pages read`)), b); $("score").innerHTML = cat(n === all ? "happy" : n ? "open" : "sleep"); $("score").append(d);
};
const done = id => { if (read.has(id) || id === PAGES[0].id) return; read.add(id); store("editorRead", [...read].join(",")); drawNav(); if (read.size === TOTAL) party() };
const party = () => { if ($("page").querySelector(".party")) return; const b = el("div", "party"); b.innerHTML = cat("happy"); b.append(el("b", "", L("อ่านครบทุกบทแล้ว", "You have read every page")), el("p", "", L("น้อง IngUn ภูมิใจในตัวคุณ ไปเขียนงานกันเถอะ", "The IngUn cat is proud of you. Time to write something."))); $("page").querySelector(".next").before(b) };

let watch;
const render = (scroll = true) => {
  const [id, part] = decodeURIComponent(location.hash.slice(1)).split("/"); page = PAGES.find(p => p.id === id) || PAGES[0];
  const p = T(page), at = PAGES.indexOf(page), main = $("page"), body = el("div"), home = at === 0;
  root.lang = lang; document.title = (home ? "" : p.t + " | ") + L("คู่มือใช้งาน IngUn Text Editor", "IngUn Text Editor user guide");
  if (home) { const h = el("div", "hello"), t = el("div"), go = el("a", "btn", L("เริ่มจากติดตั้งแอพ", "Start with installing")); go.href = "#install"; t.append(el("h1", "", p.h), el("p", "sum", p.s), go); h.innerHTML = cat("happy"); h.prepend(t); body.append(h) }
  else { const g = GROUPS.find(g => g.id === page.g), h = el("div", "top"), t = el("div"); t.append(el("p", "crumb", L("บทที่ ", "Chapter ") + at + " / " + L(g.th, g.en)), el("h1", "", p.t), el("p", "sum", p.s)); h.innerHTML = cat(page.mood); h.prepend(t); body.append(h) }
  const dev = el("div", "dev"); dev.setAttribute("role", "group"); dev.setAttribute("aria-label", L("อุปกรณ์ของคุณ", "Your device"));
  DEVICES.forEach(([k, n]) => { const b = button("", n, () => { device = k; store("editorDevice", k); const y = scrollY; render(false); scrollTo(0, y); $("page").querySelector('.dev [aria-pressed="true"]').focus({ preventScroll: true }) }); b.setAttribute("aria-pressed", k === device); dev.append(b) });
  const text = plain(p.b); if (home) { dev.style.marginTop = "24px" } body.append(dev, ...text.childNodes);
  body.querySelectorAll("h2").forEach((h, i) => h.id = page.id + "/" + (i + 1));
  body.querySelectorAll(".tip,.warn").forEach(t => { const d = el("div"); d.append(...t.childNodes); t.innerHTML = cat(t.dataset.mood || (t.className === "tip" ? "wink" : "wow")); t.append(d) });
  body.querySelectorAll("[data-shot]").forEach(picture);
  body.querySelectorAll("[data-keys]").forEach(keyTable);
  body.querySelectorAll("[data-demo]").forEach(b => { const k = b.dataset.demo; b.className = "demo"; let say = () => {}, out; if (TITLES[k]) { const h = el("div", "h"); h.innerHTML = cat("wink"); h.append(el("span", "", L(...TITLES[k]))); b.append(h); out = el("p", "say"); out.setAttribute("aria-live", "polite"); say = s => out.textContent = s } DEMOS[k](b, say); if (out) b.append(out) });
  body.querySelectorAll(".pic img").forEach(m => { if (m.closest("[data-demo]")) return; const a = el("a", m.className); a.href = m.src; a.target = "_blank"; a.rel = "noopener"; a.setAttribute("aria-label", L("เปิดภาพขนาดเต็ม: ", "Open full-size picture: ") + m.alt); m.className = ""; m.replaceWith(a); a.append(m) });
  body.querySelectorAll("[data-cards]").forEach(c => { c.className = "cards"; c.dataset.cards.split(" ").forEach((id, i) => { const q = PAGES.find(x => x.id === id), a = el("a"), s = el("span"); a.href = "#" + id; a.style.setProperty("--k", ["var(--skysoft)", "var(--mintsoft)", "var(--greensoft)"][i % 3]); a.innerHTML = badge(id); s.append(el("b", "", T(q).t), el("small", "", T(q).s)); a.append(s); c.append(a) }) });
  const nx = el("div", "next"); [[at - 1, L("ก่อนหน้า", "Previous")], [at + 1, L("บทต่อไป", "Next")]].forEach(([i, l]) => { const q = PAGES[i] || (i > 0 && PAGES[0]); if (!q) return; const a = el("a"); a.href = "#" + q.id; a.append(el("small", "", PAGES[i] ? l : L("จบแล้ว", "The end")), document.createTextNode(PAGES[i] ? T(q).t : L("กลับหน้าแรกของคู่มือ", "Back to the first page"))); nx.append(a) }); body.append(nx);
  main.replaceChildren(...body.childNodes);
  $("skip").textContent = L("ข้ามไปเนื้อหา", "Skip to content"); $("here").textContent = L("คู่มือใช้งาน", "User guide"); $("get").textContent = L("ดาวน์โหลดแอพ", "Download the app");
  $("lang").textContent = L("English", "ไทย"); $("lang").lang = L("en", "th"); $("q").placeholder = L("ค้นหาในคู่มือ", "Search the guide"); $("q").setAttribute("aria-label", $("q").placeholder); $("menu").textContent = L("สารบัญ", "Contents");
  themeButton(); drawNav(); if (read.size === TOTAL) party();
  watch?.disconnect(); watch = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) done(page.id) }); watch.observe(nx);
  if (scroll) { const h = part && document.getElementById(page.id + "/" + part); h ? h.scrollIntoView() : scrollTo(0, 0) }
};
const open = v => { $("side").classList.toggle("open", v); $("menu").setAttribute("aria-expanded", v) };
$("skip").onclick = e => { e.preventDefault(); $("page").focus() };
$("menu").onclick = () => { $("q").value = ""; find(); open(!$("side").classList.contains("open")) };
const find = () => {
  const q = $("q").value.trim().toLowerCase(); $("nav").hidden = $("score").hidden = !!q; $("hits").hidden = !q; if (!q) return;
  const words = q.split(/\s+/), out = [];
  PAGES.forEach(p => {
    const parts = [[p.id, T(p).t, T(p).t + " " + T(p).s + " "]]; let n = 0;
    for (const e of plain(T(p).b).children) { if (e.tagName === "H2") parts.push([p.id + "/" + ++n, T(p).t + ": " + e.textContent, e.textContent + " "]); else if (e.dataset.keys !== undefined) KEYS.forEach(g => g.rows.forEach(r => parts.at(-1)[2] += L(r.th, r.en) + " " + r.k.map(keyText).join(" ") + ", ")); else parts.at(-1)[2] += [...e.querySelectorAll("li,summary,p,td")].map(x => x.textContent).join(" ") + (e.children.length && e.querySelector("li,summary,p,td") ? " " : e.textContent + " ") }
    parts.forEach(([id, t, s]) => { const low = (t + " " + s).toLowerCase(); if (words.every(w => low.includes(w))) out.push([words.every(w => t.toLowerCase().includes(w)) ? 0 : 1, id, t, s.replace(/\s+/g, " ")]) });
  });
  out.sort((a, b) => a[0] - b[0]);
  $("hits").replaceChildren(...out.slice(0, 12).map(([, id, t, s]) => {
    const a = el("a"), m = el("small"), i = Math.max(0, s.toLowerCase().indexOf(words[0])), from = Math.max(0, i - 24); a.href = "#" + id; a.append(el("b", "", t));
    if (s.toLowerCase().includes(words[0])) m.append((from ? "…" : "") + s.slice(from, i).replace(/^[\u0e31\u0e33-\u0e3a\u0e47-\u0e4e]+/, ""), el("mark", "", s.slice(i, i + words[0].length)), s.slice(i + words[0].length, i + 60) + "…"); a.append(m); return a;
  }));
  if (!out.length) { const d = el("div", "none"); d.innerHTML = cat("look"); d.append(el("p", "", L("ไม่เจอคำนี้ ลองใช้คำที่สั้นลง", "Nothing found. Try a shorter word."))); $("hits").append(d) }
};
$("q").oninput = () => { find(); open(!!$("q").value.trim()) };
$("side").addEventListener("click", e => { if (e.target.closest("a")) { open(false); $("q").value = ""; find() } });
addEventListener("keydown", e => { if (e.key === "Escape") open(false); if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $("q").focus() } });
const dark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches;
const themeButton = () => { $("theme").innerHTML = dark() ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"/></svg>'; $("theme").setAttribute("aria-label", dark() ? L("ใช้โทนสว่าง", "Use the light theme") : L("ใช้โทนมืด", "Use the dark theme")) };
$("theme").onclick = () => { root.dataset.theme = dark() ? "light" : "dark"; store("theme", root.dataset.theme); themeButton() };
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", themeButton);
$("lang").onclick = () => { lang = L("en", "th"); store("lang", lang); find(); render(false) };
addEventListener("hashchange", () => { render(); $("page").focus({ preventScroll: true }) });
render();
}
