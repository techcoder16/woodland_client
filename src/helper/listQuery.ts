// Turns extra list params (filters, sortBy/sortOrder) into "&k=v" pairs,
// skipping blanks, so list thunks can forward whatever a page sets.
export const extraQuery = (extra: Record<string, unknown> = {}) =>
  Object.entries(extra)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `&${k}=${encodeURIComponent(String(v))}`)
    .join("");
