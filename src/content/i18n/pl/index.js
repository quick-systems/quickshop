import common from "./common.js";
import editor from "./editor.js";
import themes from "./themes.js";
import setup from "./setup.js";
import products from "./products.js";
import orders from "./orders.js";
import shop from "./shop.js";
import account from "./account.js";
import plans from "./plans.js";
import catalog from "./catalog.js";
import widgets from "./widgets.js";
import servers from "./servers.js";
import reports from "./reports.js";
import team from "./team.js";
import connect from "./connect.js";

// One file per part of the dashboard. A text shared by two parts must read the same in both (a test checks it).
export const PL_AREAS = { common, editor, themes, setup, products, orders, shop, account, plans, catalog, widgets, servers, reports, team, connect };

export const PL_MESSAGES = Object.freeze(Object.assign({}, ...Object.values(PL_AREAS)));

export default PL_MESSAGES;
