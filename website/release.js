// Single place for release facts. While `published` is false the site shows the files but no links.
// `soon: true` does the same for one platform.
// The file names stay the same in every version, so the links always give the newest release.
window.RELEASE = {
  published: true,
  version: "1.0.0",
  repo: "https://github.com/erkawit/ingun-text-editor",
  base: "https://github.com/erkawit/ingun-text-editor/releases/latest/download/IngUn-Text-Editor-",
  // [label in Thai, label in English, end of the file name]. The first file is the main button.
  platforms: [
    { id: "windows", name: "Windows", requires: "Windows 10, 11", files: [["เครื่องทั่วไป (x64)", "Most PCs (x64)", "windows-x64.exe"], ["ชิป ARM", "ARM chips", "windows-arm64.exe"]] },
    { id: "mac", name: "Mac", requires: "Apple silicon, Intel", files: [["Apple silicon (M1 ขึ้นไป)", "Apple silicon (M1 or newer)", "mac-arm64.dmg"], ["Intel", "Intel", "mac-x64.dmg"]] },
    { id: "linux", name: "Linux", requires: "x64, ARM64", files: [["AppImage ใช้ได้ทุกค่าย", "AppImage, any distribution", "linux-x64.AppImage"], ["AppImage สำหรับ ARM", "AppImage for ARM", "linux-arm64.AppImage"], ["Debian, Ubuntu, Mint", "Debian, Ubuntu, Mint", "linux-x64.deb"], ["Debian, Ubuntu บน ARM", "Debian, Ubuntu on ARM", "linux-arm64.deb"], ["Fedora, RHEL, openSUSE", "Fedora, RHEL, openSUSE", "linux-x64.rpm"], ["Fedora, RHEL บน ARM", "Fedora, RHEL on ARM", "linux-arm64.rpm"], ["Arch, Manjaro", "Arch, Manjaro", "linux-x64.pacman"], ["ไฟล์ .tar.gz (x64)", ".tar.gz (x64)", "linux-x64.tar.gz"], ["ไฟล์ .tar.gz (ARM)", ".tar.gz (ARM)", "linux-arm64.tar.gz"]] },
    { id: "android", name: "Android", requires: "Android 8+", soon: true, files: [["ไฟล์ APK", "APK file", "android.apk"]] }
  ],
  // [Thai, English, Windows, Mac, Linux, Android]: true, false or "part". Source: docs/FEATURES.md.
  features: [
    ["แก้ไขไฟล์ข้อความทุกนามสกุล", "Edit text files of any type", true, true, true, true],
    ["แก้ไฟล์ไบนารีเป็นเลขฐานสิบหก และดูรูปภาพ", "Edit binary files as hex, view images", true, true, true, true],
    ["สีโค้ด พับโค้ด และธีมสี", "Code colours, folding and themes", true, true, true, true],
    ["ค้นหาและแทนที่ทั้งโฟลเดอร์", "Search and replace in a whole folder", true, true, true, true],
    ["จัดรูปแบบโค้ด", "Format code", true, true, true, true],
    ["Claude อ่าน สร้าง และแก้ไฟล์", "Claude reads, creates and edits files", true, true, true, true],
    ["Claude รันคำสั่ง", "Claude runs commands", true, true, true, false],
    ["เทอร์มินัลและปุ่มรันไฟล์", "Terminal and a run button", true, true, true, false],
    ["ตัวช่วยเขียนโค้ด: เติมคำ แจ้งจุดผิด ไปที่ประกาศ", "Code help: completion, errors, go to definition", true, true, true, false],
    ["ปลั๊กอินธีม ไอคอน ภาษา และ snippet", "Plugins for themes, icons, languages and snippets", true, true, true, true],
    ["ปลั๊กอินที่มีโค้ด", "Plugins that contain code", "part", "part", "part", "part"],
    ["แถบสัญลักษณ์เหนือแป้นพิมพ์", "Symbol bar above the keyboard", false, false, false, true]
  ]
};
