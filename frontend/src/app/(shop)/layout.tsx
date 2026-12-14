import { cookies } from "next/headers";
import { CartProvider } from "@/components/shop/Cart";
import { CurrencyProvider } from "@/components/shop/Currency";
import { ShopChrome } from "@/components/shop/ShopChrome";
import { ConfirmProvider } from "@/components/ui/Confirm";
import { ToastProvider } from "@/components/ui/Toast";
import { CURRENCY_COOKIE } from "@/lib/currency";
import { getCurrencies } from "@/lib/server";

/**
 * The customer pages: choosing a branch, its menu, the cart and checkout,
 * and the orders. Prices in the customer's currency from the first paint
 * (their choice is in a cookie, read here); the cart kept on the phone.
 */
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [currencies, jar] = await Promise.all([getCurrencies(), cookies()]);
  return (
    <ToastProvider>
      <ConfirmProvider>
        <CurrencyProvider currencies={currencies} initial={jar.get(CURRENCY_COOKIE)?.value ?? null}>
          <CartProvider>
            <ShopChrome>{children}</ShopChrome>
          </CartProvider>
        </CurrencyProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
