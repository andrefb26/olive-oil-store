// Brand logos next to each payment method, so customers recognise them at a glance.
// Decorative: the method name is already written beside them.
const LOGOS: Record<string, string[]> = {
  MBWAY: ["mbway"],
  MULTIBANCO: ["multibanco"],
  CARD: ["visa", "mastercard"],
};

export function PaymentLogos({ method }: { method: string }) {
  return (
    <span className="shop-choice-logos" aria-hidden="true">
      {(LOGOS[method] ?? []).map((name) => (
        // eslint-disable-next-line @next/next/no-img-element -- tiny static SVGs, nothing for next/image to optimise
        <img key={name} src={`/images/payments/${name}.svg`} alt="" height={24} />
      ))}
    </span>
  );
}
