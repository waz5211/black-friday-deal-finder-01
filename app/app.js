// Deal Lantern — rendering and interaction.
// Reads the deal data, renders the list and the per-deal detail page
// (hash routes #/ and #/deal/<id>), and wires search, filters and sorting.
import { CHECKED_ON, DEALS, CATEGORIES, STORES, discountPct, savedAmount, signalLabel } from "./deals.js";
import { filterDeals, sortDeals, totalSavings, countBySignal, findDeal, sameProduct } from "./filters.js";

const state = { query: "", category: "All", store: "All", minDiscount: 0, sort: "best" };

const $ = (sel) => document.querySelector(sel);
const money = (n) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function esc(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function signalClass(deal) {
  return `signal signal-${deal.signal}`;
}

function dealCard(deal) {
  const pct = discountPct(deal);
  return `
  <article class="card" data-id="${deal.id}">
    <div class="card-top">
      <span class="store">${esc(deal.store)}</span>
      <span class="${signalClass(deal)}">${signalLabel(deal)}</span>
    </div>
    <h3 class="card-title"><a href="#/deal/${deal.id}">${esc(deal.product)}</a></h3>
    <p class="card-cat">${esc(deal.category)}</p>
    <div class="prices">
      <span class="sale">${money(deal.sale)}</span>
      <span class="usual"><s>${money(deal.usual)}</s></span>
      <span class="off">−${pct}% · save ${money(savedAmount(deal))}</span>
    </div>
    <p class="evidence">${esc(deal.evidence)}</p>
    <p class="checked">Checked ${CHECKED_ON} · ${esc(deal.source)}</p>
    <a class="buy" href="${deal.link}" target="_blank" rel="noopener">View at ${esc(deal.store)} ↗</a>
  </article>`;
}

function renderList() {
  const filtered = sortDeals(
    filterDeals({ query: state.query, category: state.category, store: state.store, minDiscount: state.minDiscount }),
    state.sort,
  );
  const grid = $("#grid");
  const count = $("#result-count");
  if (filtered.length === 0) {
    grid.innerHTML = `<p class="empty">No deals match those filters. Try widening the discount or clearing the search.</p>`;
  } else {
    grid.innerHTML = filtered.map(dealCard).join("");
  }
  count.textContent = `${filtered.length} of ${DEALS.length} deals`;
}

function renderDetail(id) {
  const deal = findDeal(id);
  const view = $("#detail");
  if (!deal) {
    view.innerHTML = `<p class="empty">That deal is not on the list. <a href="#/">Back to all deals</a></p>`;
    return;
  }
  const pct = discountPct(deal);
  const others = sameProduct(deal);
  const compare = others.length
    ? `<section class="compare"><h2>Same product, other stores</h2><ul>${others
        .map(
          (o) =>
            `<li><strong>${esc(o.store)}</strong> — ${money(o.sale)} (${discountPct(o)}% off) <a href="${o.link}" target="_blank" rel="noopener">View ↗</a></li>`,
        )
        .join("")}</ul><p class="compare-note">The cheapest store for this product is highlighted in the list.</p></section>`
    : "";
  view.innerHTML = `
    <p class="back"><a href="#/">← All deals</a></p>
    <article class="detail-card">
      <div class="card-top">
        <span class="store">${esc(deal.store)}</span>
        <span class="${signalClass(deal)}">${signalLabel(deal)}</span>
      </div>
      <h2>${esc(deal.product)}</h2>
      <p class="card-cat">${esc(deal.category)}</p>
      <div class="prices big">
        <span class="sale">${money(deal.sale)}</span>
        <span class="usual"><s>${money(deal.usual)}</s></span>
        <span class="off">−${pct}% · save ${money(savedAmount(deal))}</span>
      </div>
      <h3>Is it really a deal?</h3>
      <p class="evidence">${esc(deal.evidence)}</p>
      <h3>What to know</h3>
      <p>${esc(deal.note)}</p>
      <p class="checked">Price checked ${CHECKED_ON}. Source: ${esc(deal.source)}. Prices move during Black Friday — confirm the price at checkout.</p>
      <a class="buy big" href="${deal.link}" target="_blank" rel="noopener">View at ${esc(deal.store)} ↗</a>
    </article>
    ${compare}`;
}

function renderRoute() {
  const hash = window.location.hash || "#/";
  const match = hash.match(/^#\/deal\/([\w-]+)$/);
  const listView = $("#list-view");
  const detailView = $("#detail-view");
  if (match) {
    listView.hidden = true;
    detailView.hidden = false;
    renderDetail(match[1]);
    window.scrollTo(0, 0);
  } else {
    detailView.hidden = true;
    listView.hidden = false;
    renderList();
  }
}

function buildFilters() {
  const catRow = $("#category-chips");
  catRow.innerHTML = CATEGORIES.map(
    (c) => `<button type="button" class="chip${c === state.category ? " active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`,
  ).join("");
  catRow.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    state.category = btn.dataset.cat;
    catRow.querySelectorAll(".chip").forEach((chip) => chip.classList.toggle("active", chip.dataset.cat === state.category));
    renderList();
  });

  const storeSel = $("#store-filter");
  storeSel.innerHTML = STORES.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
  storeSel.addEventListener("change", () => {
    state.store = storeSel.value;
    renderList();
  });

  const discSel = $("#discount-filter");
  discSel.addEventListener("change", () => {
    state.minDiscount = Number(discSel.value);
    renderList();
  });

  const sortSel = $("#sort");
  sortSel.addEventListener("change", () => {
    state.sort = sortSel.value;
    renderList();
  });

  $("#search").addEventListener("input", (e) => {
    state.query = e.target.value;
    renderList();
  });
}

function renderStats() {
  $("#stat-deals").textContent = DEALS.length;
  $("#stat-stores").textContent = new Set(DEALS.map((d) => d.store)).size;
  $("#stat-lows").textContent = countBySignal(DEALS, "new-low");
  $("#stat-saved").textContent = money(totalSavings(DEALS));
  $("#checked-line").textContent = `All ${DEALS.length} prices checked ${CHECKED_ON} at the stores named on each deal.`;
}

buildFilters();
renderStats();
window.addEventListener("hashchange", renderRoute);
renderRoute();
