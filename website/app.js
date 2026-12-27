{
const $ = id => document.getElementById(id), root = document.documentElement, R = window.RELEASE;
const EN = {
  skip: "Skip to content", n0: "The app", n1: "Languages", n2: "Plugins", n3: "Download", n4: "Claude", n5: "User guide", n6: "User guide", top: "Back to top",
  h1: "Edit files, write code, and let Claude help",
  sub: "IngUn Text Editor opens files of any type, knows 903 languages, and lets Claude change the work in your folder. For Windows, Mac, Linux and Android.",
  cap: "Real screenshots with sample files, shown in Thai. The phone picture is the layout on Android.",
  t0: "See what the app can do for you",
  c0: "Claude suggests the change. You allow it.", c0b: "Say what you need in your own words. Claude can read the files in your folder, search them, change and create files, and run commands on a computer.", c0c: "How to start with Claude",
  c1: "See every change first", c1b: "Each edit is shown before and after, saved when you allow it, and can be undone. You can also let Claude edit freely, or only plan.",
  c2: "Commands and deletions always ask", c2b: "In every mode, Claude asks before it runs a new command and before it deletes any file.",
  c3: "Your own Claude API key", c3b: "Use is billed straight to your API account. The key is stored encrypted on your device and sent only to Anthropic.",
  l1: "Knows 903 languages, from Python to YAML", l2: "333 have their own code colours. The rest use general colours, or get them from a plugin. On a computer, completion and error checks for TypeScript, JavaScript, HTML, CSS, JSON and Python come ready to use.", l3: "This sample runs on the web page. Try another language.",
  e1: "Old Thai files still open in Thai", e2: "Files from older programs are often stored as Windows-874 or TIS-620. Read with the wrong encoding, they turn into odd symbols. The app reads and saves this encoding, and can convert it to UTF-8.", e3: "report-2002.txt", e4: "Read the same file with different encodings",
  p1: "Uses the same kind of plugins as VS Code", p2: "Find and install them from Open VSX inside the app, or open a .vsix file you have. Before installing, the app says whether a plugin contains code and which parts will not work.",
  p3: "Fully supported", p3b: "Colour themes, file icons, languages with their colours, and snippets", p4: "Partly supported", p4b: "Plugins with code, such as commands, completion, formatting and problem reports. On Android, only those made to run in a browser", p5: "Not supported yet", p5b: "Debuggers, side panels or web pages from plugins, notebooks, and plugins Microsoft allows only in VS Code",
  f1: "What works on each system", f2: "Feature", f3: "The released app is tested automatically on Windows, Mac and Linux. The Android version is tested on an Android 14 emulator.",
  d1: "Download IngUn Text Editor", d2: "The first version is not out yet. When it is, the link for each file will be here.", d3: "How to install, and what to do if your computer warns you"
};
const nodes = [...document.querySelectorAll("[data-i]")], TH = {};
nodes.forEach(n => TH[n.dataset.i] = n.textContent);
const store = (k, v) => { try { if (v === undefined) return localStorage[k]; localStorage[k] = v } catch {} };
let lang = store("lang") || (/^th/i.test(navigator.language) ? "th" : "en");
const L = (th, en) => lang === "th" ? th : en;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e };
const icon = k => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS(s.namespaceURI, "use"); s.setAttribute("class", "i"); s.setAttribute("aria-hidden", "true"); u.setAttribute("href", "#i-" + k); s.append(u); return s };

