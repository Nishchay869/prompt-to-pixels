/** Format a USD amount for display: "$1.24", "$0.042", "<$0.001". */
export function money(amount: number, currency = "USD") {
  const sym = currency === "USD" ? "$" : `${currency} `;
  if (amount > 0 && amount < 0.001) return `<${sym}0.001`;
  const digits = amount !== 0 && Math.abs(amount) < 0.1 ? 3 : 2;
  return `${sym}${amount.toFixed(digits)}`;
}
