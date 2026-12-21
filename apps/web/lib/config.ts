/** Must stay in step with `basePath` / `assetPrefix` in next.config.js. */
export const basePath = "/dnd-grid";

export const asset = (path: string) => `${basePath}${path}`;

export const siteUrl = `https://blode.co${basePath}`;

export const siteConfig = {
  name: "DnD Grid",
  // SERP meta, Open Graph, Twitter, and JSON-LD share this string (≤160 chars).
  description:
    "React dashboard grid with tiles people can drag, resize and reorder. Responsive breakpoints, keyboard support, React 18 and 19.",
  url: siteUrl,
  links: {
    github: "https://github.com/mblode/dnd-grid",
    // Docs are proxied onto the zone at /dnd-grid/docs (see apps/web/proxy.ts).
    docs: "https://blode.co/dnd-grid/docs",
    author: "https://blode.co",
    projects: "https://blode.co/projects",
    npm: "https://www.npmjs.com/package/@dnd-grid/react",
  },
};
