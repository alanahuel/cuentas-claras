const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

/** Integer cents → "1.234,56 €". */
export const money = (value: number | null | undefined) => euros.format((value || 0) / 100);

/** Integer cents → "1234.56" for editable inputs. */
export const decimal = (value: number) => (value / 100).toFixed(2);

/** User text ("12,5", "12.50", " 3 ") → integer cents. Throws on invalid input. */
export const cents = (value: string | number) => {
  const text = String(value).trim().replace(",", ".");
  const n = Number(text === "" ? 0 : text);
  if (!Number.isFinite(n)) throw new Error("Introduce un importe válido.");
  return Math.round(n * 100);
};

/** Like cents() but returns 0 for partial input, for live previews while typing. */
export const centsOrZero = (value: string | number) => {
  try {
    return cents(value);
  } catch {
    return 0;
  }
};

/** rate % of an amount in cents, rounded half up exactly like the server (tax.percentage). */
export const percentage = (amount: number, rate: number) => {
  const scaled = amount * rate;
  return scaled >= 0 ? Math.floor((scaled + 50) / 100) : -Math.floor((-scaled + 50) / 100);
};

export const today = () => new Date().toLocaleDateString("sv-SE");
