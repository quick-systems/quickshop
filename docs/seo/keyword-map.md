# quickshop marketing keyword map

Researched on 2026-12-22. One target page per intent; no two pages compete for the same query.

## Method and limits

- Queries were run through a web search API (a US engine, not Google) and the visible first-page domains were recorded.
  This approximates Google page 1; it is not a SERP export. Polish results are the least reliable: re-check them on google.pl
  in a private window before acting on them.
- No search volume or "People also ask" data was available. Intent was judged from what ranks.
- Competitor facts used on /compare/tebex come only from Tebex's own pages, fetched on 2026-12-22 (sources below).

## Decisions

- **Primary English head term: "minecraft server store".** It has clear builder intent (PayNow, MineStore, Tebex host guides rank).
- **"minecraft webstore" is avoided as a primary target**: it returns Mojang's own store and Marketplace coverage. The homepage
  keeps "webstore" wording in its title today; see "Homepage" below.
- **"minecraft shop plugin" is not targeted**: page 1 is in-game chest and GUI shop plugins (EconomyShopGUI, ShopGUI+, QuickShop).
  A page there would mislead. The delivery plugin has its own feature page instead.
- **Server-type modifiers (skyblock, prison, bedwars, factions) have player intent** (find a server, in-game shop NPCs), not
  builder intent. No doorway page per server type: one section on /minecraft-server-store and one guide on networks cover them.
- **"tebex alternative" / "tebex vs craftingstore" are high value.** Tebex facts could be verified on official pages, so there
  is a dated, sourced /compare/tebex. CraftingStore's site blocked automated reads and its pricing could not be verified,
  so there is no /compare/craftingstore: /migrate covers moving from both.
- **Polish head term: "itemshop na serwer"** (VIshop.pl, yShop.pl, SpaceIS.pl visible). The Polish landing page uses
  "itemshop" in the title, the URL (/pl/itemshop-minecraft) and the H1 eyebrow.

## English

| Keyword | Intent | Visible competition | Target page |
|---|---|---|---|
| minecraft server store | commercial | paynow.gg, minestorecms.com, *.tebex.io stores, host setup guides (wisehosting, nodecraft, xgamingserver) | /minecraft-server-store |
| minecraft server shop | mixed (half in-game shops) | ggservers blog, sportskeeda, builtbybit, MinecraftMarket | /minecraft-server-store (secondary) |
| minecraft server webstore | commercial | Tebex host guides | /minecraft-server-store (secondary), homepage |
| minecraft webstore | navigational (Mojang) | minecraft.net/store, xbox.com, Marketplace coverage | not targeted |
| minecraft donation store | commercial | tip4serv, minestorecms, CraftingStore, MinecraftMarket, *.tebex.io, hosting "EULA-friendly perks" posts | /minecraft-donation-store |
| minecraft eula monetization / what can servers sell | informational | pcgamer, gamespot, minecraft.net EULA, hosting glossaries | /minecraft-donation-store, /blog/how-to-price-minecraft-ranks |
| sell ranks minecraft server / how to sell ranks on minecraft server | informational to commercial | zap-hosting EULA article, paynow, apexminecrafthosting, ggservers, curseforge rank plugins | /blog/sell-minecraft-ranks-with-automatic-delivery |
| how to make a minecraft server store | informational (content gap: results are about making a server) | hp, godaddy, hostinger | /blog/how-to-create-a-minecraft-server-store |
| minecraft server monetization | informational | godaddy, shockbyte KB, pcgamer, minecraft.net guidelines article | /blog/how-to-price-minecraft-ranks, /minecraft-donation-store |
| minecraft store stripe / stripe minecraft payments | low demand, off-target SERP | stripe.com gaming page | /features/stripe-payments |
| minecraft store custom domain | off-target SERP (server IP domains) | shockbyte, logicservers, minehut | /features/custom-domains, /blog/minecraft-store-custom-domain |
| minecraft shop plugin | in-game plugins | modrinth, curseforge, builtbybit | not targeted |
| minecraft store plugin / webstore delivery plugin spigot paper velocity | commercial (long tail) | Tebex, CraftingStore plugin listings | /features/minecraft-plugin |
| tebex alternative | commercial (comparison) | alternativeto, leaderos.net, builtbybit thread, FiveM sites | /compare/tebex, /migrate |
| tebex vs craftingstore | commercial | builtbybit threads, alternativeto, leaderos | /compare/tebex (quickshop vs Tebex only) |
| craftingstore alternative | commercial, low competition | alternativeto, leaderos | /migrate |
| move from tebex / import tebex packages | commercial | none specific | /migrate |
| minecraft network store / bungeecord velocity store | long tail | Tebex docs | /blog/sell-on-a-bungeecord-or-velocity-network |
| skyblock / prison / bedwars / factions server store | player intent | server lists, sportskeeda | section on /minecraft-server-store; no separate pages |
| minecraft store pricing / tebex fees | commercial | tebex.io/pricing | /pricing |

