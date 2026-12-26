/** Language servers the desktop app can use. Bundled ones ship with the app; the rest are used when
 *  the person has them installed. */
export interface Server { id: string; name: string; command: string; args: string[]; langs: string[]; bundled?: string; init?: unknown; settings?: unknown; install?: string }
export const SERVERS: Server[] = [
  { id: 'typescript', name: 'TypeScript / JavaScript', command: 'typescript-language-server', args: ['--stdio'], bundled: 'typescript-language-server/lib/cli.mjs', langs: ['typescript', 'javascript', 'typescriptreact', 'javascriptreact'] },
  { id: 'html', name: 'HTML', command: 'vscode-html-language-server', args: ['--stdio'], bundled: 'vscode-langservers-extracted/bin/vscode-html-language-server', langs: ['html'], init: { provideFormatter: true, embeddedLanguages: { css: true, javascript: true } } },
  { id: 'css', name: 'CSS / SCSS / Less', command: 'vscode-css-language-server', args: ['--stdio'], bundled: 'vscode-langservers-extracted/bin/vscode-css-language-server', langs: ['css', 'scss', 'less'], init: { provideFormatter: true } },
  { id: 'json', name: 'JSON', command: 'vscode-json-language-server', args: ['--stdio'], bundled: 'vscode-langservers-extracted/bin/vscode-json-language-server', langs: ['json', 'jsonc'], init: { provideFormatter: true } },
  { id: 'python', name: 'Python (Pyright)', command: 'pyright-langserver', args: ['--stdio'], bundled: 'pyright/langserver.index.js', langs: ['python'] },
  { id: 'go', name: 'Go (gopls)', command: 'gopls', args: [], langs: ['go'], install: 'go install golang.org/x/tools/gopls@latest' },
  { id: 'rust', name: 'Rust (rust-analyzer)', command: 'rust-analyzer', args: [], langs: ['rust'], install: 'rustup component add rust-analyzer' },
  { id: 'clangd', name: 'C / C++ (clangd)', command: 'clangd', args: [], langs: ['c', 'cpp', 'objective-c', 'objective-cpp'], install: 'https://clangd.llvm.org/installation' },
  { id: 'java', name: 'Java (jdtls)', command: 'jdtls', args: [], langs: ['java'], install: 'https://github.com/eclipse-jdtls/eclipse.jdt.ls' },
  { id: 'csharp', name: 'C# (csharp-ls)', command: 'csharp-ls', args: [], langs: ['csharp'], install: 'dotnet tool install -g csharp-ls' },
  { id: 'php', name: 'PHP (Intelephense)', command: 'intelephense', args: ['--stdio'], langs: ['php'], install: 'npm install -g intelephense' },
  { id: 'ruby', name: 'Ruby (ruby-lsp)', command: 'ruby-lsp', args: [], langs: ['ruby'], install: 'gem install ruby-lsp' },
  { id: 'kotlin', name: 'Kotlin', command: 'kotlin-language-server', args: [], langs: ['kotlin'], install: 'https://github.com/fwcd/kotlin-language-server' },
  { id: 'dart', name: 'Dart / Flutter', command: 'dart', args: ['language-server', '--protocol=lsp'], langs: ['dart'], install: 'https://dart.dev/get-dart' },
  { id: 'lua', name: 'Lua', command: 'lua-language-server', args: [], langs: ['lua'], install: 'https://luals.github.io' },
  { id: 'swift', name: 'Swift (SourceKit-LSP)', command: 'sourcekit-lsp', args: [], langs: ['swift'], install: 'https://www.swift.org/install' },
  { id: 'bash', name: 'Bash', command: 'bash-language-server', args: ['start'], langs: ['shellscript'], install: 'npm install -g bash-language-server' },
  { id: 'yaml', name: 'YAML', command: 'yaml-language-server', args: ['--stdio'], langs: ['yaml'], install: 'npm install -g yaml-language-server' },
  { id: 'zig', name: 'Zig (zls)', command: 'zls', args: [], langs: ['zig'], install: 'https://github.com/zigtools/zls' },
  { id: 'elixir', name: 'Elixir (elixir-ls)', command: 'elixir-ls', args: [], langs: ['elixir'], install: 'https://github.com/elixir-lsp/elixir-ls' },
  { id: 'terraform', name: 'Terraform', command: 'terraform-ls', args: ['serve'], langs: ['terraform', 'hcl'], install: 'https://github.com/hashicorp/terraform-ls' },
  { id: 'svelte', name: 'Svelte', command: 'svelteserver', args: ['--stdio'], langs: ['svelte'], install: 'npm install -g svelte-language-server' },
]
export const serverFor = (lang: string) => SERVERS.find((s) => s.langs.includes(lang))
