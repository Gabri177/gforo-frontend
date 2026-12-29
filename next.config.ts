import type { NextConfig } from "next";

// Next 在 proxy 里把 127.0.0.1 都写成 localhost，和自己监听的地址对不上，每个页面就会不停地跳回自己。一启动就说清楚，不等人看到转圈
if (/(?:-H|--hostname)[ =]?(?:127\.|\[?::1)/.test(process.argv.join(" ")))
  throw new Error("Use -H localhost instead of 127.0.0.1, otherwise every page redirects to itself / 请写 -H localhost，写 127.0.0.1 的话每个页面都会不停地跳转");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // 装进容器时只留下运行要用的文件，见 Dockerfile。平时用 npm start，不能打开它
  ...(process.env.GFORO_STANDALONE && { output: "standalone" as const }),
  partialPrefetching: true,
  // 点“连上”的那一页不能被别的网站套在自己的页面里骗人点，网址里的一次性号码也不带给别的网站
  headers: async () => [{
    source: "/connect/:path*",
    headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }, { key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "same-origin" }],
  }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
