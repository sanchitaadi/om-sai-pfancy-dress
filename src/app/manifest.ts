import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Om Sai Fancy Dress",
    short_name: "Om Sai Dress",
    description:
      "Show-night fancy dress costume rentals, date-range stock management, order desk, and live customer tracking.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#071E26",
    theme_color: "#071E26",
    categories: ["business", "shopping", "lifestyle"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Staff Desk",
        short_name: "Desk",
        description: "Open the Om Sai operations dashboard",
        url: "/admin",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "New Rental Order",
        short_name: "New Order",
        description: "Book a school or individual costume rental",
        url: "/admin/orders/new",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Costume Stock",
        short_name: "Stock",
        description: "Check date-range costume availability",
        url: "/admin/stock",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
