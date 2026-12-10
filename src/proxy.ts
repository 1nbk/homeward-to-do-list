import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Run on every page, but never on the files a page needs in order to
     * load: Next.js build output (_next/static), optimised images
     * (_next/image), the favicon and other static assets. Without this the
     * log in page's own CSS and JavaScript would be redirected to /login.
     */
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|txt|woff|woff2|ttf)$).*)",
  ],
};
