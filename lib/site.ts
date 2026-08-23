/**
 * Site identity and the author's links. Used in the masthead, the footer, the
 * About page and the site's structured data, so a change here changes them
 * everywhere. Environment variables override the defaults per deployment.
 */
export const SITE = {
  name: "DeepConcepts",
  tagline: "engineering internals you can operate",

  /** Your GitHub profile or the repository for this site. */
  github: process.env.NEXT_PUBLIC_GITHUB_URL ?? "https://github.com/kaykumar",

  /** Your LinkedIn profile. */
  linkedin: process.env.NEXT_PUBLIC_LINKEDIN_URL ?? "https://www.linkedin.com/in/kumarkamal/",

  /** Shown as the author on the About page and in structured data. */
  author: process.env.NEXT_PUBLIC_AUTHOR_NAME ?? "Kamal Kumar",

  /** The author link — where the name goes when it is clickable. */
  authorUrl: process.env.NEXT_PUBLIC_AUTHOR_URL ?? "https://github.com/kaykumar",
} as const;
