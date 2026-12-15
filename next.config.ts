import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  poweredByHeader: false,
  images: {
    qualities: [75, 90],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn-images.dzcdn.net",
        pathname: "/images/artist/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "cdn.bypixel.dev",
        pathname: "/raw/**",
      },
      {
        protocol: "https",
        hostname: "i.scdn.co",
      },
      {
        protocol: "https",
        hostname: "lastfm-img.freetls.fastly.net",
        pathname: "/i/u/300x300/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "lastfm.freetls.fastly.net",
        pathname: "/i/u/300x300/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "lastfm-img2.akamaized.net",
        pathname: "/i/u/300x300/**",
        search: "",
      },
    ],
  },
  reactCompiler: true,
  allowedDevOrigins: ["192.168.178.199", "127.0.0.1"],
};

export default nextConfig;
