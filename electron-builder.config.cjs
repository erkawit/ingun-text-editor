/** Installers. File names carry no version, so releases/latest/download/<name> always works. */
const name = (os, ext = '${ext}') => `IngUn-Text-Editor-${os}.${ext}`
// Linux tools each spell the architecture their own way (amd64, x86_64), so name it here.
const linuxArch = process.arch
const fs = require('node:fs')
const path = require('node:path')
const asar = require('@electron/asar')
let serversFile
// TypeScript finds its own library files only as real files.
const loose = ['typescript', 'typescript-language-server']
const serverFiles = () => {
  fs.mkdirSync('release', { recursive: true })
  const files = ['servers/node_modules'], types = {}
  for (const f of fs.readdirSync('servers/node_modules', { recursive: true }).sort()) if (!loose.includes(f.split(path.sep)[0]) && !f.split(path.sep).includes('.bin') && !f.endsWith('.map')) files.push(path.join('servers/node_modules', f))
  for (const f of files) types[f] = { type: fs.statSync(f).isDirectory() ? 'directory' : 'file', stat: fs.statSync(f) }
  return [files, types]
}
module.exports = {
  appId: 'com.ingunsofttech.texteditor',
  productName: 'IngUn Text Editor',
  copyright: 'Copyright © IngUn Soft Tech',
  directories: { output: 'release', buildResources: 'build' },
  files: ['dist/electron/**', 'dist/web/**', 'package.json', '!**/node-pty/{deps,src,scripts,third_party,typings}/**', '!**/node-pty/build/!(Release)/**', '!**/node-pty/build/Release/{obj.target,.deps}/**', '!**/*.{pdb,map}'],
  asarUnpack: ['**/node-pty/**'],
  // One file and not ten thousand small ones, which Windows takes minutes to install.
  beforePack: () => serversFile ??= asar.createPackageFromFiles('servers', 'release/servers.asar', ...serverFiles()),
  extraResources: [{ from: 'release/servers.asar', to: 'servers.asar' }, ...loose.map((d) => ({ from: `servers/node_modules/${d}`, to: `servers/node_modules/${d}`, filter: ['**/*', '!**/*.map'] })), { from: 'THIRD-PARTY-NOTICES.txt', to: 'THIRD-PARTY-NOTICES.txt' }],
  electronLanguages: ['en-US', 'en', 'th'],
  // node-pty uses the stable Node ABI: its own prebuilt or npm-built files work as they are.
  npmRebuild: false,
  // The npm package ships this Mac helper without its execute permission, and no terminal opens without it.
  afterPack: ({ appOutDir }) => { for (const f of fs.readdirSync(appOutDir, { recursive: true })) if (path.basename(f) === 'spawn-helper') fs.chmodSync(path.join(appOutDir, f), 0o755) },
  publish: { provider: 'github', owner: 'erkawit', repo: 'ingun-text-editor' },
  win: { target: [{ target: 'nsis', arch: ['x64', 'arm64'] }], icon: 'build/icon.ico', artifactName: name('windows-${arch}') },
  nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, buildUniversalInstaller: false, include: 'build/installer.nsh', deleteAppDataOnUninstall: false },
  mac: {
    target: [{ target: 'dmg', arch: ['arm64', 'x64'] }], icon: 'build/icon-mac.png', artifactName: name('mac-${arch}'), category: 'public.app-category.developer-tools',
    // Ad-hoc: Apple Silicon refuses to start an app with no signature at all.
    identity: '-', hardenedRuntime: false, gatekeeperAssess: false,
    extendInfo: { CFBundleDocumentTypes: [{ CFBundleTypeName: 'File', CFBundleTypeRole: 'Editor', LSHandlerRank: 'Alternate', LSItemContentTypes: ['public.data', 'public.text', 'public.source-code'] }, { CFBundleTypeName: 'Folder', CFBundleTypeRole: 'Editor', LSHandlerRank: 'Alternate', LSItemContentTypes: ['public.folder'] }] },
  },
  dmg: { title: 'IngUn Text Editor', background: 'build/dmg/background.png', iconSize: 128, iconTextSize: 13, window: { width: 600, height: 480 }, contents: [{ x: 300, y: 160, type: 'file' }] },
  pacman: { compression: 'zstd' }, // Arch's own format, and minutes faster to make than the default.
  linux: {
    extraResources: [{ from: 'build/icons/256x256.png', to: 'icon.png' }],
    target: ['AppImage', 'deb', 'rpm', 'tar.gz', ...(linuxArch === 'x64' ? ['pacman'] : [])], executableName: 'ingun-text-editor', syncDesktopName: true, icon: 'build/icons', artifactName: name(`linux-${linuxArch}`),
    category: 'Development', synopsis: 'Text and code editor with plugins and Claude', maintainer: 'IngUn Soft Tech <noreply@users.noreply.github.com>',
    desktop: { entry: { 'Name[th]': 'IngUn Text Editor', GenericName: 'Text Editor', 'GenericName[th]': 'โปรแกรมแก้ไขข้อความ', Categories: 'Development;Utility;TextEditor;', Keywords: 'text;editor;code;claude;' } },
    mimeTypes: ['text/plain', 'text/markdown', 'text/html', 'text/css', 'text/csv', 'text/xml', 'text/x-python', 'text/x-csrc', 'text/x-c++src', 'text/x-java', 'application/json', 'application/javascript', 'application/xml', 'application/x-yaml', 'application/x-shellscript', 'inode/directory'],
  },
}
