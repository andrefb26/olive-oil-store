import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readCart, resolveCart } from "@/lib/server/cart";
import { config } from "@/lib/server/config";
import { getCurrentUser } from "@/lib/server/session";
import { estimateCarrierCost } from "@/lib/server/shipping";
import { availableMethods, configuredMethods } from "@/lib/server/payments";
import { formatPhone } from "@/lib/shop/validation";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = {
  title: "Finalizar compra · Lagar de Azeite de Cossourado",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const cart = await resolveCart(await readCart());
  if (cart.lines.length === 0) redirect("/cart");

  const user = await getCurrentUser();
  const initialShipping = user?.postalCode ? await estimateCarrierCost(cart.lines, user.postalCode) : null;
  const configured = configuredMethods();
  // MB WAY is listed even before a phone is typed; validation explains a foreign number.
  const methods = availableMethods({ phone: null });

  return (
    <CheckoutForm
      signedIn={Boolean(user)}
      lines={cart.lines.map(({ product, quantity, totalCents }) => ({
        id: product.id,
        name: product.name,
        nameEn: product.nameEn,
        volume: product.volume,
        quantity,
        totalCents,
      }))}
      subtotalCents={cart.subtotalCents}
      initialShipping={initialShipping}
      paymentMethods={methods}
      onlinePayments={configured.length > 0}
      vatPercent={config.invoicing.vatPercent}
      prefill={{
        email: user?.email ?? "",
        emailConfirm: user?.email ?? "",
        name: user?.name ?? "",
        phone: user?.phone ? formatPhone(user.phone) : "",
        recipientName: user?.name ?? "",
        address: user?.address ?? "",
        country: "PT",
        postalCode: user?.postalCode ?? "",
        city: user?.city ?? "",
        nif: user?.nif ?? "",
        newsletter: user?.newsletter ?? false,
      }}
    />
  );
}
