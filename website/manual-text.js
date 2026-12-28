// The words of the user guide. [[Ctrl+F]] draws a key (Mac keys are worked out), {{Save}} a button in the app.
// data-p limits a part to some devices; "pc" means Windows, Mac and Linux. Write only about what docs/FEATURES.md lists.
{
const G = (id, th, en) => ({ id, th, en });
const K = (th, en, ...k) => ({ th, en, k }), Q = (...a) => ({ ...K(...a), quiz: true });
window.MANUAL = {
GROUPS: [G("start", "เริ่มต้น", "Getting started"), G("daily", "ใช้ทุกวัน", "Every day"), G("ai", "ทำงานกับ Claude", "Work with Claude"), G("help", "ปรับแต่งและช่วยเหลือ", "Settings and help")],

// [left %, top %, Thai name, English name, Thai text, English text]
TOUR: {
  pc: [
    [2.2, 2.4, "เมนู", "Menu", "ไฟล์ใหม่ เปิด บันทึก ค้นหา และตั้งค่า", "New, open, save, search and settings"],
    [20, 2.4, "ช่องไปที่ไฟล์", "Go to file", "พิมพ์ชื่อไฟล์เพื่อเปิด หรือพิมพ์ > เพื่อหาคำสั่ง", "Type a file name to open it, or > to find a command"],
    [2.4, 14, "แถบหลัก", "Main bar", "สลับระหว่างไฟล์ ค้นหา และปลั๊กอิน", "Switch between files, search and plugins"],
    [15, 21, "รายชื่อไฟล์", "File list", "คลิกเพื่อเปิด คลิกขวาเพื่อดูคำสั่งของไฟล์", "Click to open, right-click for more"],
    [50, 7.2, "แท็บ", "Tabs", "ไฟล์ที่เปิดอยู่ ลากเพื่อเรียงใหม่ได้", "Your open files. Drag to reorder"],
    [87, 2.4, "Claude", "Claude", "เปิดแผงคุยกับ Claude ทางขวา", "Opens the Claude panel on the right"],
    [2.4, 93, "ตั้งค่า", "Settings", "ภาษา ธีม ตัวอักษร คีย์ลัด และอัปเดต", "Language, theme, text, shortcuts and updates"],
    [85, 98, "แถบสถานะ", "Status bar", "กดเพื่อเปลี่ยนย่อหน้า รหัสอักขระ ตัวจบบรรทัด และภาษาของไฟล์", "Click to change indentation, encoding, line endings and language"]],
  android: [
    [70, 3.3, "ค้นหาในไฟล์", "Find in file", "หาคำในไฟล์ที่เปิดอยู่", "Looks for words in the open file"],
    [81, 3.3, "บันทึก", "Save", "บันทึกไฟล์ที่กำลังแก้ ใต้ชื่อไฟล์จะบอกถ้ายังไม่บันทึก", "Saves the file you are editing. Unsaved changes are noted under its name"],
    [93, 3.3, "เมนู", "Menu", "คำสั่งอื่นทั้งหมด รวมถึงตั้งค่า เลื่อนขึ้นมาจากด้านล่าง", "Every other command, and the settings. It rises from the bottom"],
    [50, 91, "แถบสัญลักษณ์", "Symbol bar", "เลิกทำ แท็บ ลูกศร และวงเล็บ ปัดเพื่อดูตัวอื่น", "Undo, Tab, arrows and brackets. Swipe for more"],
    [30, 97, "แถบหลัก", "Main bar", "สลับระหว่างแก้ไข ไฟล์ ค้นหา ปลั๊กอิน และ Claude", "Switch between Edit, Files, Search, Plugins and Claude"]]
},

KEYS: [
  { th: "ไฟล์", en: "Files", rows: [K("ไฟล์ใหม่", "New file", "Ctrl+N"), Q("ไปที่ไฟล์", "go to a file", "Ctrl+P"), K("เปิดไฟล์", "Open file", "Ctrl+O"), K("เปิดโฟลเดอร์", "Open folder", "Ctrl+K Ctrl+O"), Q("บันทึก", "save", "Ctrl+S"), K("บันทึกเป็น", "Save as", "Ctrl+Shift+S"), K("บันทึกทุกไฟล์", "Save all", "Ctrl+K S"), Q("ปิดแท็บ", "close the tab", "Ctrl+W"), K("แท็บถัดไป แท็บก่อนหน้า", "Next tab, previous tab", "Ctrl+Tab", "Ctrl+Shift+Tab")] },
  { th: "แก้ไขและค้นหา", en: "Edit and search", rows: [K("ค้นหาในไฟล์", "Find in file", "Ctrl+F"), K("ค้นหาและแทนที่", "Find and replace", "Ctrl+H"), Q("ค้นหาทุกไฟล์", "search every file", "Ctrl+Shift+F"), Q("ไปที่บรรทัด", "go to a line", "Ctrl+G"), Q("ใส่หรือเอาคอมเมนต์ออก", "turn a comment on or off", "Ctrl+/"), Q("จัดรูปแบบโค้ด", "format the code", "Alt+Shift+F"), K("เลือกคำเดียวกันจุดถัดไป", "Select the next match", "Ctrl+D"), K("พับโค้ดทั้งหมด ขยายทั้งหมด", "Fold all, unfold all", "Ctrl+K Ctrl+0", "Ctrl+K Ctrl+J"), K("ไปที่ประกาศ", "Go to definition", "F12"), K("เปลี่ยนชื่อตัวแปรทุกที่", "Rename symbol", "F2")] },
  { th: "หน้าจอและการรัน", en: "Screen and running", rows: [Q("แสดงคำสั่งทั้งหมด", "show all commands", "Ctrl+Shift+P", "F1"), Q("แสดงหรือซ่อนแถบข้าง", "show or hide the sidebar", "Ctrl+B"), K("เทอร์มินัล", "Terminal", "Ctrl+`"), Q("รันไฟล์นี้", "run this file", "F5"), K("ปัญหาในโค้ด", "Problems", "Ctrl+Shift+M"), K("ปลั๊กอิน", "Plugins", "Ctrl+Shift+X"), K("เปลี่ยนธีมสี", "Change theme", "Ctrl+K Ctrl+T"), K("ตัวอักษรใหญ่ขึ้น เล็กลง", "Larger, smaller text", "Ctrl+=", "Ctrl+-"), K("ตัดบรรทัดยาว", "Wrap long lines", "Alt+Z"), K("ดูตัวอย่าง Markdown", "Preview Markdown", "Ctrl+Shift+V"), K("ตั้งค่า", "Settings", "Ctrl+,")] },
  { th: "Claude", en: "Claude", rows: [Q("คุยกับ Claude", "chat with Claude", "Ctrl+Shift+I"), Q("สั่งงานกับส่วนที่เลือก", "ask Claude about the selection", "Ctrl+I")] }
],

PAGES: [
{ id: "start", g: "start", mood: "happy",
th: { t: "หน้าแรก", h: "สวัสดี มาเขียนกับน้อง IngUn กัน", s: "อ่านทีละบทสั้นๆ แล้วลองเล่นในหน้านี้ได้เลย ไม่กระทบไฟล์จริงของคุณ", b: `
<p>เลือกอุปกรณ์ของคุณไว้ก่อน ขั้นตอน ภาพ และคีย์ลัดทุกบทจะเปลี่ยนตามให้</p>
<h2>อยากทำอะไร</h2><div data-cards="install files claude search plugins thai"></div>
<h2>สามอย่างแรกที่ควรลอง</h2><ol class="steps">
<li><span data-p="pc">กด [[Ctrl+K Ctrl+O]] แล้วเลือกโฟลเดอร์งานของคุณ</span><span data-p="android">แตะ {{ไฟล์}} แล้วแตะ {{เปิดโฟลเดอร์}}</span></li>
<li><span data-p="pc">กด [[Ctrl+P]] แล้วพิมพ์ชื่อไฟล์บางส่วนเพื่อเปิด</span><span data-p="android">แตะชื่อไฟล์เพื่อเปิด แล้วเริ่มพิมพ์ได้เลย</span></li>
<li><span data-p="pc">กด [[Ctrl+Shift+P]] แล้วดูว่าแอพทำอะไรได้บ้าง</span><span data-p="android">แตะจุดสามจุดมุมขวาบนเพื่อดูเมนู</span></li></ol>
<div class="tip"><b>น้อง IngUn กระซิบ</b>อ่านถึงท้ายบทแล้วจะได้เครื่องหมายถูกในสารบัญ ลองเก็บให้ครบทุกบทนะ</div>` },
en: { t: "Welcome", h: "Hello! Let’s write something together", s: "Short pages you can read one at a time, with things to try right here. Your real files are never touched.", b: `
<p>Choose your device first. The steps, pictures and shortcuts on every page follow it. The pictures show the app in Thai; you can switch it to English in the settings.</p>
<h2>What would you like to do?</h2><div data-cards="install files claude search plugins thai"></div>
<h2>Three things to try first</h2><ol class="steps">
<li><span data-p="pc">Press [[Ctrl+K Ctrl+O]] and choose the folder you work in.</span><span data-p="android">Tap {{Files}}, then {{Open folder}}.</span></li>
<li><span data-p="pc">Press [[Ctrl+P]] and type part of a file name to open it.</span><span data-p="android">Tap a file to open it and start typing.</span></li>
<li><span data-p="pc">Press [[Ctrl+Shift+P]] to see everything the app can do.</span><span data-p="android">Tap the three dots at the top right to see the menu.</span></li></ol>
<div class="tip"><b>A tip from the IngUn cat</b>Reach the end of a page and it gets a tick in the contents. Can you collect them all?</div>` } },

{ id: "install", g: "start", mood: "open",
th: { t: "ติดตั้งแอพ", s: "เลือกไฟล์ให้ตรงกับเครื่อง แล้วเปิดครั้งแรก", b: `
<div class="warn" data-unreleased><b>รุ่นสำหรับเครื่องนี้ยังไม่เปิดให้ดาวน์โหลด</b>ขั้นตอนด้านล่างใช้ได้เมื่อมีไฟล์ใน<a href="/#download">หน้าดาวน์โหลด</a>แล้ว</div>
<h2>ดาวน์โหลดและติดตั้ง</h2>
<div data-p="windows"><ol class="steps"><li>เปิด<a href="/#download">หน้าดาวน์โหลด</a> แล้วเลือกไฟล์ของ Windows เครื่องทั่วไปใช้ x64</li><li>เปิดไฟล์ที่ดาวน์โหลดมา ถ้ามีหน้าต่างสีน้ำเงินเตือน ให้กด {{More info}} แล้วกด {{Run anyway}}</li><li>รอสักครู่ให้หน้าต่างติดตั้งเปิดขึ้น กด {{ติดตั้ง}} เมื่อเสร็จแล้วกด {{เปิด IngUn Text Editor}}</li></ol><p>ถ้าอยากเปลี่ยนโฟลเดอร์ ทางลัดบนเดสก์ท็อป หรือติดตั้งให้ทุกคนที่ใช้เครื่อง ให้กด {{ตัวเลือก}} ก่อน ใช้กับ Windows 10 หรือ 11</p></div>
<div data-p="mac"><ol class="steps"><li>เปิด<a href="/#download">หน้าดาวน์โหลด</a> เลือก Apple silicon ถ้าเครื่องใช้ชิป M1 ขึ้นไป หรือเลือก Intel ถ้าเป็นเครื่องรุ่นก่อนหน้า</li><li>เปิดไฟล์ .dmg ดับเบิลคลิกไอคอนแอพ แล้วกด {{ติดตั้ง}}</li><li>ถ้า Mac ไม่ให้เปิด ไปที่ {{System Settings}} เลือก {{Privacy &amp; Security}} เลื่อนลงแล้วกด {{Open Anyway}}</li></ol></div>
<div data-p="linux"><p>เลือกไฟล์ตามระบบที่ใช้ใน<a href="/#download">หน้าดาวน์โหลด</a></p><ul><li><b>Debian, Ubuntu, Mint:</b> ไฟล์ .deb ติดตั้งด้วย <code>sudo apt install ./ชื่อไฟล์.deb</code></li><li><b>Fedora, RHEL:</b> ไฟล์ .rpm ติดตั้งด้วย <code>sudo dnf install ./ชื่อไฟล์.rpm</code></li><li><b>openSUSE:</b> ไฟล์ .rpm ติดตั้งด้วย <code>sudo zypper install ./ชื่อไฟล์.rpm</code></li><li><b>Arch, Manjaro:</b> ไฟล์ .pacman ติดตั้งด้วย <code>sudo pacman -U ชื่อไฟล์.pacman</code></li><li><b>ระบบอื่น:</b> ไฟล์ .AppImage ให้สิทธิ์รันด้วย <code>chmod +x ชื่อไฟล์.AppImage</code> เปิดไฟล์ แล้วเลือก {{ติดตั้ง}} เพื่อเพิ่มลงเมนูแอพ หรือ {{เปิดเลยไม่ติดตั้ง}}</li></ul><p>ถ้าติดตั้งจาก AppImage ถอนได้โดยคลิกขวาที่ไอคอนแอพในเมนู แล้วเลือก {{ถอนการติดตั้ง}}</p></div>
<div data-p="android"><ol class="steps"><li>เปิด<a href="/#download">หน้าดาวน์โหลด</a>บนมือถือ แล้วแตะไฟล์ APK</li><li>แตะไฟล์ที่โหลดเสร็จ ถ้าเครื่องถาม ให้อนุญาตเบราว์เซอร์ติดตั้งแอพ ปิดสิทธิ์นี้ได้หลังติดตั้งเสร็จ</li><li>เปิดแอพ</li></ol><p>ใช้กับ Android 8 ขึ้นไป</p></div>
<h2 data-p="windows mac">ทำไมเครื่องจึงเตือน</h2><p data-p="windows mac">ตัวติดตั้งยังไม่มีใบรับรองจาก Microsoft หรือ Apple เครื่องจึงยังไม่รู้จักผู้เผยแพร่ คำเตือนนี้ไม่ได้แปลว่าพบไวรัส ให้เปิดเฉพาะไฟล์ที่ได้จากหน้าดาวน์โหลดของเรา</p>` },
en: { t: "Install the app", s: "Choose the right file, then open it the first time", b: `
<div class="warn" data-unreleased><b>The version for this device is not out yet</b>These steps apply once the files are on the <a href="/#download">download page</a>.</div>
<h2>Download and install</h2>
<div data-p="windows"><ol class="steps"><li>Open the <a href="/#download">download page</a> and choose the Windows file. Most PCs need x64.</li><li>Open the file. If a blue warning appears, press {{More info}}, then {{Run anyway}}.</li><li>Wait a moment for the installer window. Press {{Install}}, and when it finishes press {{Open IngUn Text Editor}}.</li></ol><p>To change the folder or the desktop shortcut, or to install for everyone on the computer, press {{Options}} first. Works on Windows 10 and 11.</p></div>
<div data-p="mac"><ol class="steps"><li>Open the <a href="/#download">download page</a>. Choose Apple silicon for a Mac with an M1 chip or newer, or Intel for an older one.</li><li>Open the .dmg file, double-click the app icon and press {{Install}}.</li><li>If your Mac blocks it, open {{System Settings}}, choose {{Privacy &amp; Security}}, scroll down and press {{Open Anyway}}.</li></ol></div>
<div data-p="linux"><p>Choose the file for your system on the <a href="/#download">download page</a>.</p><ul><li><b>Debian, Ubuntu, Mint:</b> the .deb file, installed with <code>sudo apt install ./file.deb</code></li><li><b>Fedora, RHEL:</b> the .rpm file, installed with <code>sudo dnf install ./file.rpm</code></li><li><b>openSUSE:</b> the .rpm file, installed with <code>sudo zypper install ./file.rpm</code></li><li><b>Arch, Manjaro:</b> the .pacman file, installed with <code>sudo pacman -U file.pacman</code></li><li><b>Others:</b> the .AppImage file. Allow it to run with <code>chmod +x file.AppImage</code>, open it, then choose {{Install}} to add it to your applications menu, or {{Open without installing}}.</li></ul><p>To remove an app installed from the AppImage, right-click its icon in the menu and choose {{Uninstall}}.</p></div>
<div data-p="android"><ol class="steps"><li>Open the <a href="/#download">download page</a> on your phone and tap the APK file.</li><li>Tap the finished download. If asked, allow your browser to install apps. You can turn that off again afterwards.</li><li>Open the app.</li></ol><p>Works on Android 8 or newer.</p></div>
<h2 data-p="windows mac">Why your computer warns you</h2><p data-p="windows mac">The installer does not have a certificate from Microsoft or Apple yet, so your computer does not know the publisher. It does not mean a virus was found. Open only files from our download page.</p>` } },

{ id: "screen", g: "start", mood: "look",
th: { t: "ทัวร์หน้าจอ", s: "รู้จักปุ่มสำคัญในหนึ่งนาที", b: `
<h2>อะไรอยู่ตรงไหน</h2><div data-demo="tour"></div><p data-p="android">ถ้าเปิดไว้ตั้งแต่สองไฟล์ จะมีแท็บให้สลับใต้แถบบน</p>
<h2>หน้าแรกของแอพ</h2><p>เมื่อยังไม่เปิดไฟล์ จะเห็นปุ่มใหญ่สี่ปุ่ม คือ {{ไฟล์ใหม่}} {{เปิดไฟล์}} {{เปิดโฟลเดอร์}} และ {{คุยกับ Claude}} ด้านล่างมีไฟล์ที่เปิดล่าสุด และทางลัดไปธีมสี ปลั๊กอิน ตั้งค่า และคู่มือนี้</p><figure class="pic" data-shot="phone-home" data-p="android" data-alt="หน้าแรกบนมือถือ"></figure>
<h2>เปลี่ยนเป็นภาษาอังกฤษ</h2><p>เปิด {{ตั้งค่า}} แล้วเลือกที่ {{ภาษา / Language}} หน้าจอจะเปลี่ยนทันที</p>` },
en: { t: "Tour of the screen", s: "The buttons that matter, in a minute", b: `
<h2>What is where</h2><div data-demo="tour"></div><p data-p="android">With two or more files open, tabs appear under the top bar.</p>
<h2>The start page</h2><p>With no file open you see four large buttons: {{New file}}, {{Open file}}, {{Open folder}} and {{Chat with Claude}}. Below them are your recent files and links to colour themes, plugins, settings and this guide.</p><figure class="pic" data-shot="phone-home" data-p="android" data-alt="The start page on a phone, in Thai"></figure>
<h2>Switch to English</h2><p>The app starts in Thai. Open {{ตั้งค่า}} (Settings) and choose English at {{ภาษา / Language}}. The screen changes at once.</p>` } },

{ id: "files", g: "daily", mood: "open",
th: { t: "เปิดและบันทึกไฟล์", s: "เปิดทีละไฟล์ หรือทั้งโฟลเดอร์ก็ได้", b: `
<h2>เปิดไฟล์</h2><ul data-p="pc"><li>[[Ctrl+O]] เปิดไฟล์ และ [[Ctrl+K Ctrl+O]] เปิดทั้งโฟลเดอร์</li><li>ลากไฟล์จากเครื่องมาวางในหน้าต่างก็ได้</li><li>เปิดโฟลเดอร์แล้ว กด [[Ctrl+P]] เพื่อไปที่ไฟล์จากชื่อ</li></ul><p data-p="android">แตะ {{ไฟล์}} ที่แถบล่าง แล้วเลือก {{เปิดโฟลเดอร์}} หรือ {{เปิดไฟล์}}</p>
<div data-demo="palette"></div>
<h2>สร้าง เปลี่ยนชื่อ และลบ</h2><p><span data-p="pc">คลิกขวาที่ไฟล์หรือโฟลเดอร์</span><span data-p="android">แตะค้างที่ไฟล์หรือโฟลเดอร์</span>ในรายชื่อเพื่อดูคำสั่ง ปุ่มสร้างไฟล์และโฟลเดอร์อยู่ด้านบนของรายชื่อ</p><p data-p="pc">ไฟล์ที่ลบจะไปอยู่ในถังขยะของเครื่อง กู้คืนได้</p><div class="warn" data-p="android"><b>บน Android ลบแล้วกู้คืนไม่ได้</b>แอพจะถามก่อนลบทุกครั้ง</div>
<h2>บันทึก</h2><p><span data-p="pc">กด [[Ctrl+S]] เพื่อบันทึก หรือ [[Ctrl+Shift+S]] เพื่อบันทึกเป็นไฟล์ใหม่</span><span data-p="android">แตะรูปแผ่นดิสก์ด้านบน</span> <span data-p="pc">จุดบนแท็บบอกว่ามีงานที่ยังไม่บันทึก</span><span data-p="android">ถ้ามีงานที่ยังไม่บันทึก จะเห็นคำว่า {{ยังไม่บันทึก}} ใต้ชื่อไฟล์</span></p><ul><li>ปิดแอพโดยยังไม่บันทึก งานจะยังอยู่เมื่อเปิดใหม่ แต่ถ้าปิดแท็บ แอพจะถามว่าให้บันทึกไหม</li><li>ให้บันทึกเองได้ที่ {{ตั้งค่า}} หัวข้อ {{บันทึกอัตโนมัติ}}</li><li>ถ้าโปรแกรมอื่นแก้ไฟล์เดียวกัน แอพจะโหลดใหม่ให้ หรือถามก่อนถ้าคุณมีงานค้างอยู่</li></ul>
<h2>ไฟล์ที่ไม่ใช่ข้อความ</h2><p>รูปภาพจะแสดงเป็นภาพ ส่วนไฟล์อื่นแสดงเป็นเลขฐานสิบหก <span data-p="pc">คลิกที่ไบต์</span><span data-p="android">แตะที่ไบต์</span>แล้วพิมพ์เลขสองตัวเพื่อแก้ เปิดไฟล์ได้ใหญ่สุด 400 MB</p>` },
en: { t: "Open and save files", s: "One file at a time, or a whole folder", b: `
<h2>Open files</h2><ul data-p="pc"><li>[[Ctrl+O]] opens a file and [[Ctrl+K Ctrl+O]] opens a whole folder.</li><li>You can also drop files on the window.</li><li>With a folder open, press [[Ctrl+P]] to go to a file by name.</li></ul><p data-p="android">Tap {{Files}} at the bottom, then {{Open folder}} or {{Open file}}.</p>
<div data-demo="palette"></div>
<h2>Create, rename and delete</h2><p><span data-p="pc">Right-click a file or folder in the list</span><span data-p="android">Press and hold a file or folder in the list</span> to see its commands. The buttons for a new file and folder are above the list.</p><p data-p="pc">Deleted files go to your computer’s trash, where you can restore them.</p><div class="warn" data-p="android"><b>On Android, deleting cannot be undone</b>The app always asks first.</div>
<h2>Save</h2><p><span data-p="pc">Press [[Ctrl+S]] to save, or [[Ctrl+Shift+S]] to save as a new file.</span><span data-p="android">Tap the disk at the top.</span> <span data-p="pc">A dot on the tab means there are unsaved changes.</span><span data-p="android">{{Not saved}} under the file name means there are unsaved changes.</span></p><ul><li>Close the app without saving and your work is still there next time. Close a tab and the app asks whether to save.</li><li>To save by itself, open {{Settings}} and find {{Auto save}}.</li><li>If another program changes the same file, the app loads it again, or asks first if you have unsaved work.</li></ul>
<h2>Files that are not text</h2><p>Pictures are shown as pictures. Other files are shown as hex: <span data-p="pc">click a byte</span><span data-p="android">tap a byte</span> and type two digits to change it. Files can be up to 400 MB.</p>` } },

{ id: "edit", g: "daily", mood: "wink",
th: { t: "แก้ไขให้เร็วขึ้น", s: "แก้หลายจุดพร้อมกัน พับโค้ด และจัดรูปแบบ", b: `
<div data-p="pc"><h2>แก้หลายจุดพร้อมกัน</h2><ul><li>เลือกคำหนึ่ง แล้วกด [[Ctrl+D]] เพื่อเลือกคำเดียวกันจุดถัดไป พิมพ์ครั้งเดียวเปลี่ยนทุกจุด</li><li data-p="windows linux">กด [[Ctrl]] ค้างแล้วคลิก เพื่อเพิ่มเคอร์เซอร์</li><li data-p="mac">กด [[⌘]] ค้างแล้วคลิก เพื่อเพิ่มเคอร์เซอร์</li><li>กด [[Alt]] ค้างแล้วลาก เพื่อเลือกเป็นกรอบสี่เหลี่ยม</li></ul></div>
<div data-p="android"><h2>แถบสัญลักษณ์</h2><p>เหนือแป้นพิมพ์มีปุ่มเลิกทำ แท็บ ลูกศร และวงเล็บ ปัดไปทางซ้ายเพื่อดูตัวอื่น วงเล็บและเครื่องหมายคำพูดจะใส่ให้เป็นคู่ ถ้าไม่ต้องการ ปิดได้ในตั้งค่า</p></div>
<h2>พับโค้ด</h2><p>กดลูกศรข้างเลขบรรทัดเพื่อย่อส่วนนั้น<span data-p="pc"> หรือกด [[Ctrl+K Ctrl+0]] เพื่อพับทั้งหมด และ [[Ctrl+K Ctrl+J]] เพื่อขยาย</span></p>
<h2>จัดรูปแบบโค้ด</h2><p><span data-p="pc">กด [[Alt+Shift+F]]</span><span data-p="android">แตะเมนูจุดสามจุด แล้วเลือก {{จัดรูปแบบเอกสาร}}</span> ใช้ได้เลยกับ JavaScript, TypeScript, HTML, CSS, JSON, YAML, Markdown และ GraphQL ภาษาอื่นเพิ่มได้ด้วยปลั๊กอิน<span data-p="pc">หรือตัวช่วยของภาษานั้น</span></p><p>ให้จัดทุกครั้งที่บันทึกได้ โดยเปิด {{จัดรูปแบบโค้ดเมื่อบันทึก}} ในตั้งค่า</p>
<h2>ดูตัวอย่าง Markdown</h2><p>เปิดไฟล์ .md แล้ว<span data-p="pc">กด [[Ctrl+Shift+V]]</span><span data-p="android">แตะเมนูจุดสามจุด แล้วเลือก {{ดูตัวอย่าง Markdown}}</span> หน้าตัวอย่างจะเปลี่ยนตามที่คุณพิมพ์</p>` },
en: { t: "Edit faster", s: "Many places at once, folding and formatting", b: `
<div data-p="pc"><h2>Edit many places at once</h2><ul><li>Select a word and press [[Ctrl+D]] to add the next match. Type once and every one changes.</li><li data-p="windows linux">Hold [[Ctrl]] and click to add a cursor.</li><li data-p="mac">Hold [[⌘]] and click to add a cursor.</li><li>Hold [[Alt]] and drag to select a rectangle.</li></ul></div>
<div data-p="android"><h2>The symbol bar</h2><p>Above the keyboard are undo, Tab, arrows and brackets. Swipe left for more. Brackets and quotes come in pairs. You can turn the bar off in the settings.</p></div>
<h2>Fold code</h2><p>Press the arrow beside a line number to fold that part.<span data-p="pc"> [[Ctrl+K Ctrl+0]] folds everything and [[Ctrl+K Ctrl+J]] opens it again.</span></p>
<h2>Format code</h2><p><span data-p="pc">Press [[Alt+Shift+F]].</span><span data-p="android">Tap the three dots and choose {{Format document}}.</span> It works straight away for JavaScript, TypeScript, HTML, CSS, JSON, YAML, Markdown and GraphQL. Plugins <span data-p="pc">or a language’s own helper </span>add more.</p><p>To format on every save, turn on {{Format on save}} in the settings.</p>
<h2>Preview Markdown</h2><p>Open an .md file and <span data-p="pc">press [[Ctrl+Shift+V]]</span><span data-p="android">tap the three dots, then {{Preview Markdown}}</span>. The preview changes as you type.</p>` } },

{ id: "search", g: "daily", mood: "look",
th: { t: "ค้นหาและแทนที่", s: "หาในไฟล์เดียว หรือทั้งโฟลเดอร์", b: `
<h2>ในไฟล์ที่เปิดอยู่</h2><p><span data-p="pc">กด [[Ctrl+F]] เพื่อค้นหา หรือ [[Ctrl+H]] เพื่อค้นหาและแทนที่</span><span data-p="android">แตะแว่นขยายด้านบนเพื่อค้นหา หรือแตะเมนูจุดสามจุด แล้วเลือก {{ค้นหาและแทนที่}}</span></p>
<h2>ทุกไฟล์ในโฟลเดอร์</h2><ol class="steps"><li><span data-p="pc">กด [[Ctrl+Shift+F]]</span><span data-p="android">แตะ {{ค้นหา}} ที่แถบล่าง</span></li><li>พิมพ์คำที่ต้องการ แล้วกดผลลัพธ์เพื่อไปที่จุดนั้น</li><li>ถ้าจะแทนที่ พิมพ์คำใหม่ แล้วกด {{แทนที่ทั้งหมด}} แอพจะบอกจำนวนจุดและให้ยืนยันก่อน</li></ol>
<figure class="pic" data-shot="search" data-p="pc" data-alt="ผลการค้นหาแยกตามไฟล์ และทำสีคำที่ตรงกัน"></figure>
<h2>ค้นให้ตรงขึ้น</h2><ul><li>[[Aa]] ตัวพิมพ์เล็กใหญ่ต้องตรงกัน</li><li>[[ab]] ต้องตรงทั้งคำ</li><li>[[.*]] ค้นด้วย Regex</li><li>{{เลือกเฉพาะบางไฟล์}} จำกัดชนิดหรือโฟลเดอร์ เช่น <code>*.ts, src/**</code></li></ul>
<div class="warn"><b>แทนที่แล้วบันทึกทันที</b>การแทนที่ทั้งโฟลเดอร์จะบันทึกทุกไฟล์ที่เปลี่ยนให้เลย ตรวจผลการค้นหาก่อนกดยืนยัน</div>` },
en: { t: "Search and replace", s: "In one file, or in a whole folder", b: `
<h2>In the open file</h2><p><span data-p="pc">Press [[Ctrl+F]] to find, or [[Ctrl+H]] to find and replace.</span><span data-p="android">Tap the magnifier at the top to find, or the three dots and {{Find and replace}}.</span></p>
<h2>In every file of a folder</h2><ol class="steps"><li><span data-p="pc">Press [[Ctrl+Shift+F]].</span><span data-p="android">Tap {{Search}} at the bottom.</span></li><li>Type what you are looking for, then press a result to go there.</li><li>To replace, type the new words and press {{Replace all}}. The app tells you how many places will change and asks you to confirm.</li></ol>
<figure class="pic" data-shot="search" data-p="pc" data-alt="Results are grouped by file, with the matches marked"></figure>
<h2>Narrow it down</h2><ul><li>[[Aa]] matches capital and small letters exactly</li><li>[[ab]] matches whole words</li><li>[[.*]] searches with a regex</li><li>{{Limit to some files}} keeps to a type or folder, such as <code>*.ts, src/**</code></li></ul>
<div class="warn"><b>Replacing saves straight away</b>Replace all saves every file it changes. Check the results before you confirm.</div>` } },

{ id: "code", g: "daily", mood: "open",
th: { t: "ภาษาและตัวช่วยเขียนโค้ด", s: "สีโค้ด เติมคำ แจ้งจุดผิด และรันไฟล์", b: `
<h2>เลือกภาษาของไฟล์</h2><p>แอพดูจากชื่อไฟล์และนามสกุลให้เอง ถ้าไม่ตรง <span data-p="pc">กดชื่อภาษามุมขวาล่าง หรือกด [[Ctrl+K M]] แล้วเลือกใหม่</span><span data-p="android">ให้เปลี่ยนชื่อไฟล์ให้มีนามสกุลของภาษานั้น</span></p>
<div data-p="pc"><h2>เติมคำและแจ้งจุดผิด</h2><p>TypeScript, JavaScript, HTML, CSS, JSON และ Python ใช้ได้เลย เริ่มพิมพ์แล้วรายการแนะนำจะขึ้นมา กด [[Tab]] เพื่อเลือก</p><ul><li>[[F12]] ไปที่ประกาศ</li><li>[[F2]] เปลี่ยนชื่อตัวแปรทุกที่</li><li>[[Ctrl+Shift+M]] ดูปัญหาในไฟล์ที่เปิดอยู่</li></ul>
<p>ภาษาอื่น เช่น Go, Rust, C++, Java และ PHP ใช้ตัวช่วยที่ติดตั้งในเครื่อง ดูรายชื่อและวิธีติดตั้งใน {{ตั้งค่า}} หัวข้อ {{ตัวช่วยเขียนโค้ดรายภาษา}} ติดตั้งแล้วกด {{ตรวจหาใหม่}}</p>
<h2>รันไฟล์</h2><p>กด [[F5]] แอพจะบันทึกแล้วรันไฟล์ในเทอร์มินัล รองรับกว่า 25 ภาษา เครื่องของคุณต้องมีตัวรันของภาษานั้นอยู่แล้ว เช่น Python หรือ Node.js</p><figure class="pic" data-shot="terminal" data-alt="ผลของ report.py แสดงในเทอร์มินัลด้านล่าง"></figure>
<h2>เทอร์มินัล</h2><p>กด [[Ctrl+\`]] เพื่อเปิดหรือซ่อน กด {{เพิ่ม}} เพื่อเปิดอีกอัน</p></div>
<div class="tip" data-p="android"><b>เติมคำและรันไฟล์มีเฉพาะบนคอมพิวเตอร์</b>บน Android ยังเห็นสีโค้ด พับโค้ด และจัดรูปแบบได้ตามปกติ</div>` },
en: { t: "Languages and code help", s: "Colours, completion, errors and running files", b: `
<h2>Choose the language of a file</h2><p>The app works it out from the file name. If it is wrong, <span data-p="pc">click the language at the bottom right, or press [[Ctrl+K M]], and choose another.</span><span data-p="android">rename the file so it ends with that language’s extension.</span></p>
<div data-p="pc"><h2>Completion and errors</h2><p>TypeScript, JavaScript, HTML, CSS, JSON and Python work straight away. Suggestions appear as you type; press [[Tab]] to take one.</p><ul><li>[[F12]] goes to the definition</li><li>[[F2]] renames a symbol everywhere</li><li>[[Ctrl+Shift+M]] lists the problems in the open files</li></ul>
<p>Others, such as Go, Rust, C++, Java and PHP, use a helper installed on your computer. {{Settings}} lists them with how to install each one, under {{Language servers}}. Press {{Look again}} afterwards.</p>
<h2>Run a file</h2><p>Press [[F5]]. The app saves the file and runs it in the terminal. It works for more than 25 languages. Your computer needs what that language runs on, such as Python or Node.js.</p><figure class="pic" data-shot="terminal" data-alt="The result of report.py appears in the terminal below"></figure>
<h2>The terminal</h2><p>[[Ctrl+\`]] shows or hides it. Press {{New}} to open another.</p></div>
<div class="tip" data-p="android"><b>Completion and running files are for computers</b>On Android you still get code colours, folding and formatting.</div>` } },

{ id: "thai", g: "daily", mood: "wow",
th: { t: "ไฟล์ไทยที่อ่านไม่ออก", s: "เปลี่ยนรหัสอักขระ แล้วภาษาไทยจะกลับมา", b: `
<div data-demo="thai"></div>
<h2>ทำไมตัวอักษรจึงเพี้ยน</h2><p>ไฟล์ไทยรุ่นเก่าเก็บด้วยรหัส Windows-874 หรือ TIS-620 ส่วนไฟล์สมัยนี้ใช้ UTF-8 ถ้าโปรแกรมอ่านผิดรหัส จะเห็นเป็นตัวแปลกๆ แต่ข้อมูลในไฟล์ยังอยู่ครบ แอพเดารหัสให้ตอนเปิด และเปลี่ยนเองได้ถ้าเดาผิด</p>
<div data-p="pc"><h2>เปิดใหม่ให้ถูกรหัส</h2><ol class="steps"><li>กดชื่อรหัสที่แถบล่าง เช่น {{UTF-8}}</li><li>เลือก {{เปิดใหม่ด้วยรหัสอื่น}}</li><li>เลือก {{Thai (Windows-874 / TIS-620)}}</li></ol>
<h2>แปลงเป็น UTF-8</h2><p>เมื่ออ่านออกแล้ว กดชื่อรหัสอีกครั้ง เลือกบันทึกเป็นรหัสอื่น แล้วเลือก {{UTF-8}} โปรแกรมรุ่นใหม่จะเปิดไฟล์นี้ได้ถูกต้อง</p></div>
<div class="tip" data-p="android"><b>เปลี่ยนรหัสเองบนคอมพิวเตอร์</b>บน Android แอพเดารหัสให้ตอนเปิดไฟล์ และบันทึกกลับด้วยรหัสเดิม</div>
<div class="warn"><b>อย่าบันทึกตอนที่ยังอ่านไม่ออก</b>ให้เปลี่ยนรหัสจนอ่านได้ก่อน แล้วค่อยแก้หรือบันทึก</div>` },
en: { t: "Thai files that look garbled", s: "Change the encoding and the Thai comes back", b: `
<div data-demo="thai"></div>
<h2>Why the letters look wrong</h2><p>Older Thai files are stored as Windows-874 or TIS-620. Newer ones use UTF-8. Read with the wrong encoding, the text turns into odd symbols, but nothing in the file is lost. The app guesses the encoding when it opens a file, and you can change it if the guess is wrong.</p>
<div data-p="pc"><h2>Open it again the right way</h2><ol class="steps"><li>Click the encoding in the status bar, such as {{UTF-8}}.</li><li>Choose {{Reopen with another encoding}}.</li><li>Choose {{Thai (Windows-874 / TIS-620)}}.</li></ol>
<h2>Convert to UTF-8</h2><p>Once you can read it, click the encoding again, choose to save with another encoding, then {{UTF-8}}. Newer programs will open the file correctly.</p></div>
<div class="tip" data-p="android"><b>Change it by hand on a computer</b>On Android the app guesses the encoding when it opens a file and saves with the same one.</div>
<div class="warn"><b>Do not save while it is unreadable</b>Change the encoding until you can read the text, then edit or save.</div>` } },

{ id: "claude", g: "ai", mood: "happy",
th: { t: "เริ่มใช้ Claude", s: "ใส่คีย์ครั้งเดียว แล้วสั่งงานได้เลย", b: `
<h2>เชื่อมต่อครั้งแรก</h2><p>Claude ในแอพใช้คีย์ API ของคุณเอง เป็นบัญชีคนละส่วนกับแพ็กเกจของ claude.ai และคิดเงินตามที่ใช้</p><ol class="steps"><li><span data-p="pc">กด {{Claude}} มุมขวาบน หรือ [[Ctrl+Shift+I]]</span><span data-p="android">แตะ {{Claude}} ที่แถบล่าง</span></li><li>กด {{สร้างคีย์ที่ Claude Console}} ลงชื่อเข้าใช้ เติมเครดิต แล้วสร้างคีย์</li><li>คัดลอกคีย์ที่ขึ้นต้นด้วย <code>sk-ant-</code> มาวาง แล้วกด {{เชื่อมต่อ}}</li></ol>
<div class="warn"><b>คีย์เหมือนรหัสผ่านที่ผูกกับเงินของคุณ</b>อย่าส่งให้ใครหรือวางในไฟล์งาน แอพเก็บคีย์แบบเข้ารหัสในเครื่อง และส่งไปที่ Anthropic เท่านั้น ลบได้ใน {{ตั้งค่า}} หัวข้อ Claude</div>
<h2>สั่งงาน</h2><p>เปิดโฟลเดอร์งานก่อน เพื่อให้ Claude เห็นไฟล์ที่เกี่ยวข้อง แล้วพิมพ์สิ่งที่ต้องการเป็นภาษาไทยได้เลย เช่น</p><ul><li>อธิบายไฟล์นี้ให้เข้าใจง่าย</li><li>หาจุดผิดในไฟล์นี้แล้วแก้ให้</li><li>เพิ่มช่องส่วนลดในหน้าสั่งซื้อ และแก้ยอดรวมให้ถูก</li></ul>
<p data-p="pc">อยากให้ทำเฉพาะบางส่วน เลือกโค้ดแล้วกด [[Ctrl+I]]</p><p data-p="android">อยากให้ทำเฉพาะบางส่วน เลือกโค้ดก่อน แล้วค่อยแตะ {{Claude}}</p>
<div class="tip"><b>น้อง IngUn กระซิบ</b>บอกผลลัพธ์ที่อยากได้ให้ชัด เช่น “ยอดรวมต้องปัดเป็นจำนวนเต็ม” Claude จะทำได้ตรงกว่าบอกแค่ “แก้ให้หน่อย”</div>` },
en: { t: "Start with Claude", s: "Add your key once, then ask away", b: `
<h2>Connect the first time</h2><p>Claude in the app uses your own API key. It is separate from a claude.ai plan and is billed by use.</p><ol class="steps"><li><span data-p="pc">Press {{Claude}} at the top right, or [[Ctrl+Shift+I]].</span><span data-p="android">Tap {{Claude}} at the bottom.</span></li><li>Press {{Create a key in the Claude Console}}. Sign in, add credit and create a key.</li><li>Copy the key, which starts with <code>sk-ant-</code>, paste it and press {{Connect}}.</li></ol>
<div class="warn"><b>A key is like a password to your money</b>Do not send it to anyone or put it in your files. The app stores it encrypted on your device and sends it only to Anthropic. Remove it in {{Settings}}, under Claude.</div>
<h2>Ask for something</h2><p>Open your folder first, so Claude can see the files it needs. Then say what you want in your own words:</p><ul><li>Explain this file simply</li><li>Find and fix the bugs in this file</li><li>Add a discount box to the order page and correct the total</li></ul>
<p data-p="pc">To work on one part only, select the code and press [[Ctrl+I]].</p><p data-p="android">To work on one part only, select the code before you tap {{Claude}}.</p>
<div class="tip"><b>A tip from the IngUn cat</b>Say what the result should be, such as “the total must be a whole number”. Claude does better with that than with “please fix”.</div>` } },

{ id: "allow", g: "ai", mood: "look",
th: { t: "ตรวจและอนุญาตการแก้", s: "เห็นก่อนบันทึก และย้อนกลับได้", b: `
<div data-demo="approve"></div>
<h2>อ่านการแก้</h2><p>สีแดงคือของเดิม สีเขียวคือของใหม่ กด {{ดูเต็มจอ}} ถ้าการแก้ยาว</p><figure class="pic" data-shot="claude" data-p="pc" data-alt="Claude เสนอการแก้ order.ts และรอให้กดอนุญาต คำตอบในภาพเป็นตัวอย่าง"></figure>
<ul><li>{{ใช้การแก้นี้}} บันทึกการแก้นี้</li><li>{{ใช้ทุกการแก้ในแชตนี้}} ไม่ต้องถามเรื่องแก้ไฟล์อีกในแชตนี้</li><li>{{ไม่ใช้}} ข้ามไป แล้วบอก Claude ได้ว่าอยากได้แบบไหน</li></ul>
<p>ใช้ไปแล้วเปลี่ยนใจ กดที่รายการนั้น แล้วกด {{ย้อนกลับ}}</p>
<h2>สามโหมด</h2><p>เลือกได้ใต้ช่องพิมพ์</p><ul><li>{{ถามก่อนแก้}} ให้ดูทุกการแก้ก่อนบันทึก เป็นค่าเริ่มต้น</li><li>{{แก้ไฟล์ได้เลย}} แก้และสร้างไฟล์โดยไม่ถาม แต่ยังย้อนกลับได้</li><li>{{วางแผนอย่างเดียว}} อ่านและแนะนำ โดยไม่แตะไฟล์</li></ul>
<h2>คำสั่งและการลบ</h2><p><span data-p="pc">Claude ขออนุญาตก่อนรันคำสั่ง อ่านคำสั่งให้เข้าใจก่อนกด {{รัน}} ถ้าเลือก {{รันคำสั่งนี้ได้เสมอในแชตนี้}} จะใช้กับคำสั่งเดิมทุกตัวอักษรเท่านั้น ส่วน</span>การลบไฟล์จะถามทุกครั้ง ไม่ว่าใช้โหมดไหน</p>` },
en: { t: "Check and allow changes", s: "See them before they are saved, and undo them after", b: `
<div data-demo="approve"></div>
<h2>Read a change</h2><p>Red is the old text and green is the new. Press {{Full view}} for a long change.</p><figure class="pic" data-shot="claude" data-p="pc" data-alt="Claude suggests a change to order.ts and waits for permission. The answer shown is a sample"></figure>
<ul><li>{{Apply}} saves this change.</li><li>{{Apply all in this chat}} stops asking about edits in this chat.</li><li>{{Decline}} skips it. You can then tell Claude what you would prefer.</li></ul>
<p>Changed your mind? Press the item in the chat, then {{Undo}}.</p>
<h2>Three modes</h2><p>Choose one under the message box.</p><ul><li>{{Ask first}} shows every change before saving. The app starts with this.</li><li>{{Edit freely}} edits and creates files without asking. You can still undo.</li><li>{{Plan only}} reads and advises without touching your files.</li></ul>
<h2>Commands and deleting</h2><p><span data-p="pc">Claude asks before it runs a command. Read and understand it before you press {{Run}}. {{Always run this one in this chat}} covers only that exact command. </span>Deleting a file always asks, in every mode.</p>` } },

{ id: "models", g: "ai", mood: "open",
th: { t: "โมเดลและค่าใช้จ่าย", s: "เลือกให้พอดีกับงาน", b: `
<h2>เลือกโมเดล</h2><p>เลือกได้ใต้ช่องพิมพ์ เปลี่ยนระหว่างแชตได้</p><ul><li><b>Opus 5.6</b> เหมาะกับงานโค้ดทั่วไป เป็นค่าเริ่มต้น</li><li><b>Fable 5.2</b> เก่งที่สุด ราคาสูงกว่า</li><li><b>Sonnet 5.6</b> ประหยัดกว่า</li><li><b>Haiku 5.5</b> เร็วและถูกที่สุด</li></ul><p>ปรับ {{ความละเอียดในการคิด}} ได้ในตั้งค่า ยิ่งสูงยิ่งรอบคอบ แต่ช้าและใช้เงินมากขึ้น</p>
<h2>คุมค่าใช้จ่าย</h2><ul><li>แชตยิ่งยาวยิ่งใช้เงินมากขึ้น เปลี่ยนงานแล้วกด + เพื่อเริ่มแชตใหม่</li><li>ตัวเลขใต้ช่องพิมพ์บอกความยาวของแชตและคำตอบ</li><li>ดูยอดเงินและตั้งวงเงินได้ใน Claude Console</li></ul>
<div data-p="pc"><h2>ใช้ Claude Code แทน</h2><p>ถ้าติดตั้ง Claude Code ไว้ในเครื่องแล้ว กดรูปเทอร์มินัลด้านบนแผง Claude เพื่อเปิดในแอพ แบบนี้ใช้บัญชี Claude ที่ลงชื่อไว้ใน Claude Code</p></div>` },
en: { t: "Models and cost", s: "Match the model to the job", b: `
<h2>Choose a model</h2><p>Pick one under the message box. You can change it during a chat.</p><ul><li><b>Opus 5.6</b> suits most coding work. The app starts with it.</li><li><b>Fable 5.2</b> is the most capable and costs more.</li><li><b>Sonnet 5.6</b> is cheaper.</li><li><b>Haiku 5.5</b> is the fastest and cheapest.</li></ul><p>{{Effort}} in the settings makes Claude more careful as it goes up, but also slower and more expensive.</p>
<h2>Keep the cost down</h2><ul><li>Longer chats cost more. When you change task, press + to start a new one.</li><li>The numbers under the message box show how long the chat and the answers are.</li><li>See your spending and set a limit in the Claude Console.</li></ul>
<div data-p="pc"><h2>Use Claude Code instead</h2><p>If Claude Code is installed on your computer, press the terminal button at the top of the Claude panel to open it in the app. It uses the Claude account you signed in to there.</p></div>` } },

{ id: "plugins", g: "help", mood: "wink",
th: { t: "ปลั๊กอิน", s: "เพิ่มธีม ภาษา และเครื่องมือ", b: `
<h2>ค้นหาและติดตั้ง</h2><ol class="steps"><li><span data-p="pc">กด [[Ctrl+Shift+X]]</span><span data-p="android">แตะ {{ปลั๊กอิน}} ที่แถบล่าง</span></li><li>พิมพ์ชื่อ หรือเลือกหมวด เช่น {{ธีมสี}}</li><li>กดชื่อปลั๊กอินเพื่อดูรายละเอียด เช่น สิ่งที่เพิ่มให้ คะแนน และใช้กับเครื่องนี้ได้แค่ไหน<span data-p="android"> แตะลูกศรมุมซ้ายบนเพื่อกลับ</span></li><li>กด {{ติดตั้ง}} ถ้าปลั๊กอินมีโค้ด แอพจะบอกชื่อผู้เผยแพร่และให้ยืนยันก่อน</li></ol><p>แถบเปอร์เซ็นต์บอกว่าโหลดถึงไหนแล้ว กดติดตั้งหลายตัวได้เลย แอพจะทำทีละตัวตามคิว</p>
<p>มีไฟล์ .vsix อยู่แล้ว <span data-p="pc">กดไอคอนด้านบนของแผงปลั๊กอิน</span><span data-p="android">เปิดแท็บ {{ติดตั้งแล้ว}} เลื่อนลงล่างสุด แล้วแตะ {{ติดตั้งจากไฟล์ .vsix}}</span></p>
<h2>ปิดหรือถอนปลั๊กอิน</h2><p>แท็บ {{ติดตั้งแล้ว}} มีสวิตช์เปิดปิดของแต่ละตัว ถ้าจะถอน กดชื่อปลั๊กอิน แล้วกด {{ถอนออก}} แอพจะให้ยืนยันก่อน</p>
<h2>ปลั๊กอินไหนใช้ได้</h2><ul><li><b>ใช้ได้เต็มที่:</b> ธีมสี ไอคอนไฟล์ ภาษา และ snippet</li><li><b>ใช้ได้บางส่วน:</b> ปลั๊กอินที่มีโค้ด<span data-p="android"> เฉพาะตัวที่รองรับเบราว์เซอร์</span></li><li><b>ยังใช้ไม่ได้:</b> ตัวดีบัก แผงด้านข้างหรือหน้าเว็บของปลั๊กอิน โน้ตบุ๊ก และปลั๊กอินที่ Microsoft ให้ใช้เฉพาะ VS Code</li></ul><p>แอพค้นหาจาก Open VSX ซึ่งไม่ใช่ร้านเดียวกับ VS Code บางตัวจึงอาจไม่มี</p>
<div class="warn"><b>ติดตั้งเฉพาะที่ไว้ใจ</b>ปลั๊กอินที่มีโค้ดเข้าถึงไฟล์<span data-p="android">ที่คุณเปิด</span>ได้<span data-p="pc">เหมือนโปรแกรมทั่วไป</span></div>` },
en: { t: "Plugins", s: "Add themes, languages and tools", b: `
<h2>Find and install</h2><ol class="steps"><li><span data-p="pc">Press [[Ctrl+Shift+X]].</span><span data-p="android">Tap {{Plugins}} at the bottom.</span></li><li>Type a name, or choose a group such as {{Themes}}.</li><li>Press a plugin’s name for its details, such as what it adds, its rating and how well it works on this device.<span data-p="android"> The arrow at the top left takes you back.</span></li><li>Press {{Install}}. If the plugin contains code, the app names the publisher and asks you to confirm.</li></ol><p>A bar shows how much has downloaded. You can start several, and the app installs them one after another.</p>
<p>If you have a .vsix file, <span data-p="pc">press the icon at the top of the plugin panel.</span><span data-p="android">open the {{Installed}} tab, scroll to the end and tap {{Install from a .vsix file}}.</span></p>
<h2>Turn off or uninstall a plugin</h2><p>The {{Installed}} tab has a switch for each plugin. To remove one, press its name, then {{Uninstall}}. The app asks you to confirm.</p>
<h2>Which plugins work</h2><ul><li><b>Fully:</b> colour themes, file icons, languages and snippets</li><li><b>Partly:</b> plugins that contain code<span data-p="android">, if they are made to run in a browser</span></li><li><b>Not yet:</b> debuggers, side panels or web pages from plugins, notebooks, and plugins Microsoft allows only in VS Code</li></ul><p>The app searches Open VSX, which is not the same shop as VS Code’s, so some may be missing.</p>
<div class="warn"><b>Install only what you trust</b>A plugin with code can reach <span data-p="pc">your files like any program</span><span data-p="android">the files you open</span>.</div>` } },

{ id: "settings", g: "help", mood: "happy",
th: { t: "ปรับให้ถนัด", s: "ธีม ตัวอักษร ภาษา และคีย์ลัด", b: `
<h2>เปิดการตั้งค่า</h2><p><span data-p="pc">กด {{ตั้งค่า}} มุมซ้ายล่าง หรือ [[Ctrl+,]]</span><span data-p="android">แตะไอคอนตั้งค่าข้างจุดสามจุดด้านบน ถ้ากำลังเปิดไฟล์อยู่ ให้แตะจุดสามจุด แล้วเลือก {{ตั้งค่า}}</span> ทุกอย่างเปลี่ยนทันที ไม่ต้องกดบันทึก หน้านี้แบ่งเป็นหมวด กดชื่อหมวดเพื่อข้ามไปได้</p>
<figure class="pic" data-shot="settings" data-p="pc" data-alt="หน้าตั้งค่า หัวข้อหน้าตาและการแก้ไข"></figure>
<ul><li>{{ธีมสี}} มี 67 แบบ และเพิ่มได้ด้วยปลั๊กอิน<span data-p="pc"> กด [[Ctrl+K Ctrl+T]] เพื่อลองดูทีละธีม</span></li><li>{{สลับมืดและสว่างตามเครื่อง}} เปลี่ยนโทนตามระบบ</li><li>{{ขนาดตัวอักษร}} ตั้งแต่ 8 ถึง 40<span data-p="pc"> หรือกด [[Ctrl+=]] และ [[Ctrl+-]]</span></li><li>{{ตัดบรรทัดยาวให้พอดีจอ}} ไม่ต้องเลื่อนไปทางขวา</li></ul>
<div data-p="pc"><h2>เปลี่ยนคีย์ลัด</h2><ol class="steps"><li>เลื่อนไปที่หัวข้อ {{ปุ่มลัด}} แล้วค้นหาคำสั่ง</li><li>กดปุ่มเดิมของคำสั่งนั้น แล้วกดปุ่มใหม่ที่ต้องการ</li><li>กด {{คืนค่าเดิม}} เมื่ออยากกลับไปใช้ของเดิม</li></ol></div>` },
en: { t: "Make it yours", s: "Theme, text, language and shortcuts", b: `
<h2>Open the settings</h2><p><span data-p="pc">Press {{Settings}} at the bottom left, or [[Ctrl+,]].</span><span data-p="android">Tap the settings icon beside the three dots at the top. With a file open, tap the three dots and choose {{Settings}}.</span> Changes apply at once, with nothing to save. The page is split into sections; press a section’s name to jump to it.</p>
<figure class="pic" data-shot="settings" data-p="pc" data-alt="The settings page, in Thai, with appearance and editing"></figure>
<ul><li>{{Colour theme}}: 67 to choose from, and plugins add more.<span data-p="pc"> [[Ctrl+K Ctrl+T]] lets you try them one by one.</span></li><li>{{Follow the system light and dark mode}} changes with your device.</li><li>{{Font size}}: from 8 to 40<span data-p="pc">, or press [[Ctrl+=]] and [[Ctrl+-]]</span>.</li><li>{{Wrap long lines}}, so you never scroll sideways.</li></ul>
<div data-p="pc"><h2>Change a shortcut</h2><ol class="steps"><li>Go to {{Keyboard shortcuts}} and search for the command.</li><li>Press its current shortcut, then the keys you want.</li><li>Press {{Reset}} to go back.</li></ol></div>` } },

{ id: "update", g: "help", mood: "open",
th: { t: "อัปเดตแอพ", s: "แอพบอกเองเมื่อมีรุ่นใหม่", b: `
<h2>อัปเดตในแอพ</h2><p>แอพตรวจหารุ่นใหม่ตอนเปิด ถ้ามี <span data-p="pc">จะเห็นปุ่มที่แถบล่าง</span><span data-p="android">ให้ดูที่หัวข้อ {{เกี่ยวกับและอัปเดต}} ในตั้งค่า</span> จะตรวจเองก็ได้ที่ {{ตั้งค่า}} หัวข้อ {{เกี่ยวกับและอัปเดต}} แล้วกด {{ตรวจหาอัปเดต}}</p>
<ol class="steps"><li>อ่านว่ามีอะไรเปลี่ยน แล้วกด {{ดาวน์โหลดและอัปเดต}}</li><li data-p="windows linux">เมื่อโหลดเสร็จ กด {{เปิดใหม่และอัปเดต}} งานที่ยังไม่บันทึกจะยังอยู่</li><li data-p="mac">เมื่อโหลดเสร็จ หน้าต่างจะเปิดขึ้น ดับเบิลคลิกไอคอนแอพ แล้วกด {{อัปเดต}}</li><li data-p="android">เมื่อโหลดเสร็จ ยืนยันการติดตั้งในหน้าต่างของ Android</li></ol>
<div class="warn" data-p="android"><b>ใช้รุ่น 1.0.1 หรือ 1.1.0 อยู่</b>ปุ่มอัปเดตในสองรุ่นนี้ใช้ไม่ได้ ให้โหลดไฟล์ APK จาก<a href="/#download">หน้าดาวน์โหลด</a>แล้วติดตั้งทับหนึ่งครั้ง ไฟล์งานและการตั้งค่ายังอยู่ครบ ถ้า Android ถามว่าจะเปิดด้วยแอพไหน เลือก {{ตัวติดตั้งแพ็กเกจ}}</div>
<p data-p="linux">ถ้าใช้รุ่น .tar.gz แอพจะพาไปหน้าดาวน์โหลดแทน</p>
<h2>ไม่อยากให้ตรวจเอง</h2><p>ปิด {{ตรวจหาอัปเดตเมื่อเปิดแอพ}} ในหัวข้อเดียวกัน</p>` },
en: { t: "Update the app", s: "The app tells you about new versions", b: `
<h2>Update inside the app</h2><p>The app looks for a new version when it starts. If there is one, <span data-p="pc">a button appears in the bar at the bottom.</span><span data-p="android">you will find it under {{About and updates}} in the settings.</span> To look yourself, open {{Settings}}, go to {{About and updates}} and press {{Check for updates}}.</p>
<ol class="steps"><li>Read what changed and press {{Download and update}}.</li><li data-p="windows linux">When it has downloaded, press {{Restart and update}}. Unsaved work is kept.</li><li data-p="mac">When it has downloaded, a window opens. Double-click the app icon and press {{Update}}.</li><li data-p="android">When it has downloaded, confirm the installation in the Android window.</li></ol>
<div class="warn" data-p="android"><b>If you have version 1.0.1 or 1.1.0</b>The update button does not work in these two. Get the APK file from the <a href="/#download">download page</a> and install it over the old app once. Your files and settings stay. If Android asks which app should open it, choose {{Package installer}}.</div>
<p data-p="linux">If you use the .tar.gz version, the app takes you to the download page instead.</p>
<h2>Stop it checking by itself</h2><p>Turn off {{Check for updates at start}} in the same place.</p>` } },

{ id: "keys", g: "help", mood: "wink",
th: { t: "คีย์ลัด", s: "จำแค่สามปุ่มที่ใช้บ่อยก่อนก็พอ", b: `
<div data-p="pc"><div data-demo="quiz"></div><h2>คีย์ลัดทั้งหมดที่ควรรู้</h2><p>ใช้ได้แม้แป้นพิมพ์อยู่ในภาษาไทย ถ้ามีสองชุดติดกัน ให้กดชุดแรก ปล่อย แล้วกดชุดที่สอง</p><div data-keys></div></div>
<div class="tip" data-p="android"><b>บทนี้สำหรับคอมพิวเตอร์</b>บนมือถือ แตะจุดสามจุดมุมขวาบนเพื่อดูคำสั่ง หรือเลือกอุปกรณ์อื่นด้านบนเพื่อดูคีย์ลัด</div>` },
en: { t: "Shortcuts", s: "Three that you use often are enough to begin with", b: `
<div data-p="pc"><div data-demo="quiz"></div><h2>The ones worth knowing</h2><p>They work even while the keyboard is set to Thai. Where two sets follow each other, press the first, let go, then press the second.</p><div data-keys></div></div>
<div class="tip" data-p="android"><b>This page is for computers</b>On a phone, tap the three dots at the top right for commands, or choose another device above to see the shortcuts.</div>` } },

{ id: "faq", g: "help", mood: "look",
th: { t: "ติดปัญหาตรงไหน", s: "คำตอบสั้นๆ ของเรื่องที่เจอบ่อย", b: `
<details><summary>เปิดไฟล์แล้วเป็นตัวแปลกๆ</summary><div><p>ไฟล์น่าจะใช้รหัสอักขระรุ่นเก่า ดูวิธีแก้ในบท<a href="#thai">ไฟล์ไทยที่อ่านไม่ออก</a></p></div></details>
<details data-p="pc"><summary>กด F5 แล้วขึ้นว่าไม่พบคำสั่ง</summary><div><p>เครื่องยังไม่มีตัวรันของภาษานั้น เช่น Python หรือ Node.js ติดตั้งแล้วเปิดแอพใหม่</p></div></details>
<details data-p="pc"><summary>ไม่มีรายการเติมคำขึ้นมา</summary><div><p>เปิด {{ตั้งค่า}} หัวข้อ {{ตัวช่วยเขียนโค้ดรายภาษา}} ดูว่าเปิดสวิตช์อยู่ และภาษาที่ใช้ขึ้นว่า {{พร้อมใช้}} หรือ {{กำลังทำงาน}}</p></div></details>
<details><summary>Claude บอกว่าคีย์ใช้ไม่ได้</summary><div><p>ตรวจว่าคัดลอกคีย์มาครบ ถ้ายังไม่ได้ ให้สร้างคีย์ใหม่ใน Claude Console</p></div></details>
<details><summary>Claude บอกว่าเครดิตหมด</summary><div><p>เติมเครดิตใน Claude Console แพ็กเกจของ claude.ai ไม่รวมเครดิต API</p></div></details>
<details><summary>Claude แก้ไฟล์ให้ไม่ได้</summary><div><p>เปิดโฟลเดอร์ที่มีไฟล์นั้นก่อน และดูว่าไม่ได้เลือกโหมด {{วางแผนอย่างเดียว}} อยู่</p></div></details>
<details><summary>หาปลั๊กอินที่เคยใช้ใน VS Code ไม่เจอ</summary><div><p>แอพใช้ร้าน Open VSX ซึ่งมีปลั๊กอินไม่ครบเท่า VS Code และบางตัวใช้ได้เฉพาะใน VS Code ดูบท<a href="#plugins">ปลั๊กอิน</a></p></div></details>
<details><summary>ปิดแอพโดยไม่ได้บันทึก</summary><div><p>เปิดแอพใหม่ แท็บและงานที่ค้างไว้จะกลับมา</p></div></details>` },
en: { t: "When something goes wrong", s: "Short answers to common questions", b: `
<details><summary>A file opens as odd symbols</summary><div><p>It probably uses an older encoding. See <a href="#thai">Thai files that look garbled</a>.</p></div></details>
<details data-p="pc"><summary>F5 says the command was not found</summary><div><p>Your computer does not have what that language runs on, such as Python or Node.js. Install it, then open the app again.</p></div></details>
<details data-p="pc"><summary>No suggestions appear as I type</summary><div><p>Open {{Settings}} and find {{Language servers}}. Check that the switch is on and your language says {{Ready}} or {{Running}}.</p></div></details>
<details><summary>Claude says the key does not work</summary><div><p>Check that you copied all of it. If it still fails, create a new one in the Claude Console.</p></div></details>
<details><summary>Claude says the credit has run out</summary><div><p>Add credit in the Claude Console. A claude.ai plan does not include API credit.</p></div></details>
<details><summary>Claude cannot change my files</summary><div><p>Open the folder that holds them first, and check that the mode is not {{Plan only}}.</p></div></details>
<details><summary>A plugin I use in VS Code is missing</summary><div><p>The app uses Open VSX, which has fewer plugins than VS Code’s shop, and some work only in VS Code. See <a href="#plugins">Plugins</a>.</p></div></details>
<details><summary>I closed the app without saving</summary><div><p>Open it again. Your tabs and unfinished work come back.</p></div></details>` } }
]
};
}
