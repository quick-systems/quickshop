"use client";

import { useSyncExternalStore } from "react";

// The homepage demo cart, shared by the product shelf and the checkout simulation.
// It lives in this tab only: nothing is stored or sent anywhere. It starts with one
// product, the same on the server and in the browser, so the simulation opens ready to pay.

const INITIAL = Object.freeze([Object.freeze({ id: "prod_mvp", qty: 1 })]);
let lines = INITIAL;
const listeners = new Set();

function emit(next) {
  lines = next;
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const demoCart = {
  add(product) {
    const line = lines.find((item) => item.id === product.id);
    const limit = product.maxPerOrder ?? 99;
    if (line) {
      if (line.qty >= limit) return false;
      emit(lines.map((item) => (item.id === product.id ? { ...item, qty: item.qty + 1 } : item)));
    } else {
      emit([...lines, { id: product.id, qty: 1 }]);
    }
    return true;
  },
  remove(id) {
    emit(lines.filter((item) => item.id !== id));
  },
  clear() {
    emit([]);
  },
  /** Puts back the lines of an earlier order, for "run it again". */
  restore(previous) {
    emit(previous.map((line) => ({ id: line.id, qty: line.qty })));
  },
};

export function useDemoCart() {
  return useSyncExternalStore(subscribe, () => lines, () => INITIAL);
}

/** Cart lines joined with their products, and the total. */
export function cartView(cart, products) {
  const rows = cart
    .map((line) => {
      const product = products.find((item) => item.id === line.id);
      return product ? { ...product, qty: line.qty, lineTotal: product.price * line.qty } : null;
    })
    .filter(Boolean);
  const total = rows.reduce((sum, row) => sum + row.lineTotal, 0);
  return { rows, total, count: rows.reduce((sum, row) => sum + row.qty, 0) };
}
