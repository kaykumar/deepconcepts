/**
 * Site identity: the active corpus supplies the defaults (corpus.json ->
 * site block), environment variables override per deployment. Used in the
 * masthead, footer, About page and structured data.
 */
import { CORPUS } from "./corpus.ts";

export const SITE = {
  name: process.env.NEXT_PUBLIC_SITE_NAME ?? CORPUS.site.name,
  tagline: CORPUS.site.tagline,
  description: CORPUS.site.description,
  footer: CORPUS.site.footer,

  /** Your GitHub profile or the repository for this site. */
  github: process.env.NEXT_PUBLIC_GITHUB_URL ?? "https://github.com/kaykumar",

  /** Your LinkedIn profile. */
  linkedin: process.env.NEXT_PUBLIC_LINKEDIN_URL ?? "https://www.linkedin.com/in/kumarkamal/",

  /** Shown as the author on the About page and in structured data. */
  author: process.env.NEXT_PUBLIC_AUTHOR_NAME ?? "Kamal Kumar",

  /** The author link — where the name goes when it is clickable. */
  authorUrl: process.env.NEXT_PUBLIC_AUTHOR_URL ?? "https://github.com/kaykumar",
} as const;
