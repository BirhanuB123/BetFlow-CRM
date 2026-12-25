import { getSession } from "@/lib/api";
import { CURRENCIES } from "@betflow/shared";
// Imported from the subpath, not the "@betflow/shared" barrel. The barrel's
// compiled output re-exports functions via Object.defineProperty getters, which
// Turbopack's CommonJS analysis does not resolve in the server bundle — the
// binding arrives as undefined and prerendering fails. The subpath module
// compiles to a plain `exports.x = x` assignment, which resolves correctly.
import { formatCurrencyAmount } from "@betflow/shared/utils/format.utils";

export { CURRENCIES };

export function currentCurrency(): string {
  return getSession()?.tenant?.currency?.toUpperCase() || "ETB";
}

/**
 * Format an amount in the signed-in tenant's currency (ETB by default).
 * This is the only money formatter the web app should use — it keeps display
 * consistent with the API, which formats through the same shared helper.
 */
export function formatCurrency(value: string | number | null | undefined): string {
  return formatCurrencyAmount(value, currentCurrency());
}
