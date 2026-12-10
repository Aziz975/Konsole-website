import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, X } from "lucide-react";

/* =========================================================
   ARTICLE TEXT FORMAT
   The editor stores a small, safe subset of Markdown:
     ## Heading 2      ### Heading 3      #### Heading 4
     **bold**  *italic*  [text](/path or https://...)
     - bullet          1. numbered
   Blocks are separated by a blank line.
========================================================= */

// **bold** and *italic*
const renderEmphasis = (text, keyBase) =>
  text
    .split(/(\*\*[^*]+\*\*|\*[^*\s](?:[^*]*[^*\s])?\*)/g)
    .map((part, i) => {
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        return (
          <strong key={`${keyBase}-b${i}`} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (/^\*[^*].*\*$/.test(part) && part.length > 2) {
        return (
          <em key={`${keyBase}-i${i}`} className="italic">
            {part.slice(1, -1)}
          </em>
        );
      }
      return part;
    });

// Inline links: [text](/path) or [text](https://...)
const renderInline = (text) => {
  const parts = [];
  const re = /\[([^\]]+)\]\(((?:\/|https?:\/\/)[^)\s]+)\)/g;
  let last = 0;
  let match;
  while ((match = re.exec(text))) {
    if (match.index > last) parts.push(...renderEmphasis(text.slice(last, match.index), last));
    const [, label, href] = match;
    parts.push(
      href.startsWith("/") ? (
        <Link key={match.index} to={href} className="text-[#ffd21c] underline underline-offset-2 hover:text-white">
          {label}
        </Link>
      ) : (
        <a key={match.index} href={href} target="_blank" rel="noopener noreferrer" className="text-[#ffd21c] underline underline-offset-2 hover:text-white">
          {label}
        </a>
      )
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(...renderEmphasis(text.slice(last), last));
  return parts;
};

const headingClass = {
  2: "mb-4 mt-9 text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-white sm:text-[26px]",
  3: "mb-3 mt-7 text-[19px] font-bold leading-[1.25] text-white sm:text-[21px]",
  4: "mb-3 mt-6 text-[16px] font-bold uppercase tracking-[0.04em] text-[#ffd21c]",
};

// Line by line, so a heading or list works even without a blank line around it.
const renderContent = (text) => {
  const out = [];
  let paragraph = [];
  let list = null; // { type: "ul" | "ol", items: [] }

  const flushParagraph = () => {
    if (!paragraph.length) return;
    out.push(
      <p key={out.length} className="mb-5 whitespace-pre-line last:mb-0">
        {renderInline(paragraph.join("\n"))}
      </p>
    );
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    const Tag = list.type;
    out.push(
      <Tag
        key={out.length}
        className={`mb-5 space-y-2 pl-6 ${list.type === "ul" ? "list-disc" : "list-decimal"}`}
      >
        {list.items.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </Tag>
    );
    list = null;
  };
  const addListItem = (type, item) => {
    flushParagraph();
    if (list && list.type !== type) flushList();
    if (!list) list = { type, items: [] };
    list.items.push(item);
  };

  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) {
      flushParagraph();
      flushList();
    } else if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      flushParagraph();
      flushList();
      // The post title is the page's h1, so "#" headings render as h2.
      const level = Math.max(m[1].length, 2);
      const Tag = `h${level}`;
      out.push(
        <Tag key={out.length} className={headingClass[level]}>
          {renderInline(m[2])}
        </Tag>
      );
    } else if ((m = line.match(/^[-*]\s+(.*)$/))) {
      addListItem("ul", m[1]);
    } else if ((m = line.match(/^\d+[.)]\s+(.*)$/))) {
      addListItem("ol", m[1]);
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return out;
};

export function ArticleContent({ content }) {
  const text = String(content || "").replace(/\r\n/g, "\n").trim();
  if (!text) return null;
  return (
    <div className="article-full-content mt-6 break-words text-[15px] leading-[1.9] text-[#b8babb] [overflow-wrap:anywhere] sm:text-[16px]">
      {renderContent(text)}
    </div>
  );
}

