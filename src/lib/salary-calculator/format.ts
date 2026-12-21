/** 1.234,5 — Nova's money grouping, the same on the server and in every browser. */
export function formatCalculatorMoney(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—"
  const [whole, fraction] = Math.abs(value).toFixed(2).split(".")
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  return `${value < 0 ? "−" : ""}${fraction === "00" ? grouped : `${grouped},${fraction}`}`
}

/** "2019-05-01" → "01.05.2019"; anything else as given. */
export function formatCalculatorDate(iso: string | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "")
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso || "—"
}
