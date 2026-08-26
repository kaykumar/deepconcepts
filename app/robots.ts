import type { MetadataRoute } from "next";
import { SITE_URL } from "./layout.tsx";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        // The admin page 404s for everyone without the role, so this is belt
        // and braces — but a disallow keeps the path out of crawl logs too.
        "/admin",
        // A reader's own page is theirs; nothing there is public.
        "/me",
        // Free-text queries are an unbounded URL space; every one would be a
        // thin duplicate of /concepts.
        "/search",
        // Faceted browse generates a combinatorial number of URLs that all
        // return subsets of the same page. The unfiltered views are indexed.
        "/concepts?",
        "/graph?",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
