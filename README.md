<img src="assets/logo.png" alt="" width="140">

# IngUn Text Editor

โปรแกรมแก้ไขข้อความและโค้ดภาษาไทย เปิดไฟล์ได้ทุกนามสกุล ใช้ปลั๊กอินแบบ VS Code และสั่งงาน Claude ได้ในตัว
ใช้ได้บน Windows, Mac, Linux และ Android

![หน้าจอแก้ไขโค้ด](docs/screenshots/editor.png)

ความสามารถทั้งหมดและสิ่งที่แต่ละระบบใช้ได้: [docs/FEATURES.md](docs/FEATURES.md)

## Development

Needs Node.js 22 or newer (24 for the Android tools).

```sh
npm ci
npm ci --prefix servers      # bundled language servers
npm start                    # builds and opens the desktop app
npm run dev                  # interface only, in a browser, with files in memory
npm run typecheck
npm run e2e                  # drives the built app; needs Playwright on the machine
```

| Folder | What it holds |
| --- | --- |
| `src/` | The interface, shared by every platform (TypeScript, Preact, CodeMirror 6) |
| `src/platform/` | What differs between desktop, Android and the browser preview |
| `src/ext/` | VS Code plugin support: installing, the `vscode` API and its host |
| `src/claude/` | The Claude chat and the tools it may use |
| `electron/` | The desktop shell |
| `android/` | The Android shell and its native plugin |
| `servers/` | Language servers that ship with the desktop app |
| `website/` | The product site |

Languages, grammars and themes in `src/generated` and `public/` are made by `npm run assets`, which `npm run build` runs first.
