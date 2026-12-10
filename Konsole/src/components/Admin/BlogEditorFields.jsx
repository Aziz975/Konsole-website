import { useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Link2,
  Hash,
  Eye,
  Pencil,
  ChevronDown,
  X,
  FolderPlus,
} from "lucide-react";
import { parseHashtags } from "../../lib/blogArticle";
import { ArticleContent } from "../Blog/ArticleModal";
import { toggleWrap, toggleLines, insertLink } from "../../lib/markdownEdit";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#0b0f10] px-4 py-3.5 text-sm text-[#e8eeee] outline-none transition placeholder:text-[#697476] focus:border-[#ffd21c] focus:ring-4 focus:ring-[#ffd21c]/10";

/* =========================================================
   CONTENT EDITOR (toolbar + textarea)
========================================================= */

function ToolButton({ label, shortcut, onClick, children, active = false, disabled = false }) {
  return (
    <button
      type="button"
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-label={label}
      disabled={disabled}
      // Keep the textarea selection while clicking.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg px-2 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-30 ${
        active
          ? "bg-[#ffd21c]/15 text-[#ffd21c]"
          : "text-[#b8c2c3] hover:bg-white/5 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

export function ContentEditor({ value, onChange, required = false }) {
  const ref = useRef(null);
  const menuRef = useRef(null);
  const [headingMenu, setHeadingMenu] = useState(false);
  // Preview shows the content formatted exactly as on the public blog.
  const [previewing, setPreviewing] = useState(false);

  const showWrite = () => {
    setPreviewing(false);
    requestAnimationFrame(() => ref.current?.focus());
  };

  useEffect(() => {
    if (!headingMenu) return;
    const close = (e) => {
      if (!menuRef.current?.contains(e.target)) setHeadingMenu(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [headingMenu]);

  const apply = (edit) => {
    const el = ref.current;
    if (!el) return;
    const result = edit(value, el.selectionStart, el.selectionEnd);
    if (!result) return;
    onChange(result.text);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(result.start, result.end);
    });
  };

  const bold = () => apply((t, s, e) => toggleWrap(t, s, e, "**", "bold text"));
  const italic = () => apply((t, s, e) => toggleWrap(t, s, e, "*", "italic text"));
  const lines = (kind) => apply((t, s, e) => toggleLines(t, s, e, kind));
  const link = () => apply(insertLink);

  const onKeyDown = (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === "b") { e.preventDefault(); bold(); }
    if (key === "i") { e.preventDefault(); italic(); }
    if (key === "k") { e.preventDefault(); link(); }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0b0f10] transition focus-within:border-[#ffd21c] focus-within:ring-4 focus-within:ring-[#ffd21c]/10">
      <div
        role="toolbar"
        aria-label="Text formatting"
        className="flex flex-wrap items-center gap-1 border-b border-white/10 px-2 py-1.5"
      >
        <ToolButton disabled={previewing} label="Bold" shortcut="Ctrl+B" onClick={bold}>
          <Bold size={16} />
        </ToolButton>
        <ToolButton disabled={previewing} label="Italic" shortcut="Ctrl+I" onClick={italic}>
          <Italic size={16} />
        </ToolButton>

        <span className="mx-1 h-5 w-px bg-white/10" aria-hidden="true" />

        <ToolButton disabled={previewing} label="Heading 2" onClick={() => lines("h2")}>
          <Heading2 size={17} />
        </ToolButton>
        <ToolButton disabled={previewing} label="Heading 3" onClick={() => lines("h3")}>
          <Heading3 size={17} />
        </ToolButton>

        <span className="mx-1 h-5 w-px bg-white/10" aria-hidden="true" />

        <ToolButton disabled={previewing} label="Bullet list" onClick={() => lines("ul")}>
          <List size={17} />
        </ToolButton>
        <ToolButton disabled={previewing} label="Numbered list" onClick={() => lines("ol")}>
          <ListOrdered size={17} />
        </ToolButton>
        <ToolButton disabled={previewing} label="Insert link" shortcut="Ctrl+K" onClick={link}>
          <Link2 size={17} />
        </ToolButton>

        <span className="mx-1 h-5 w-px bg-white/10" aria-hidden="true" />

        {/* "#": all heading / text styles in one menu */}
        <div className="relative" ref={menuRef}>
          <ToolButton disabled={previewing}
            label="Heading styles"
            active={headingMenu}
            onClick={() => setHeadingMenu((open) => !open)}
          >
            <Hash size={16} />
            <ChevronDown size={13} />
          </ToolButton>

          {headingMenu && (
            <div
              role="menu"
              className="absolute left-0 top-full z-20 mt-1 w-48 overflow-hidden rounded-xl border border-white/10 bg-[#12181a] py-1 shadow-2xl shadow-black/40"
            >
              {[
                ["p", "Normal text", "text-sm"],
                ["h2", "Heading 2", "text-lg font-bold"],
                ["h3", "Heading 3", "text-base font-bold"],
                ["h4", "Heading 4", "text-xs font-bold uppercase tracking-wider text-[#ffd21c]"],
              ].map(([kind, label, cls]) => (
                <button
                  key={kind}
                  type="button"
                  role="menuitem"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    lines(kind);
                    setHeadingMenu(false);
                  }}
                  className={`block w-full px-4 py-2 text-left text-[#e8eeee] hover:bg-white/5 ${cls}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Write / Preview switch */}
        <div
          role="tablist"
          aria-label="Content view"
          className="ml-auto flex rounded-lg border border-white/10 p-0.5"
        >
          {[
            [false, "Write", Pencil],
            [true, "Preview", Eye],
          ].map(([isPreview, label, Icon]) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={previewing === isPreview}
              onClick={isPreview ? () => setPreviewing(true) : showWrite}
              className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
                previewing === isPreview
                  ? "bg-[#ffd21c] text-[#111516]"
                  : "text-[#b8c2c3] hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* The textarea stays mounted (keeps size and cursor); hidden while previewing. */}
      <textarea
        ref={ref}
        rows={14}
        required={required && !previewing}
        aria-hidden={previewing}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Start writing your blog... Leave a blank line between paragraphs."
        className={`${previewing ? "hidden" : "block"} w-full resize-y rounded-b-xl bg-transparent px-4 py-3.5 font-mono text-sm leading-7 text-[#e8eeee] outline-none placeholder:font-sans placeholder:text-[#697476]`}
      />

      {previewing && (
        <div
          role="tabpanel"
          aria-label="Content preview"
          onDoubleClick={showWrite}
          title="Double-click to keep writing"
          className="max-h-[640px] min-h-[420px] overflow-y-auto rounded-b-xl bg-[#12181a] px-5 pb-6"
        >
          {value.trim() ? (
            <ArticleContent content={value} />
          ) : (
            <p className="pt-6 text-sm text-[#748184]">
              Nothing to preview yet. Switch to Write and add some content.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   HASHTAGS
========================================================= */

const MAX_TAGS = 30;

export function HashtagInput({ value = [], onChange }) {
  const [draft, setDraft] = useState("");

  const add = (raw) => {
    const next = parseHashtags([...value, ...String(raw).split(/[\s,]+/)]).slice(0, MAX_TAGS);
    onChange(next);
    setDraft("");
  };

  const remove = (tag) => onChange(value.filter((t) => t !== tag));

  const onKeyDown = (e) => {
    if (["Enter", ",", " ", "Tab"].includes(e.key)) {
      if (!draft.trim()) {
        if (e.key === "Enter") e.preventDefault(); // never submit the form from here
        return;
      }
      e.preventDefault();
      add(draft);
    } else if (e.key === "Backspace" && !draft && value.length) {
      remove(value[value.length - 1]);
    }
  };

  return (
    <div>
      <div className="flex min-h-[52px] flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0b0f10] px-3 py-2 transition focus-within:border-[#ffd21c] focus-within:ring-4 focus-within:ring-[#ffd21c]/10">
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-[#ffd21c]/10 py-1 pl-3 pr-1.5 text-xs font-semibold text-[#ffd21c]"
          >
            #{tag}
            <button
              type="button"
              onClick={() => remove(tag)}
              aria-label={`Remove #${tag}`}
              className="rounded-full p-0.5 hover:bg-[#ffd21c]/20"
            >
              <X size={12} />
            </button>
          </span>
        ))}

        <input
          type="text"
          value={draft}
          onChange={(e) => {
            const v = e.target.value;
            // Pasting "a, b c" adds all of them at once.
            if (/[\s,]/.test(v.trim()) || /[,]$/.test(v)) add(v);
            else setDraft(v);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => draft.trim() && add(draft)}
          disabled={value.length >= MAX_TAGS}
          placeholder={value.length ? "Add another…" : "e.g. branding, digitalPR, memeMarketing"}
          className="min-w-[160px] flex-1 bg-transparent py-1.5 text-sm text-[#e8eeee] outline-none placeholder:text-[#697476]"
        />
      </div>
      <p className="mt-1 text-xs text-[#748184]">
        Press Enter, comma or space after each hashtag. Shown below the article. Up to {MAX_TAGS}.
      </p>
    </div>
  );
}

/* =========================================================
   CATEGORY: pick an existing one or create a new one
========================================================= */

const NEW_CATEGORY = "__new__";

export function CategorySelect({ value, onChange, options = [] }) {
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState("");
  const [created, setCreated] = useState([]);
  const [error, setError] = useState("");

  // Existing categories, ones created in this session, and the current value; no duplicates.
  const all = [];
  const seen = new Set();
  for (const name of [...options, ...created, value]) {
    const clean = String(name || "").trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      all.push(clean);
    }
  }
  all.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));

  const save = () => {
    const name = draft.trim().replace(/\s+/g, " ");
    if (!name) return setError("Enter a category name.");
    if (name.length > 100) return setError("Use 100 characters or fewer.");
    const existing = all.find((c) => c.toLowerCase() === name.toLowerCase());
    if (!existing) setCreated((prev) => [...prev, name]);
    onChange(existing || name);
    setDraft("");
    setError("");
    setCreating(false);
  };

  if (creating) {
    return (
      <div>
        <div className="flex gap-2">
          <input
            type="text"
            autoFocus
            value={draft}
            maxLength={100}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                save();
              }
              if (e.key === "Escape") setCreating(false);
            }}
            placeholder="New category name"
            className={fieldClass}
          />
          <button
            type="button"
            onClick={save}
            className="shrink-0 rounded-xl bg-[#ffd21c] px-4 text-sm font-semibold text-[#111516] transition hover:bg-[#ffe066]"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              setCreating(false);
              setError("");
            }}
            aria-label="Cancel new category"
            className="shrink-0 rounded-xl border border-white/10 px-3 text-[#b8c2c3] transition hover:bg-white/5"
          >
            <X size={16} />
          </button>
        </div>
        <p className={`mt-1 text-xs ${error ? "text-red-400" : "text-[#748184]"}`}>
          {error || "It is saved with this blog and then appears in the list."}
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="relative">
        <select
          required
          value={value || ""}
          onChange={(e) => {
            if (e.target.value === NEW_CATEGORY) setCreating(true);
            else onChange(e.target.value);
          }}
          className={`${fieldClass} appearance-none pr-10`}
        >
          <option value="" disabled>
            Select a category
          </option>
          {all.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
          <option value={NEW_CATEGORY}>+ Create new category</option>
        </select>
        <ChevronDown
          size={16}
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#748184]"
        />
      </div>
      <button
        type="button"
        onClick={() => setCreating(true)}
        className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#ffd21c] hover:text-white"
      >
        <FolderPlus size={13} />
        Create new category
      </button>
    </div>
  );
}
