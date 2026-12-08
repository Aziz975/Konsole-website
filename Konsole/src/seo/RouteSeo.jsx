import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { PAGES, NOINDEX_PREFIXES, SITE_NAME, applySeo } from "./seo";

// Sets title, description, canonical and robots for each route.
// Blog post pages (/blogs/:slug) set their own SEO once the post has loaded.
export default function RouteSeo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
    if (/^\/blogs\/[^/]+$/.test(path)) return;

    const noindex = NOINDEX_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
    const page = PAGES[path];

    if (page) {
      applySeo({ ...page, path });
    } else {
      applySeo({
        title: noindex ? `Admin | ${SITE_NAME}` : `Page not found | ${SITE_NAME}`,
        description: PAGES["/"].description,
        path,
        noindex: true,
      });
    }
  }, [pathname]);

  return null;
}
