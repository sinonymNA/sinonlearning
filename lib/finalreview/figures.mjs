// Figure specifications (data only). The page draws them as accessible SVG/HTML, and every figure carries alt text that states what the picture shows.
export const table = (title, headers, rows, note = "") => ({ type: "table", title, headers, rows, note, alt: `${title}. Table with columns: ${headers.join(", ")}.` });
/** Where two straight curves (price = a + b * quantity) cross. */
export const cross = (c1, c2) => { const q = (c2.a - c1.a) / (c1.b - c2.b); return { q: Math.round(q * 100) / 100, p: Math.round((c1.a + c1.b * q) * 100) / 100 }; };
/**
 * A supply and demand graph. Curves are straight lines: price = a + b * quantity (b below 0 for demand). dashed curves are the shifted ones.
 * eqs: [[supplyId, demandId, label], ...] marks each equilibrium and writes its price and quantity into the alt text.
 */
export const sd = ({ title, curves, eqs = [], x = 100, y = 20, note = "", alt, annotate = false, shift = null, yLabel, xLabel }) => {
  const by = Object.fromEntries(curves.map((c) => [c.id, c])), points = eqs.map(([s, d, label]) => ({ label, ...cross(by[s], by[d]) }));
  return { type: "sd", title, curves, points, xMax: x, yMax: y, note, annotate, shift, yLabel, xLabel, alt: alt || `${title}. Supply and demand graph, price on the vertical axis, quantity on the horizontal axis. Curves: ${curves.map((c) => `${c.label}${c.dashed ? " (shifted)" : ""}`).join(", ")}.${points.length ? " Equilibria: " + points.map((p) => `${p.label} at price $${p.p} and quantity ${p.q}`).join("; ") + "." : ""}` };
};
/** Price control graph: demand and supply plus a horizontal price line. */
export const pc = ({ title, demand, supply, line, label, x = 100, y = 20, alt, annotate = false, yMul = 1, yLabel, xLabel }) => ({ type: "pc", title, demand, supply, line, label, xMax: Math.max(x, Math.ceil((Math.max((line - demand.a) / demand.b, (line - supply.a) / supply.b) * 1.1) / 20) * 20), yMax: y, annotate, yMul, yLabel, xLabel, alt: alt || `${title}. A graph with demand, supply and a horizontal line at the controlled price.` });
/** arrows: [{ id: "A", from: "Businesses", to: "Households", via: "Product market" }, ...]. The alt text states each arrow's direction and market (not what it carries). */
export const circularFlow = (title, arrows, note = "") => ({ type: "cf", title, arrows, note, alt: `${title}. Circular flow diagram with Households and Businesses connected by a product market and a resource market. ${arrows.map((a) => `Arrow ${a.id} runs from ${a.from} to ${a.to} through the ${a.via}.`).join(" ")}` });
export const bars = (title, items, unit = "", note = "") => ({ type: "bars", title, items, unit, note, alt: `${title}. Bar chart: ${items.map(([n, v]) => `${n} ${v}`).join(", ")}${unit ? " " + unit : ""}.` });
export const paystub = (o) => ({ type: "paystub", ...o, alt: `Sample paystub for ${o.employee || "an employee"}: gross pay ${o.gross}, with deductions listed.` });
export const gaMap = (title, highlight = []) => ({ type: "ga", title, highlight, alt: `${title}. Simplified outline map of Georgia (not to scale) marking Savannah and Brunswick on the coast, Gainesville in the northeast and Atlanta in the north-central part of the state.` });
export const doc = (title, lines, note = "") => ({ type: "doc", title, lines, note, alt: `${title}. A short document.` });