/* A small colouring routine for the samples below: comment, string, number, keyword, call. */
const WORDS = /^(def|return|if|else|for|in|import|from|const|let|await|async|function|export|fn|pub|struct|impl|mut|use|select|where|order|by|as|join|on|group|class|new|true|false|None|desc|sum|limit)$/i;
const paint = (box, code) => box.replaceChildren(...code.split("\n").map(line => {
  const row = el("span"); let at = 0;
  for (const m of line.matchAll(/(#(?![0-9a-f]{3,6}\b).*|\/\/.*|--.*)|(f?"[^"]*"|'[^']*'|`[^`]*`)|\b(\d[\d_.]*)\b|([A-Za-z_]\w*)(?=(\(|!\()?)/g)) {
    const kind = m[1] ? "s" : m[2] ? "i" : m[3] ? "u" : WORDS.test(m[4]) ? "b" : m[5] ? "em" : "";
    if (!kind) continue;
    row.append(line.slice(at, m.index), el(kind, "", m[0])); at = m.index + m[0].length;
  }
  row.append(line.slice(at) || (at ? "" : " ")); return row;
}));
const PYTHON = () => `# ${L("เมนูของร้าน", "Shop menu")}
MENU = {
    "latte": 65,
    "mocha": 70,
}

def total(items, member=False):
    price = sum(MENU[i] for i in items)
    if member:
        price = price * 0.9
    return round(price, 2)`;
const SAMPLES = [
  ["Python", "menu.py", PYTHON],
  ["JavaScript", "app.js", () => `// ${L("โหลดเมนูแล้วแสดงบนหน้าเว็บ", "Load the menu and show it")}
const res = await fetch("/api/menu");
const menu = await res.json();

for (const item of menu) {
  const row = document.createElement("li");
  row.textContent = \`\${item.name}  \${item.price}\`;
  list.append(row);
}`],
  ["Rust", "main.rs", () => `// ${L("รวมราคาในบิล", "Add up a bill")}
struct Item { name: String, price: f64 }

fn total(items: &[Item]) -> f64 {
    items.iter().map(|i| i.price).sum()
}

fn main() {
    println!("{:.2}", total(&[]));
}`],
  ["SQL", "report.sql", () => `-- ${L("เมนูขายดี 5 อันดับ", "Top five sellers")}
SELECT m.name, SUM(o.qty) AS sold
FROM orders o
JOIN menu m ON m.id = o.menu_id
WHERE o.paid = TRUE
GROUP BY m.name
ORDER BY sold DESC
LIMIT 5;`],
  ["YAML", "config.yaml", () => `# ${L("ตั้งค่าร้าน", "Shop settings")}
name: "IngUn Coffee"
port: 8080
open: true
members:
  discount: 0.1
languages:
  - "th"
  - "en"`]
];
let now = 0;
const show = (i, focus) => {
  now = i; [...$("tabs").children].forEach((b, n) => { b.setAttribute("aria-selected", n === i); b.tabIndex = n === i ? 0 : -1; if (n === i && focus) b.focus() });
  $("sample").setAttribute("aria-labelledby", "tab" + i); $("fname").textContent = SAMPLES[i][1]; paint($("sample"), SAMPLES[i][2]());
};
$("tabs").append(...SAMPLES.map(([name], i) => { const b = el("button", "", name); b.type = "button"; b.id = "tab" + i; b.setAttribute("role", "tab"); b.setAttribute("aria-controls", "sample"); b.onclick = () => show(i); return b }));
$("tabs").onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); show((now + d + SAMPLES.length) % SAMPLES.length, true) } };

