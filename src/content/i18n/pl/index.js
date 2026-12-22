import common from "./common.js";
import editor from "./editor.js";
import themes from "./themes.js";
import setup from "./setup.js";
import products from "./products.js";
import orders from "./orders.js";
import shop from "./shop.js";
import account from "./account.js";

// One file per part of the dashboard. A text shared by two parts must read the same in both (a test checks it).
export const PL_AREAS = { common, editor, themes, setup, products, orders, shop, account };

export const PL_MESSAGES = Object.freeze(Object.assign({}, ...Object.values(PL_AREAS)));
