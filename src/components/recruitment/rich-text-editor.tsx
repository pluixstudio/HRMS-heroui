"use client";

import * as React from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
} from "lucide-react";
import { cn } from "@/lib/utils";

function MenuBar({
  editor,
  toolbar,
}: {
  editor: Editor | null;
  toolbar: "full" | "basic";
}) {
  if (!editor) return null;
  const btn = (active: boolean) =>
    cn(
      "rounded p-1.5 text-sm font-medium text-gray-600 hover:bg-gray-200",
      active && "bg-gray-200"
    );
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 bg-gray-50 p-2">
      <button
        type="button"
        className={btn(editor.isActive("bold"))}
        onClick={() => editor.chain().focus().toggleBold().run()}
        aria-label="Bold"
      >
        <Bold className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        className={btn(editor.isActive("italic"))}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        aria-label="Italic"
      >
        <Italic className="size-4" aria-hidden />
      </button>
      {toolbar === "full" ? (
        <>
          <button
            type="button"
            className={btn(editor.isActive("heading", { level: 2 }))}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
            aria-label="Heading 2"
          >
            <Heading2 className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            className={btn(editor.isActive("heading", { level: 3 }))}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 3 }).run()
            }
            aria-label="Heading 3"
          >
            <Heading3 className="size-4" aria-hidden />
          </button>
        </>
      ) : null}
      <button
        type="button"
        className={btn(editor.isActive("bulletList"))}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        aria-label="Bullet list"
      >
        <List className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        className={btn(editor.isActive("orderedList"))}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        aria-label="Ordered list"
      >
        <ListOrdered className="size-4" aria-hidden />
      </button>
    </div>
  );
}

export type RichTextEditorProps = {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  /** `basic` = Bold, Italic, bullet & ordered lists only (recruitment job form). */
  toolbar?: "full" | "basic";
};

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder,
  className,
  disabled,
  toolbar = "full",
}: RichTextEditorProps) {
  const lastEmitted = React.useRef(value);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Placeholder.configure({
        placeholder: placeholder ?? "",
      }),
    ],
    content: value || "<p></p>",
    editable: !disabled,
    editorProps: {
      attributes: {
        id: id ?? "",
        class:
          "min-h-[120px] px-3 py-2 text-sm leading-relaxed text-[#111827] focus:outline-none [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:text-base [&_h3]:font-medium [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1 [&_ul]:list-disc [&_ul]:pl-5",
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      lastEmitted.current = html;
      onChange(html);
    },
  });

  React.useEffect(() => {
    if (!editor || disabled === undefined) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  React.useEffect(() => {
    if (!editor) return;
    if (value === lastEmitted.current) return;
    if (value === editor.getHTML()) return;
    editor.commands.setContent(value || "<p></p>", { emitUpdate: false });
    lastEmitted.current = value;
  }, [editor, value]);

  return (
    <div
      className={cn(
        "min-h-[160px] overflow-hidden rounded-lg border border-gray-200 bg-background",
        className
      )}
    >
      {disabled ? null : <MenuBar editor={editor} toolbar={toolbar} />}
      <EditorContent editor={editor} />
    </div>
  );
}