// [picture, Thai tab, English tab, Thai title, English title, Thai text, English text, [[Thai label, English label, keys or value]...]]
const SCENES = [
  ["claude", "Claude", "Claude", "สั่งงานข้างๆ โค้ด", "Ask right beside your code", "Claude อ่านไฟล์ที่เปิดอยู่ แล้วเสนอการแก้ให้ดูทีละจุด กดใช้หรือไม่ใช้ได้ คำตอบในภาพเป็นตัวอย่าง", "Claude reads the open file and shows each change for you to apply or decline. The answer in this picture is a sample.", [["คุยกับ Claude", "Chat with Claude", "Ctrl+Shift+I"], ["สั่งงานกับส่วนที่เลือก", "Work on the selection", "Ctrl+I"]]],
  ["terminal", "เทอร์มินัล", "Terminal", "เขียนแล้วรันได้ในหน้าต่างเดียว", "Write and run in one window", "กดปุ่มเดียวเพื่อรันไฟล์ในเทอร์มินัลของแอพ รองรับกว่า 25 ภาษา โดยเครื่องต้องมีตัวรันของภาษานั้น", "One key runs the file in the app’s terminal. It works for more than 25 languages, if your computer has what that language needs.", [["รันไฟล์", "Run the file", "F5"], ["เปิดเทอร์มินัล", "Open the terminal", "Ctrl+`"]]],
  ["search", "ค้นหา", "Search", "ค้นและแทนที่ทั้งโฟลเดอร์", "Search and replace a whole folder", "พิมพ์ครั้งเดียว เห็นทุกจุดในทุกไฟล์ จำกัดเฉพาะไฟล์บางชนิดได้ และแทนที่ทั้งหมดพร้อมกันได้", "Type once and see every match in every file. Limit it to some kinds of file, and replace them all together.", [["ค้นหาทุกไฟล์", "Search files", "Ctrl+Shift+F"], ["ไปที่ไฟล์", "Go to file", "Ctrl+P"]]],
  ["commands", "คำสั่ง", "Commands", "ทุกคำสั่งอยู่ในช่องเดียว", "Every command in one box", "จำเมนูไม่ได้ก็พิมพ์สิ่งที่อยากทำ คีย์ลัดของแต่ละคำสั่งแสดงอยู่ข้างๆ และเปลี่ยนเองได้", "Forget the menus and type what you want to do. Each command shows its shortcut, and you can change it.", [["แสดงคำสั่งทั้งหมด", "Show all commands", "Ctrl+Shift+P"], ["เปลี่ยนธีมสี", "Change theme", "Ctrl+K Ctrl+T"]]],
  ["settings", "ตั้งค่า", "Settings", "ปรับให้ถนัดตา ถนัดมือ", "Set it up your way", "เลือกไทยหรืออังกฤษ เปลี่ยนขนาดตัวอักษร และเลือกธีมได้ 67 แบบ จะให้สลับมืดสว่างตามเครื่องก็ได้", "Choose Thai or English, change the text size and pick from 67 themes. It can follow your system’s light and dark mode.", [["ตั้งค่า", "Settings", "Ctrl+,"], ["แถบข้าง", "Sidebar", "Ctrl+B"]]]
];
const mac = /Mac/.test(navigator.platform) && !navigator.maxTouchPoints;
const keys = k => !mac ? k : k === "Ctrl+`" ? "⌃`" : k.replaceAll("Ctrl+", "⌘").replaceAll("Shift+", "⇧");
let scene = 0;
const act = (i, focus) => {
  scene = i; const [img, , , t1, t2, p1, p2, list] = SCENES[i];
  [...$("scenes").children].forEach((b, n) => { b.textContent = L(SCENES[n][1], SCENES[n][2]); b.setAttribute("aria-selected", n === i); b.tabIndex = n === i ? 0 : -1; if (n === i && focus) b.focus() });
  const m = new Image(1600, 1000); m.alt = L(t1, t2); m.src = `img/app/${img}.webp`; m.loading = "lazy"; $("shot").replaceChildren(m); $("scene").setAttribute("aria-labelledby", "scene" + i);
  $("tt").textContent = L(t1, t2); $("tp").textContent = L(p1, p2);
  $("tk").replaceChildren(...list.map(([a, b, k]) => { const r = el("div"); r.append(el("dt", "", L(a, b)), el("dd", "", keys(k))); return r }));
};
$("scenes").append(...SCENES.map((_, i) => { const b = el("button"); b.type = "button"; b.id = "scene" + i; b.setAttribute("role", "tab"); b.setAttribute("aria-controls", "scene"); b.onclick = () => act(i); return b }));
$("scenes").onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); act((scene + d + SCENES.length) % SCENES.length, true) } };

