'use client';

import '@mdxeditor/editor/style.css';
import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  CreateLink,
  InsertTable,
  ListsToggle,
  MDXEditor,
  Separator,
  UndoRedo,
  codeBlockPlugin,
  headingsPlugin,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  markdownShortcutPlugin,
  quotePlugin,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
  useCodeBlockEditorContext,
  type CodeBlockEditorProps,
} from '@mdxeditor/editor';

/**
 * Fixed layouts inside the instructions (for example the draft layout the writer must return) are code
 * blocks. They are shown as a plain box, so their exact characters are kept.
 */
function PlainBlock({ code }: CodeBlockEditorProps) {
  const ctx = useCodeBlockEditorContext();
  return (
    <div className="rules-editor-code" onKeyDown={(e) => e.nativeEvent.stopImmediatePropagation()}>
      <p className="rules-editor-code-label">Exact layout: the AI copies this as written</p>
      <textarea
        aria-label="Exact layout"
        defaultValue={code}
        rows={Math.min(30, code.split('\n').length + 1)}
        spellCheck={false}
        onChange={(e) => ctx.setCode(e.target.value)}
      />
    </div>
  );
}

/**
 * A word-processor view of a writing rules document. It reads and writes Markdown (what the AI is given),
 * so the team sees headings, bold, bullets and tables instead of # and ** symbols.
 */
export default function RulesEditor({
  markdown,
  onChange,
  onError,
}: {
  markdown: string;
  /** `initial` is true for the editor's own tidy-up when it opens, which is not a change by the user. */
  onChange: (markdown: string, initial: boolean) => void;
  onError: (message: string) => void;
}) {
  return (
    <MDXEditor
      markdown={markdown}
      onChange={onChange}
      onError={({ error }) => onError(error)}
      className="rules-editor"
      contentEditableClassName="rules-editor-content"
      spellCheck
      // Write the text out the way the originals are written ("-" bullets, no column padding in tables), so a
      // small edit doesn't reformat the whole document or make it longer for the AI.
      toMarkdownOptions={{ bullet: '-' }}
      plugins={[
        headingsPlugin(),
        listsPlugin(),
        quotePlugin(),
        thematicBreakPlugin(),
        linkPlugin(),
        linkDialogPlugin(),
        tablePlugin({ tablePipeAlign: false }),
        codeBlockPlugin({ codeBlockEditorDescriptors: [{ priority: 100, match: () => true, Editor: PlainBlock }] }),
        markdownShortcutPlugin(),
        toolbarPlugin({
          toolbarContents: () => (
            <>
              <UndoRedo />
              <Separator />
              <BlockTypeSelect />
              <BoldItalicUnderlineToggles options={['Bold', 'Italic']} />
              <Separator />
              <ListsToggle options={['bullet', 'number']} />
              <CreateLink />
              <InsertTable />
            </>
          ),
        }),
      ]}
    />
  );
}
