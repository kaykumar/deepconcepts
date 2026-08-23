import type { MetadataRoute } from "next";
import { SITE_URL } from "./layout.tsx";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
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
