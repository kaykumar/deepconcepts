import type { MetadataRoute } from "next";
import { getCorpus } from "@/lib/content/store.ts";
import { SITE_URL } from "./layout.tsx";

/**
 * Only published lessons go in. A queued or pulled concept still has a page,
 * but it is a stub telling the reader it is not written — submitting those
 * asks a crawler to index an empty promise, and they carry `noindex` anyway.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const corpus = getCorpus();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/concepts`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/graph`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.6 },
  ];

  const lessons: MetadataRoute.Sitemap = corpus.published.map((c) => ({
    url: `${SITE_URL}/c/${c.slug}`,
    lastModified: c.publishedAt ? new Date(c.publishedAt) : undefined,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...lessons];
}
