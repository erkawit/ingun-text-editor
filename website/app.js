{
const $ = id => document.getElementById(id), root = document.documentElement, R = window.RELEASE;
const EN = {
  skip: "Skip to content", n1: "Languages", n2: "First version", n3: "Download",
  h1: "Edit files, write code, and let Claude help",
  sub: "IngUn Text Editor is a text and code editor for Windows, Mac, Linux and Android. We are building the first version now.",
  w1: "Coffee shop", w2: "Write a function that totals a bill, with 10% off for members", w3: "Added total to menu.py. The discount applies only to members.",
  cap: "Concept sketch. The real app may look different.",
  l1: "Code is easier to read when each part has its own colour", l2: "We want the first version to open text files of any type and colour code in many languages. Switch languages to see samples.", l3: "This sample runs on the web page. It is not a picture of the app.",
  f0: "What we are building for the first version", f0b: "This is a plan, not a list of what works today. We will update this page to match the app as each part is finished.",
  f1: "Edit files and code", f1b: "Open text files whatever their extension, with colours for each programming language.",
  f2: "Give Claude work from inside the app", f2b: "Say what you need in Thai or English, to get help writing code or working with files.",
  f3: "Add abilities with plugins", f3b: "Install only what you use, in the spirit of VS Code.",
  f4: "Update inside the app", f4b: "When there is a new version, the app tells you and updates without another trip to this page.",
  d1: "Download IngUn Text Editor", d2: "There is nothing to download yet. When the first version is ready, the buttons will be here.", top: "Back to top"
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
const HERO = () => `# ${L("เมนูของร้าน", "Shop menu")}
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
  ["Python", "menu.py", HERO],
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

const PLATFORMS = [["windows", "Windows"], ["mac", "Mac"], ["linux", "Linux"], ["android", "Android"]];
const ready = k => R.published && R[k].url;
const link = (k, name) => { const a = el("a", "btn"); a.href = R[k].url; a.append(icon("down"), L("ดาวน์โหลดสำหรับ ", "Download for ") + name); return a };
const dark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches;
const themeLabel = () => { $("theme").setAttribute("aria-label", L("โทนสี", "Colour theme")); document.querySelectorAll("#theme button").forEach(b => { const k = b.dataset.t === "dark"; b.setAttribute("aria-pressed", k === dark()); b.title = k ? L("โทนมืด", "Dark") : L("โทนสว่าง", "Light"); b.setAttribute("aria-label", b.title) }) };
const render = () => {
  root.lang = lang; nodes.forEach(n => n.textContent = L(TH, EN)[n.dataset.i]);
  $("lang").textContent = L("English", "ไทย"); $("lang").lang = L("en", "th"); themeLabel();
  paint($("herocode"), HERO()); paint($("phonecode"), HERO()); show(now);
  const have = PLATFORMS.filter(([k]) => ready(k)), wait = el("p", "wait"); wait.append(icon("clock"), L("กำลังพัฒนา ยังไม่เปิดให้ดาวน์โหลด", "In development, no download yet"));
  $("herodl").replaceChildren(...(have.length ? have.map(p => link(...p)) : [wait])); $("dnote").hidden = !!have.length;
  $("plat").replaceChildren(...PLATFORMS.map(([k, name]) => {
    const c = el("div", "card"), info = [ready(k) && R.version, R[k].size, R[k].requires].filter(Boolean).join(", ");
    c.append(el("h3", "", name), el("p", "", ready(k) ? info : L("กำลังพัฒนา", "In development")));
    if (ready(k)) { const d = el("div", "dl"); d.append(link(k, name)); c.append(d) } return c;
  }));
};
$("lang").onclick = () => { lang = L("en", "th"); store("lang", lang); render() };
document.querySelectorAll("#theme button").forEach(b => b.onclick = () => { root.dataset.theme = b.dataset.t; store("theme", b.dataset.t); themeLabel() });
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", themeLabel);
render();
}