/* The same bytes of a Windows-874 file, read three ways. */
const OLD = "สรุปยอดขายประจำเดือน ร้านกาแฟหน้าโรงเรียน", asLatin = [...OLD].map(c => c < "\u0e01" ? c : String.fromCharCode(c.charCodeAt(0) - 0xe00 + 0xa0)).join("");
const CODES = [["Western", asLatin, "Windows-1252"], ["UTF-8", asLatin.replace(/[^ ]/g, "\ufffd"), "UTF-8"], ["ไทย", OLD, "Thai (Windows-874 / TIS-620)"]];
const read = i => { [...$("codes").children].forEach((b, n) => b.setAttribute("aria-pressed", n === i)); $("garble").textContent = CODES[i][1]; $("codename").textContent = CODES[i][2] };
$("codes").append(...CODES.map(([n], i) => { const b = el("button", "", n); b.type = "button"; b.onclick = () => read(i); return b })); read(0);

const ready = p => R.published && !p.soon;
const url = f => R.base + f[2];
const link = (p, f, text) => { const a = el("a", "btn"); a.href = url(f); a.append(icon("down"), text); return a };
const dark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches;
const themeLabel = () => { $("theme").setAttribute("aria-label", L("โทนสี", "Colour theme")); document.querySelectorAll("#theme button").forEach(b => { const k = b.dataset.t === "dark"; b.setAttribute("aria-pressed", k === dark()); b.title = k ? L("โทนมืด", "Dark") : L("โทนสว่าง", "Light"); b.setAttribute("aria-label", b.title) }) };
const render = () => {
  root.lang = lang; nodes.forEach(n => n.textContent = L(TH, EN)[n.dataset.i]);
  $("lang").textContent = L("English", "ไทย"); $("lang").lang = L("en", "th"); themeLabel();
  show(now); act(scene);
  const wait = text => { const p = el("p", "wait"); p.append(icon("clock"), text); return p };
  $("herodl").replaceChildren(...(R.published ? R.platforms.map(p => { if (!ready(p)) return wait(p.name + L(" เร็วๆ นี้", " coming soon")); const a = el("a", "btn"); a.href = "#" + p.id; a.append(icon("down"), p.name); return a }) : [wait(L("กำลังเตรียมรุ่นแรกให้ดาวน์โหลด", "The first version is being prepared"))])); $("dnote").hidden = R.published;
  $("plat").replaceChildren(...R.platforms.map(p => {
    const c = el("div", "card"), list = el("ul"); c.id = p.id;
    c.append(el("h3", "", p.name), el("p", "", (ready(p) ? L("รุ่น ", "Version ") + R.version + ", " : R.published ? L("เร็วๆ นี้ ใช้กับ ", "Coming soon, for ") : "") + p.requires));
    const name = f => L(f[0], f[1]);
    if (ready(p)) { const d = el("div", "dl"); d.append(link(p, p.files[0], name(p.files[0]))); c.append(d) }
    list.append(...p.files.slice(ready(p) ? 1 : 0).map(f => { const li = el("li"); if (ready(p)) { const a = el("a", "", name(f)); a.href = url(f); li.append(a) } else li.textContent = name(f); return li }));
    if (list.children.length) c.append(list); return c;
  }));
  $("feat").replaceChildren(...R.features.map(([th, en, ...has]) => { const tr = el("tr"); tr.append(el("td", "", L(th, en)), ...has.map(v => el("td", v === true ? "y" : "n", v === true ? L("ได้", "Yes") : v ? L("บางส่วน", "Partly") : L("ไม่ได้", "No")))); return tr }));
};
$("lang").onclick = () => { lang = L("en", "th"); store("lang", lang); render() };
document.querySelectorAll("#theme button").forEach(b => b.onclick = () => { root.dataset.theme = b.dataset.t; store("theme", b.dataset.t); themeLabel() });
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", themeLabel);
render();
}
