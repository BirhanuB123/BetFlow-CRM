import { NextResponse } from "next/server";

/**
 * The design reference routes (/design and /design/shell) exist to review the
 * shared components and the app shell without a database. They are not part of
 * the product and must not be reachable in production.
 *
 * This is enforced here rather than with notFound() in the route's layout:
 * that renders Next's 404 body but still answers 200, which is a soft 404.
 * Returning the response here gives a real 404 status and never runs the page.
 *
 * Next 16 renamed this convention from "middleware" to "proxy".
 */
export function proxy() {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse(null, { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/design", "/design/:path*"],
};
