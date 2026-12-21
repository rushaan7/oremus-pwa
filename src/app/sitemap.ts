import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000")).replace(/\/$/, "");
  const routes = [
    "",
    "/rosary",
    "/office",
    "/bible",
    "/prayers",
    "/rites",
    "/missal",
    "/calendar",
    "/progress",
    "/more",
    "/settings",
  ];
  return routes.map((route) => ({
    url: `${base}${route}`,
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.8,
  }));
}
