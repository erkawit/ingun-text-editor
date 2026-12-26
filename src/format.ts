import { getIndentUnit, indentUnit } from '@codemirror/language'
import { formatHook } from './files'
import { replaceText, view } from './editor/editor'
import type { Doc } from './editor/doc'
import { pluginFormat } from './ext/client'
import { lspCan, lspCommands } from './lsp'
import { shownDoc } from './editor/editor'

const parsers: Record<string, string> = { javascript: 'babel', javascriptreact: 'babel', typescript: 'typescript', typescriptreact: 'typescript', json: 'json', jsonc: 'jsonc', json5: 'json5', css: 'css', scss: 'scss', less: 'less', html: 'html', vue: 'vue', markdown: 'markdown', mdx: 'mdx', yaml: 'yaml', graphql: 'graphql' }

/** A plugin's formatter first, then the language server, then the bundled Prettier. */
export async function format(d: Doc): Promise<boolean> {
  if (await pluginFormat(d)) return true
  const parser = parsers[d.lang.peek().id]
  if (!parser && view && shownDoc() === d && lspCan('documentFormattingProvider')) { lspCommands.format(view); return true }
  if (!parser) return false
  const [{ format }, ...plugins] = await Promise.all([
    import('prettier/standalone'), import('prettier/plugins/estree'), import('prettier/plugins/babel'), import('prettier/plugins/typescript'), import('prettier/plugins/postcss'), import('prettier/plugins/html'), import('prettier/plugins/markdown'), import('prettier/plugins/yaml'), import('prettier/plugins/graphql'),
  ])
  const version = d.version
  const out = await format(d.state.doc.toString(), { parser, plugins: plugins.map((p: any) => p.default ?? p), tabWidth: getIndentUnit(d.state), useTabs: d.state.facet(indentUnit) === '\t' })
  if (d.version === version) replaceText(d, out)
  return true
}
formatHook.run = format
