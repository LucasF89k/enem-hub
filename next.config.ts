import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "**.googleapis.com" },
      { protocol: "https", hostname: "**.googleusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },

  // Slides da banca, servidos de public/apresentacao.html
  async rewrites() {
    return [{ source: "/apresentacao", destination: "/apresentacao.html" }]
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // SAMEORIGIN em vez de DENY: os slides da banca (/apresentacao) mostram o
          // app ao vivo num iframe do próprio domínio. Outros sites continuam sem
          // poder embutir o app.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          // Força HTTPS por 2 anos, incluindo subdomínios. A Vercel já serve
          // só por HTTPS; isto impede downgrade pra HTTP num primeiro acesso.
          // Não colocamos Content-Security-Policy aqui de propósito: uma CSP
          // mal calibrada quebra o app (scripts inline do Next, data URLs das
          // imagens, imagens externas do MiMo/Gemini), e afinar isso exige
          // testar com o app rodando. Fica registrado como próximo passo.
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/icons/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ]
  },
}

export default nextConfig
