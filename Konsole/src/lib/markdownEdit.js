// Toolbar actions for the blog content editor (plain text in, plain text out).

/* =========================================================
   TEXT EDITING HELPERS
   Content is stored as simple Markdown, which the public
   blog page renders (see components/Blog/ArticleModal.jsx).
   Each helper returns { text, start, end } for the new selection.
========================================================= */

// **bold** / *italic*: wraps the selection, or unwraps it when already wrapped.
export const toggleWrap = (text, s, e, marker, placeholder) => {
  const before = text.slice(0, s);
  const selected = text.slice(s, e);
  const after = text.slice(e);
  const m = marker.length;

  if (selected.length >= m * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
    const inner = selected.slice(m, -m);
    return { text: before + inner + after, start: s, end: s + inner.length };
  }

  // Markers right outside the selection (for "*", not the edge of a "**bold**").
  const outside =
    before.endsWith(marker) &&
    after.startsWith(marker) &&
    (marker !== "*" || !before.endsWith("**") || before.endsWith("***"));
  if (outside && selected) {
    return {
      text: before.slice(0, -m) + selected + after.slice(m),
      start: s - m,
      end: e - m,
    };
  }

  const inner = selected || placeholder;
  const lead = inner.match(/^\s*/)[0];
  const trail = inner.match(/\s*$/)[0];
  const core = inner.trim() || placeholder;
  const start = s + lead.length + m;
  return {
    text: before + lead + marker + core + marker + trail + after,
    start,
    end: start + core.length,
  };
};

const LINE_PREFIX = {
  ul: { test: /^[-*]\s+/, make: () => "- " },
  ol: { test: /^\d+[.)]\s+/, make: (i) => `${i + 1}. ` },
  h2: { test: /^##\s+/, make: () => "## " },
  h3: { test: /^###\s+/, make: () => "### " },
  h4: { test: /^####\s+/, make: () => "#### " },
};
const ANY_PREFIX = /^(#{1,4}\s+|[-*]\s+|\d+[.)]\s+)/;

// Headings and lists apply to whole lines; applying the same one again removes it.
export const toggleLines = (text, s, e, kind) => {
  const lineStart = text.lastIndexOf("\n", s - 1) + 1;
  const endFrom = e > s && text[e - 1] === "\n" ? e - 1 : e;
  let lineEnd = text.indexOf("\n", endFrom);
  if (lineEnd === -1) lineEnd = text.length;

  const lines = text.slice(lineStart, lineEnd).split("\n");
  const rule = LINE_PREFIX[kind];
  const filled = lines.filter((l) => l.trim());
  const alreadyApplied = rule && filled.length > 0 && filled.every((l) => rule.test.test(l));

  let n = 0;
  const changed = lines
    .map((line) => {
      if (!line.trim() && lines.length > 1) return line;
      const bare = line.replace(ANY_PREFIX, "");
      if (!rule || alreadyApplied) return bare; // "p" (normal text) or toggle off
      return rule.make(n++) + bare;
    })
    .join("\n");

  const newText = text.slice(0, lineStart) + changed + text.slice(lineEnd);
  const end = lineStart + changed.length;
  return { text: newText, start: s === e ? end : lineStart, end };
};

export const insertLink = (text, s, e) => {
  const selected = text.slice(s, e).trim();
  let url = window.prompt("Link address (https://... or a page on this site like /contact)", "https://");
  if (!url) return null;
  url = url.trim();
  if (!url || url === "https://" || url === "http://") return null;
  if (!/^(https?:\/\/|\/)/i.test(url)) url = `https://${url.replace(/^\/+/, "")}`;
  url = url.replace(/\s/g, "%20").replace(/\)/g, "%29");

  const label = (selected || window.prompt("Text to show for the link", "") || url)
    .replace(/[[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const md = `[${label}](${url})`;
  return {
    text: text.slice(0, s) + md + text.slice(e),
    start: s + md.length,
    end: s + md.length,
  };
};
