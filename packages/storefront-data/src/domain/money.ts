export interface Money {
  amount: number;
  currency: "PKR";
  formatted: string;
}

const pkrFormatter = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });

/** Whole rupees as every screen writes them: "Rs. 2,500" (a negative amount is "-Rs. 2,500"). */
function formatRupees(amount: number): string {
  return (amount < 0 ? "-" : "") + "Rs. " + pkrFormatter.format(Math.abs(amount));
}

export function toMoney(amount: number): Money {
  return { amount, currency: "PKR", formatted: formatRupees(amount) };
}
