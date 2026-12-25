import type { NextConfig } from "next";
const cabeceras = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
];
const config: NextConfig = {
  poweredByHeader: false,
  // Con `next dev` y `next build` a la vez no se pisan.
  distDir: process.env.DIR_COMPILACION || ".next",
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
  async headers() { return [{ source: "/(.*)", headers: cabeceras }]; },
};
export default config;
