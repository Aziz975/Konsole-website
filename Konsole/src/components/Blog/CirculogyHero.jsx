import { useEffect, useRef, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useHiringPopup } from "../HiringForm/HiringPopup";
import {
  loadPublishedArticles,
  getTrendingArticles,
  getTopics,
} from "../../lib/blogArticle";

/*
  Blog hero: "Read What Shapes Public Opinion".
  Everything below the headline comes from the published posts:
  latest article, trending (most read recently), topics and counts.
*/

// Gradient shown behind a thumbnail when the post has no image.
const THUMB_BG = {
  backgroundColor: "#1a1f20",
  backgroundImage:
    "radial-gradient(circle at 20% 20%, #ff6969 0, transparent 55%), radial-gradient(circle at 90% 90%, #ffd21c 0, transparent 50%)",
};

const MAX_TOPICS = 8;

const shortDate = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const scrollToJournal = () =>
  document.getElementById("journal")?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function BlogHero() {
  const { openHiring } = useHiringPopup();
  const navigate = useNavigate();
  const sectionRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [data, setData] = useState({ status: "loading", articles: [], total: 0 });

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.15 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    loadPublishedArticles()
      .then(({ articles, total }) => active && setData({ status: "ready", articles, total }))
      .catch(() => active && setData({ status: "error", articles: [], total: 0 }));
    return () => {
      active = false;
    };
  }, []);

  const { status, articles, total } = data;
  const latest = articles[0] || null; // the API lists newest first
  const trending = getTrendingArticles(articles, 3);
  const topics = getTopics(articles);
  const loading = status === "loading";

  const stats = [
    { value: loading ? "–" : String(total), label: total === 1 ? "Article" : "Articles" },
    { value: loading ? "–" : String(topics.length), label: topics.length === 1 ? "Topic" : "Topics" },
    {
      value: loading ? "–" : latest ? shortDate(latest.publishedAt) || "–" : "Soon",
      label: "Latest post",
    },
  ];

  const openTopic = (name) => {
    navigate({ pathname: "/blogs", search: `?topic=${encodeURIComponent(name)}` }, { preventScrollReset: true });
    requestAnimationFrame(scrollToJournal);
  };

  const reveal = visible
    ? "animate-[fadeUp_0.8s_cubic-bezier(0.22,1,0.36,1)_forwards]"
    : "translate-y-12 opacity-0";

  return (
    <section
      ref={sectionRef}
      className="relative w-full overflow-hidden bg-[#0b0f10] text-white"
    >
      <div className="mx-auto grid min-h-[720px] w-full max-w-[1440px] grid-cols-1 items-center gap-12 px-5 pb-28 pt-14 sm:px-8 sm:pt-16 md:px-10 lg:grid-cols-[640fr_610fr] lg:gap-[70px] lg:px-[60px] lg:pb-16 lg:pt-16">

        {/* ================= LEFT ================= */}
        <div>
          <div
            className={`text-[34px] font-normal leading-none tracking-[-0.02em] sm:text-[38px] lg:text-[42px] ${reveal}`}
            style={{ fontFamily: "'Caveat', cursive", animationDelay: "0s" }}
          >
            Latest from the desk
          </div>

          <h1
            className={`mt-4 max-w-[640px] text-[44px] font-bold leading-[0.96] tracking-[-0.045em] min-[400px]:text-[50px] sm:text-[64px] md:text-[72px] lg:text-[length:min(5.4vw,78px)] ${reveal}`}
            style={{ animationDelay: "0.12s" }}
          >
            Read What <span className="text-[#ffd21c]">Shapes</span> Public{" "}
            <span className="text-[#ff6969]">Opinion</span>
          </h1>

          <p
            className={`mt-6 max-w-[540px] text-[17px] leading-[1.5] tracking-[-0.01em] text-[#f1f3f3] sm:text-[18px] lg:text-[19px] ${reveal}`}
            style={{ animationDelay: "0.25s" }}
          >
            {latest ? (
              <>
                New on the desk:{" "}
                <Link
                  to={`/blogs/${encodeURIComponent(latest.slug)}`}
                  state={{ article: latest }}
                  className="font-semibold text-white underline decoration-[#ffd21c] decoration-2 underline-offset-4 hover:text-[#ffd21c]"
                >
                  {latest.title}
                </Link>
              </>
            ) : (
              "Articles, case insights and playbooks from Konsole Group, written for brands, leaders and institutions."
            )}
          </p>

          <div
            className={`mt-8 flex flex-wrap items-center gap-x-[30px] gap-y-5 sm:mt-9 ${reveal}`}
            style={{ animationDelay: "0.38s" }}
          >
            {latest ? (
              <Link
                to={`/blogs/${encodeURIComponent(latest.slug)}`}
                state={{ article: latest }}
                className="group inline-flex h-[56px] items-center gap-[26px] rounded-full bg-white px-7 text-[16px] font-semibold text-[#111516] transition-all duration-300 hover:gap-8 hover:bg-[#f5f5f5] sm:h-[58px] sm:px-[34px] sm:text-[17px]"
              >
                <span>Read Latest Article</span>
                <ArrowRight
                  className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1"
                  strokeWidth={2.2}
                />
              </Link>
            ) : (
              <span className="inline-flex h-[56px] items-center rounded-full bg-white/10 px-7 text-[16px] font-semibold text-white/60 sm:h-[58px] sm:px-[34px]">
                {loading ? "Loading articles…" : "New articles coming soon"}
              </span>
            )}

            <button
              type="button"
              onClick={scrollToJournal}
              className="border-b border-white pb-1 text-[16px] font-medium transition-opacity duration-300 hover:opacity-70"
            >
              Browse all topics
            </button>
          </div>

          <div
            className={`mt-10 flex flex-wrap gap-x-9 gap-y-5 sm:gap-x-11 lg:mt-12 ${reveal}`}
            style={{ animationDelay: "0.5s" }}
          >
            {stats.map((s) => (
              <div key={s.label}>
                <div className="text-[30px] font-bold leading-none tracking-[-0.03em] sm:text-[34px]">
                  {s.value}
                </div>
                <div className="mt-1.5 text-[14px] text-[#b8babb]">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Topics: the same categories as the article list below */}
          {topics.length > 0 && (
            <div className={`mt-8 ${reveal}`} style={{ animationDelay: "0.6s" }}>
              <div className="text-[13px] uppercase tracking-[0.08em] text-[#b8babb]">
                Topics
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {topics.slice(0, MAX_TOPICS).map((topic) => (
                  <button
                    key={topic.name}
                    type="button"
                    onClick={() => openTopic(topic.name)}
                    className="rounded-full border border-white/15 px-4 py-2 text-[14px] font-medium text-[#e8eeee] transition-colors duration-300 hover:border-[#ffd21c] hover:text-[#ffd21c]"
                  >
                    {topic.name}
                    <span className="ml-1.5 text-[#8f999b]">{topic.count}</span>
                  </button>
                ))}
                {topics.length > MAX_TOPICS && (
                  <button
                    type="button"
                    onClick={scrollToJournal}
                    className="rounded-full px-3 py-2 text-[14px] font-medium text-[#ffd21c] hover:text-white"
                  >
                    +{topics.length - MAX_TOPICS} more
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ================= RIGHT: TRENDING ================= */}
        <div className="grid gap-4">
          <div
            className={`text-[14px] uppercase tracking-[0.08em] text-[#b8babb] sm:text-[15px] ${reveal}`}
            style={{ animationDelay: "0.3s" }}
          >
            Trending now
          </div>

          {loading &&
            [0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex h-[116px] animate-pulse items-center gap-5 rounded-[12px] border border-white/10 bg-[#12181a] p-4 sm:h-[132px] sm:px-[22px]"
              >
                <div className="h-8 w-9 rounded bg-white/10" />
                <div className="flex-1 space-y-3">
                  <div className="h-5 w-28 rounded-full bg-white/10" />
                  <div className="h-5 w-4/5 rounded bg-white/10" />
                </div>
                <div className="h-[72px] w-[72px] rounded-[10px] bg-white/10 sm:h-[96px] sm:w-[96px]" />
              </div>
            ))}

          {!loading && trending.length === 0 && (
            <div className="rounded-[12px] border border-dashed border-white/15 bg-[#12181a] p-6 text-[15px] text-[#b8babb]">
              {status === "error"
                ? "Articles could not be loaded right now. Please refresh the page."
                : "No articles yet. The first ones are on the way."}
            </div>
          )}

          {trending.map((item, index) => (
            <Link
              key={item.slug || item.id}
              to={`/blogs/${encodeURIComponent(item.slug)}`}
              state={{ article: item }}
              style={{ animationDelay: `${0.4 + index * 0.12}s` }}
              className={`group flex items-center gap-4 rounded-[12px] border border-white/10 bg-[#12181a] p-4 transition-all duration-300 hover:border-white/25 sm:gap-5 sm:px-[22px] sm:py-[18px] ${
                visible
                  ? "animate-[fadeUp_0.85s_cubic-bezier(0.22,1,0.36,1)_forwards]"
                  : "translate-y-16 opacity-0"
              }`}
            >
              <div className="w-9 shrink-0 text-[26px] font-bold leading-none tracking-[-0.04em] text-[#ffd21c] sm:w-[52px] sm:text-[34px]">
                {String(index + 1).padStart(2, "0")}
              </div>

              <div className="min-w-0 flex-1">
                {item.category && (
                  <span className="inline-block rounded-full bg-[#ff6969]/15 px-3 py-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#ff6969] sm:text-[13px]">
                    {item.category}
                  </span>
                )}
                <h3 className="mt-2 line-clamp-2 text-[17px] font-bold leading-[1.15] tracking-[-0.025em] sm:text-[20px]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-[14px] text-[#b8babb]">
                  {[item.readingMinutes && `${item.readingMinutes} min read`, item.date]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>

              <div
                className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[10px] sm:h-[96px] sm:w-[96px]"
                style={THUMB_BG}
              >
                {item.image && (
                  <img
                    src={item.image}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                  />
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ================= HIRING BUTTON ================= */}
      <button
        type="button"
        onClick={openHiring}
        className="absolute bottom-5 right-5 z-30 inline-flex animate-pulse items-center gap-2.5 rounded-full bg-gradient-to-r from-[#1fc66b] to-[#16a34a] px-5 py-3 text-[15px] font-semibold text-white shadow-[0_8px_30px_rgba(31,198,107,0.4)] transition-transform duration-300 hover:scale-105 sm:bottom-8 sm:right-8 sm:px-6 sm:py-3.5 sm:text-[16px]"
      >
        <Sparkles className="h-5 w-5" strokeWidth={2} />
        <span>We're Hiring</span>
      </button>
    </section>
  );
}
