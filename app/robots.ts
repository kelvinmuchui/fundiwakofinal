import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/api/", "/dashboard/", "/fundi/dashboard/", "/fundi/profile/", "/messages/", "/payments/"],
      },
    ],
    sitemap: "https://fundiwako.ke/sitemap.xml",
  };
}
