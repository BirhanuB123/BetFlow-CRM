import { notFound } from "next/navigation";

/**
 * The design reference routes (/design and /design/shell) exist to review the
 * shared components and the app shell without a database. They are not part of
 * the product, so they are unreachable in production.
 *
 * The status code is enforced in src/middleware.ts, which answers 404 before
 * this layout runs. This check is the second line of defence: if the matcher
 * is ever edited or the middleware removed, the pages still refuse to render
 * rather than quietly shipping.
 *
 * force-dynamic keeps the check at request time instead of baking the dev
 * result into a prerendered page.
 */
export const dynamic = "force-dynamic";

export default function DesignLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <>{children}</>;
}
