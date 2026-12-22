import { msg } from "@/lib/msg";

export const MAX_IMPORT_PACKAGES = 60;

export const IMPORT_SOURCES = Object.freeze({
  tebex: Object.freeze({
    id: "tebex",
    label: "Tebex",
    mark: "T",
    keyLabel: msg("Public token"),
    keyPlaceholder: "abcd-1234567890abcdef",
    keyHelp: msg("In the Tebex creator panel, open Developers, then API keys, and copy the Public token."),
  }),
  craftingstore: Object.freeze({
    id: "craftingstore",
    label: "CraftingStore",
    mark: "CS",
    keyLabel: msg("Server token"),
    keyPlaceholder: msg("Your CraftingStore server token"),
    keyHelp: msg("In the CraftingStore dashboard, open Servers and copy the token of one of your servers."),
  }),
});

export const IMPORT_SOURCE_IDS = Object.keys(IMPORT_SOURCES);
