# Proxima Nova

Web uses Proxima Nova site-wide via CDN (`fonts.cdnfonts.com/css/proxima-nova-2`) plus `local()` `@font-face` fallbacks in `app/globals.css`.

Optional: place licensed `.woff2` files here and wire them in `app/layout.tsx` with `next/font/local` for offline/self-hosted delivery.
