// Turns blog rows from the API (or the admin form) into the shape the article views use.
import { API_ORIGIN } from "./apiConfig";

// "#Branding, marketing  #PR" or ["branding", "#pr"] -> ["Branding", "marketing", "PR"]
export const parseHashtags = (value) => {
  const list = Array.isArray(value) ? value : String(value ?? "").split(/[\s,]+/);
  const seen = new Set();
  const tags = [];
  for (const raw of list) {
    const tag = String(raw ?? "").trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "");
    if (tag && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      tags.push(tag);
    }
  }
  return tags;
};

export const getArticleRows = (payload) => {
  if (Array.isArray(payload)) return payload;

  if (Array.isArray(payload?.blogs)) return payload.blogs;
  if (Array.isArray(payload?.articles)) return payload.articles;
  if (Array.isArray(payload?.data)) return payload.data;

  if (payload?.blog && typeof payload.blog === "object") {
    return [payload.blog];
  }

  if (payload?.article && typeof payload.article === "object") {
    return [payload.article];
  }

  if (payload?.data && typeof payload.data === "object") {
    return [payload.data];
  }

  if (payload && typeof payload === "object" && payload.id != null) {
    return [payload];
  }

  return [];
};

const getArticleContent = (row) => {
  if (!row) return "";

  const candidates = [
    row.content,
    row.full_content,
    row.fullContent,
    row.article_content,
    row.articleContent,
    row.body,
    row.body_content,
    row.bodyContent,
    row.article_body,
    row.articleBody,
    row.post_content,
    row.postContent,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate;
    }

    if (Array.isArray(candidate)) {
      const text = candidate
        .map((item) =>
          typeof item === "string" ? item : item?.text || ""
        )
        .filter(Boolean)
        .join("\n\n");

      if (text.trim()) return text;
    }
  }

  return "";
};

const getArticleDescription = (row) =>
  String(
    row?.description ??
      row?.excerpt ??
      row?.summary ??
      row?.short_description ??
      row?.shortDescription ??
      ""
  );

const getArticleImage = (row) =>
  String(
    row?.image ??
      row?.image_url ??
      row?.imageUrl ??
      row?.image_path ??
      row?.featured_image ??
      row?.featuredImage ??
      ""
  );

const getArticleDate = (row) => {
  const rawDate =
    row?.date ??
    // "Date shown on the post" from the editor wins over the actual publish time.
    row?.publication_date ??
    row?.publicationDate ??
    row?.published_at ??
    row?.publishedAt ??
    row?.created_at ??
    row?.createdAt ??
    "";

  if (!rawDate) return "";

  const parsedDate = new Date(rawDate);

  return !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : String(rawDate);
};

export const normalizeArticle = (row, fallback = {}) => {
  const imageValue = getArticleImage(row) || fallback.image || "";

  const imageUrl =
    imageValue && /^\/uploads\//i.test(imageValue)
      ? `${API_ORIGIN}${imageValue}`
      : imageValue;

  return {
    ...fallback,
    id: row?.id ?? row?._id ?? row?.slug ?? fallback.id,
    slug: row?.slug ?? fallback.slug ?? "",
    publishedAt: row?.published_at ?? row?.created_at ?? fallback.publishedAt ?? "",
    updatedAt: row?.updated_at ?? fallback.updatedAt ?? "",
    category: String(
      row?.category ??
        row?.category_name ??
        row?.categoryName ??
        fallback.category ??
        ""
    ),
    author: String(
      row?.author ??
        row?.author_name ??
        row?.authorName ??
        fallback.author ??
        ""
    ),
    date: getArticleDate(row) || fallback.date || "",
    title: String(row?.title ?? fallback.title ?? ""),
    image: imageUrl,
    imageCaption: String(
      row?.imageCaption ??
        row?.image_caption ??
        row?.image_caption_text ??
        fallback.imageCaption ??
        ""
    ),
    description: getArticleDescription(row) || fallback.description || "",
    content: getArticleContent(row) || fallback.content || "",
    hashtags: row?.hashtags != null ? parseHashtags(row.hashtags) : fallback.hashtags || [],
  };
};
