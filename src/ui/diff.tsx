import { useEffect, useRef } from 'preact/hooks'
import { EditorView, lineNumbers } from '@codemirror/view'
import { EditorState, Text } from '@codemirror/state'
import { unifiedMergeView } from '@codemirror/merge'
import { detectLanguage } from '../editor/languages'
import { highlighter, loadGrammar, Tokenizer } from '../editor/textmate'
import { tr } from '../state'

/** Before and after in one column. Used for Claude's edits and for comparing with the saved file. */
export function Diff({ before, after, name, compact = false }: { before: string; after: string; name: string; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let v: EditorView | null = null, on = true
    void loadGrammar(detectLanguage(name, after.slice(0, 200))).catch(() => null).then((g) => {
      if (!on || !ref.current) return
      v = new EditorView({
        parent: ref.current,
        state: EditorState.create({
          doc: after,
          extensions: [
            EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.lineWrapping, compact ? [] : lineNumbers(),
            EditorState.phrases.of({ '$ unchanged lines': tr('$ บรรทัดไม่เปลี่ยน', '$ unchanged lines') }),
            g ? highlighter(new Tokenizer(g, Text.of(after.split('\n')))) : [],
            unifiedMergeView({ original: before, mergeControls: false, gutter: !compact, collapseUnchanged: { margin: compact ? 2 : 4, minSize: 5 }, highlightChanges: true, syntaxHighlightDeletions: false }),
          ],
        }),
      })
    })
    return () => { on = false; v?.destroy() }
  }, [before, after, name])
  return <div class={`diff${compact ? ' compact' : ''}`} ref={ref} />
}