## Polish

| Keyword | Intent | Visible competition | Target page |
|---|---|---|---|
| itemshop na serwer | commercial | VIshop.pl, yShop.pl (IceHost), SpaceIS.pl, ShopMC | /pl/itemshop-minecraft |
| sklep serwera minecraft | mixed | zap-hosting.com/pl (EULA), minecraft.net/pl-pl, disboard | /pl/itemshop-minecraft |
| sklep minecraft na serwer / sklep do serwera minecraft | mixed | zap-hosting PL, disboard | /pl/itemshop-minecraft |
| itemshop minecraft | commercial (PL usage: real-money shop) | uncertain without google.pl | /pl/itemshop-minecraft |
| jak zrobić sklep na serwer minecraft | informational (tutorial gap) | mineguard.pro/pl, zap-hosting PL, shockbyte PL | /pl/jak-zrobic-itemshop-minecraft and /docs?lang=pl |
| sprzedaż rang minecraft | mixed (account marketplaces add noise) | zap-hosting PL, playerauctions | /pl/itemshop-minecraft ("Zasady Mojang") |
| cennik itemshop / prowizja sklep minecraft | commercial | builders' own pricing pages | /pl/cennik |
| alternatywa dla tebex | commercial, open gap | alternativeto, fivemx, leaderos | not yet: candidate for a Polish /pl/porownanie/tebex once the English one is reviewed |

Unverified: LiveServer and MCShop did not appear in any result. VIshop/yShop free-store payouts landing in an IceHost wallet
appeared only on a third-party mirror; do not use it in copy without checking vishop.pl or icehost.pl.

## Page list

| Page | Lang | Primary keyword | Translation |
|---|---|---|---|
| /minecraft-server-store | en | minecraft server store | /pl/itemshop-minecraft |
| /minecraft-donation-store | en | minecraft donation store | none |
| /features | en | quickshop features (hub) | none |
| /features/custom-domains | en | minecraft store custom domain | none |
| /features/stripe-payments | en | stripe payments minecraft store | none |
| /features/minecraft-plugin | en | minecraft store plugin spigot paper velocity | none |
| /pricing | en | quickshop pricing, minecraft store fees | /pl/cennik |
| /migrate | en | move from tebex / craftingstore alternative | none |
| /compare/tebex | en | tebex alternative, quickshop vs tebex | none |
| /blog | en | minecraft server store guides (hub) | none |
| /blog/how-to-create-a-minecraft-server-store | en | how to make a minecraft server store | /pl/jak-zrobic-itemshop-minecraft |
| /blog/sell-minecraft-ranks-with-automatic-delivery | en | how to sell ranks on minecraft server | none |
| /blog/connect-stripe-to-your-minecraft-store | en | minecraft store stripe | none |
| /blog/minecraft-store-custom-domain | en | minecraft store custom domain | none |
| /blog/how-to-price-minecraft-ranks | en | minecraft server monetization, rank prices | none |
| /blog/sell-on-a-bungeecord-or-velocity-network | en | minecraft network store, skyblock/bedwars network | none |
| /pl/itemshop-minecraft | pl | itemshop na serwer, sklep serwera minecraft | /minecraft-server-store |
| /pl/cennik | pl | cennik sklepu minecraft | /pricing |
| /pl/jak-zrobic-itemshop-minecraft | pl | jak zrobić itemshop minecraft | /blog/how-to-create-a-minecraft-server-store |

## Homepage

The homepage title uses "the Minecraft webstore that pays you directly". Since "minecraft webstore" is Mojang's navigational
term, consider "quickshop - Minecraft server store that pays you directly" when the homepage copy is next edited
(src/app/page.js META, owned by the homepage language work). The homepage now carries Organization, WebSite and
SoftwareApplication JSON-LD.

## Sources

- Tebex pricing and merchant of record: https://www.tebex.io/pricing (fetched 2026-12-22)
- Tebex payment methods: https://docs.tebex.io/creators/pricing-and-plans/tebex-platform-fee (fetched 2026-12-22)
- Tebex settlement and withdrawals: https://docs.tebex.io/creators/tebex-checkout/fund-withdrawals-and-transfers (fetched 2026-12-22)
- Minecraft Usage Guidelines: https://www.minecraft.net/en-us/usage-guidelines (fetched 2026-12-22)
- CraftingStore fee statement (archived, 2024-03-15, not used in copy): https://help.craftingstore.net/general/does-craftingstore-take-a-cut-off-my-money/
