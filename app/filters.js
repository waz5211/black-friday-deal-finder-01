// Filtering and sorting for Deal Lantern. Pure functions over the deal list,
// so the same rules drive the list view and the counts shown in the header.
import { DEALS, discountPct, savedAmount, signalRank } from "./deals.js";

export function filterDeals({ query = "", category = "All", store = "All", minDiscount = 0 }) {
  const q = query.trim().toLowerCase();
  return DEALS.filter((deal) => {
    if (category !== "All" && deal.category !== category) return false;
    if (store !== "All" && deal.store !== store) return false;
    if (discountPct(deal) < minDiscount) return false;
    if (q) {
      const hay = `${deal.product} ${deal.store} ${deal.category} ${deal.signal}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function sortDeals(deals, sortKey) {
  const list = [...deals];
  switch (sortKey) {
    case "discount":
      return list.sort((a, b) => discountPct(b) - discountPct(a) || savedAmount(b) - savedAmount(a));
    case "price-low":
      return list.sort((a, b) => a.sale - b.sale);
    case "price-high":
      return list.sort((a, b) => b.sale - a.sale);
    case "savings":
      return list.sort((a, b) => savedAmount(b) - savedAmount(a));
    case "best":
    default:
      return list.sort(
        (a, b) => signalRank(a) - signalRank(b) || discountPct(b) - discountPct(a),
      );
  }
}

export function totalSavings(deals) {
  return deals.reduce((sum, deal) => sum + savedAmount(deal), 0);
}

export function countBySignal(deals, signal) {
  return deals.filter((deal) => deal.signal === signal).length;
}

export function findDeal(id) {
  return DEALS.find((deal) => deal.id === id);
}

export function sameProduct(deal) {
  return DEALS.filter((other) => other.product === deal.product && other.id !== deal.id);
}