/* =========================================================
   ARTICLE DETAIL MODAL
========================================================= */

export default function ArticleModal({
  article,
  onClose,
  loading = false,
  error = "",
  previewNote = "",
}) {
  useEffect(() => {
    if (!article) return;

    const previousOverflow = document.body.style.overflow;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [article, onClose]);

  if (!article) return null;

  const fullContent = String(article.content || "").trim();
  const description = String(article.description || "").trim();
  const hashtags = Array.isArray(article.hashtags) ? article.hashtags : [];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="article-modal-title"
        className="relative my-2 flex max-h-[calc(100dvh-16px)] w-full max-w-[950px] flex-col overflow-hidden rounded-[16px] border border-white/10 bg-[#12181a] text-white shadow-[0_30px_100px_rgba(0,0,0,0.6)] sm:my-4 sm:max-h-[calc(100dvh-32px)]"
      >
        <div className="relative shrink-0 border-b border-white/10 bg-[#12181a] px-4 py-3 pr-16 sm:px-7">
          <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#ffd21c]">
            Konsole Journal
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close article"
            className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-[#12181a] text-white transition-all hover:border-white/40 hover:bg-[#1a1f20] sm:right-5"
          >
            <X size={20} />
          </button>
        </div>

        {previewNote && (
          <div className="shrink-0 border-b border-[#ffd21c]/20 bg-[#ffd21c]/10 px-4 py-2.5 text-center text-xs font-semibold text-[#ffd21c] sm:px-7">
            {previewNote}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="p-4 sm:p-7">
            {article.image && (
              <div className="overflow-hidden rounded-[10px] border border-white/10 bg-[#1a1f20]">
                <img
                  src={article.image}
                  alt={article.title}
                  className="max-h-[420px] min-h-[150px] w-full object-contain sm:object-cover"
                />
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {article.category && (
                <span className="rounded-full bg-[#ff6969]/15 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.04em] text-[#ff6969]">
                  {article.category}
                </span>
              )}

              {article.author && (
                <span className="text-[11px] font-semibold uppercase text-[#b8babb]">
                  By {article.author}
                </span>
              )}

              {article.date && (
                <span className="text-[11px] font-semibold uppercase text-[#b8babb]">
                  <time>{article.date}</time>
                </span>
              )}
            </div>

            <h1
              id="article-modal-title"
              className="mt-5 break-words text-[32px] font-bold leading-[1.05] tracking-[-0.05em] text-white sm:text-[44px]"
            >
              {article.title}
            </h1>

            {description && (
              <p className="mt-5 whitespace-pre-line break-words text-[16px] font-semibold leading-[1.8] text-[#f1f3f3] sm:text-[17px]">
                {description}
              </p>
            )}

            {loading && (
              <div className="mt-6 flex items-center gap-3 rounded-xl bg-[#1a1f20] p-4 text-[#ffd21c]">
                <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-white/20 border-t-[#ffd21c]" />
                <p className="text-sm font-semibold">Loading full article...</p>
              </div>
            )}

            {!loading && error && (
              <div className="mt-5 rounded-xl border border-[#ff6969]/30 bg-[#ff6969]/10 p-4 text-sm leading-6 text-[#ffb4b4]">
                {error}
              </div>
            )}

            {!loading && fullContent ? (
              <ArticleContent content={fullContent} />
            ) : (
              !loading &&
              !error && (
                <div className="mt-6 rounded-xl border border-dashed border-white/15 bg-[#1a1f20] p-5">
                  <h3 className="text-base font-bold text-white">
                    Full article content is not available
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[#b8babb]">
                    The description above may only be a summary.
                  </p>
                </div>
              )
            )}

            {hashtags.length > 0 && (
              <div className="mt-7 flex flex-wrap gap-2">
                {hashtags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-[#ffd21c]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-8 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[14px] font-semibold text-[#111516] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#f5f5f5] hover:shadow-[0_8px_24px_rgba(255,255,255,0.12)]"
              >
                {previewNote ? "Close preview" : "Back to journal"}
                <ArrowUpRight size={17} />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
