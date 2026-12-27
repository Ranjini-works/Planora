"use client";

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bold, Heading2, Italic, Link2, List, ListChecks, Quote } from "lucide-react";
import { cn } from "@/lib/utils";

/** Renders Markdown safely: raw HTML is not allowed, links open in a new tab without referrer. */
export function MarkdownView({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn("prose-bloom", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ href, children }) => {
            const safe = href && /^(https?:|mailto:|\/)/.test(href) ? href : undefined;
            return (
              <a href={safe} target="_blank" rel="noopener noreferrer nofollow">
                {children}
              </a>
            );
          },
          img: () => null,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export interface MarkdownEditorHandle {
  focus: () => void;
}

export const MarkdownEditor = forwardRef<
  MarkdownEditorHandle,
  { value: string; onChange: (v: string) => void; placeholder?: string; minRows?: number; className?: string; label: string; maxLength?: number }
>(function MarkdownEditor({ value, onChange, placeholder, minRows = 10, className, label, maxLength = 200000 }, ref) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<"write" | "preview">("write");
  useImperativeHandle(ref, () => ({ focus: () => area.current?.focus() }));

  function wrap(before: string, after = before, placeholderText = "text") {
    const el = area.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = value.slice(s, e) || placeholderText;
    const next = value.slice(0, s) + before + selected + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + selected.length);
    });
  }

  function prefixLines(prefix: string) {
    const el = area.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    const block = value.slice(lineStart, e);
    const replaced = block
      .split("\n")
      .map((l) => (l.startsWith(prefix) ? l : prefix + l))
      .join("\n");
    onChange(value.slice(0, lineStart) + replaced + value.slice(e));
    requestAnimationFrame(() => el.focus());
  }

  const tools = [
    { icon: Heading2, label: "Heading", run: () => prefixLines("## ") },
    { icon: Bold, label: "Bold", run: () => wrap("**") },
    { icon: Italic, label: "Italic", run: () => wrap("_") },
    { icon: List, label: "Bulleted list", run: () => prefixLines("- ") },
    { icon: ListChecks, label: "Checklist", run: () => prefixLines("- [ ] ") },
    { icon: Quote, label: "Quote", run: () => prefixLines("> ") },
    { icon: Link2, label: "Link", run: () => wrap("[", "](https://)", "link text") },
  ];

  return (
    <div className={cn("overflow-hidden rounded-[16px] border border-line-strong bg-white", className)}>
      <div className="flex items-center gap-0.5 border-b border-line px-2 py-1.5">
        {mode === "write"
          ? tools.map((t) => (
              <button key={t.label} type="button" onClick={t.run} aria-label={t.label} title={t.label} className="rounded-lg p-1.5 text-muted hover:bg-black/5 hover:text-ink">
                <t.icon className="h-4 w-4" />
              </button>
            ))
          : <span className="px-2 text-[12.5px] text-muted">Preview</span>}
        <div className="ml-auto flex rounded-lg bg-surface-soft p-0.5 text-[12.5px] font-semibold">
          {(["write", "preview"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={cn("rounded-md px-2.5 py-1 capitalize", mode === m ? "bg-white shadow-sm" : "text-muted")}>
              {m}
            </button>
          ))}
        </div>
      </div>
      {mode === "write" ? (
        <textarea
          ref={area}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          placeholder={placeholder}
          rows={minRows}
          maxLength={maxLength}
          className="block w-full resize-y px-4 py-3 text-[16px] leading-[1.7] outline-none placeholder:text-subtle"
        />
      ) : (
        <div className="min-h-[200px] px-4 py-3">{value.trim() ? <MarkdownView content={value} /> : <p className="text-sm text-muted">Nothing to preview yet.</p>}</div>
      )}
    </div>
  );
});
