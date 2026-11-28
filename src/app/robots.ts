import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: [
          "GPTBot",
          "CCBot",
          "Bytespider",
          "Scrapy",
          "SemrushBot",
          "AhrefsBot",
          "MJ12bot",
        ],
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/", "/user/", "/pay/", "/orders/"],
      },
    ],
  };
}
