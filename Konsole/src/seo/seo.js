// SEO settings for every page: title, description and canonical URL.
// RouteSeo (in App.jsx) applies them on each navigation; blog posts set their own.

export const SITE_URL = "https://www.konsolegroup.com";
export const SITE_NAME = "Konsole Group";
export const DEFAULT_IMAGE = `${SITE_URL}/images/Konsole-Visiting-Card.png`;

export const PAGES = {
  "/": {
    title: "Konsole Group | PR, Digital Marketing & Reputation Management Agency in Raipur",
    description:
      "Konsole Group is a full-service PR, digital marketing and reputation management agency in Raipur, Chhattisgarh. Meme marketing, influencer campaigns, video production and digital PR since 2008.",
  },
  "/about": {
    title: "About Konsole Group | Digital Agency in Central India Since 2008",
    description:
      "Founded in 2008 by four engineers in Raipur, Konsole Group grew from bulk SMS into a full-service communication, PR and reputation management agency for brands, leaders and institutions.",
  },
  "/services/memeandmomentmarketing": {
    title: "Meme & Moment Marketing Agency in India | Konsole Group",
    description:
      "Turn trends, festivals and pop-culture moments into scroll-stopping brand content. Konsole Group plans and executes meme and moment marketing campaigns that get shared.",
  },
  "/services/contentcreation": {
    title: "Content Creation Agency in Raipur | Social Media Content | Konsole Group",
    description:
      "Social media content, reels, graphics and copy that inform, entertain and engage. Konsole Group creates content strategies and assets for brands across India.",
  },
  "/services/governmentprojects": {
    title: "Government Communication & Public Outreach Campaigns | Konsole Group",
    description:
      "Citizen-focused communication for government departments and public institutions: awareness campaigns, scheme outreach, digital media and on-ground activation.",
  },
  "/services/digitalpr": {
    title: "Digital PR Agency in India | Media Coverage & Brand Stories | Konsole Group",
    description:
      "Strategic digital PR that earns coverage in national and regional media. Konsole Group builds brand stories, press outreach and thought-leadership campaigns.",
  },
  "/services/mobilemarketing": {
    title: "Bulk SMS, IVR, Missed Call & WhatsApp Marketing | Konsole Group",
    description:
      "Reach customers directly with bulk SMS, voice call promotion, IVR, missed-call and WhatsApp marketing. Mobile marketing solutions from Konsole Group, Raipur.",
  },
  "/services/politicalintelligence": {
    title: "Political Campaign Management & Political Intelligence | Konsole Group",
    description:
      "Data-led political strategy, voter sentiment research, campaign communication and digital war rooms for leaders and parties, by Konsole Group.",
  },
  "/services/influencerpartnership": {
    title: "Influencer Marketing Agency in India | Creator Partnerships | Konsole Group",
    description:
      "Real voices and authentic stories. Konsole Group connects brands with the right creators and runs influencer marketing campaigns from brief to reporting.",
  },
  "/services/orm": {
    title: "Online Reputation Management (ORM) Agency | Konsole Group",
    description:
      "Protect and strengthen your brand online. Monitoring, review management, crisis response and search reputation for brands and public figures.",
  },
  "/insights": {
    title: "Insights & Case Studies | Konsole Group",
    description:
      "Campaign results, case studies and ideas from Konsole Group's work in PR, digital marketing and reputation management.",
  },
  "/contact": {
    title: "Contact Konsole Group | Digital Marketing Agency in Raipur",
    description:
      "Talk to Konsole Group. Office: CCPR 305, Ambuja City Centre Mall, Vidhan Sabha Road, Raipur, Chhattisgarh. Call +91 99933 33902 or email info@konsolegroup.com.",
  },
  "/ourteam": {
    title: "Our Team | Konsole Group",
    description:
      "Meet the strategists, creators, designers and storytellers behind Konsole Group's campaigns.",
  },
  "/ourmanagement": {
    title: "Leadership & Management | Konsole Group",
    description: "Meet the leadership team guiding Konsole Group and its group companies.",
  },
  "/hiring": {
    title: "Careers at Konsole Group | Jobs in Digital Marketing in Raipur",
    description:
      "Join Konsole Group. Open roles in content, design, video, PR, social media and strategy at our Raipur office.",
  },
  "/ourgroupcompanies": {
    title: "Our Group Companies | Konsole Group",
    description:
      "The Konsole Group family of brands: news, media, branding and consumer products built in Bharat.",
  },
  "/blogs": {
    title: "Blog | PR, Digital Marketing & Reputation Insights | Konsole Group",
    description:
      "Articles and playbooks from Konsole Group on digital PR, meme marketing, influencer campaigns, reputation management and growing a brand in India.",
  },
};

// Pages that should never appear in search results.
export const NOINDEX_PREFIXES = ["/admin"];

const upsertMeta = (attr, key, content) => {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
};

const upsertLink = (rel, href) => {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
};

/**
 * Updates the document head for the current page.
 * jsonLd: optional structured-data object for this page (replaced on every call).
 */
export function applySeo({ title, description, path = "/", image, noindex = false, type = "website", jsonLd = null }) {
  const url = `${SITE_URL}${path === "/" ? "/" : path.replace(/\/+$/, "")}`;
  const img = image || DEFAULT_IMAGE;

  if (title) document.title = title;
  if (description) upsertMeta("name", "description", description);
  upsertMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large");
  upsertLink("canonical", url);

  upsertMeta("property", "og:type", type);
  upsertMeta("property", "og:url", url);
  upsertMeta("property", "og:image", img);
  if (title) {
    upsertMeta("property", "og:title", title);
    upsertMeta("name", "twitter:title", title);
  }
  if (description) {
    upsertMeta("property", "og:description", description);
    upsertMeta("name", "twitter:description", description);
  }
  upsertMeta("name", "twitter:image", img);

  const old = document.getElementById("page-jsonld");
  if (old) old.remove();
  if (jsonLd) {
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.id = "page-jsonld";
    s.textContent = JSON.stringify(jsonLd);
    document.head.appendChild(s);
  }
}
