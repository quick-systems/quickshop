# Ethical link building for quickshop

Goal: earned, relevant links from places Minecraft server owners already use. No paid links, no link exchanges,
no private blog networks, no automated forum or comment posting, no fake reviews. Every listing below must describe
quickshop accurately (fees and prices from src/lib/plans.js, features from the docs) and must disclose that the
poster runs quickshop.

## 1. The plugin (highest value, real users)

The delivery plugin's code is public under PolyForm Noncommercial 1.0.0, and every server may run it with quickshop:
https://github.com/quick-systems/minecraft-plugin. It is not open source, so no listing may call it that.
It runs on Spigot and Paper 1.8.8+, Folia 1.20.1+ and Velocity (Velocity 3.4 API, Java 17).

| Where | What to publish | Link back to | Notes |
|---|---|---|---|
| SpigotMC Resources (spigotmc.org/resources) | Free resource "quickshop: webstore delivery" with the jar, supported versions, install steps, config table | /features/minecraft-plugin and /minecraft-server-store | Spigot requires the resource to be usable; link the store sign-up in the description, not as a paywall. Keep the update thread current with each GitHub release. |
| Hangar (hangar.papermc.io) | Paper, Folia and Velocity platforms in one project | /features/minecraft-plugin | Hangar supports multi-platform jars. Upload the same verified jar as the GitHub release. |
| Modrinth (modrinth.com/plugins) | Plugin project with Paper, Spigot, Folia and Velocity loaders | /features/minecraft-plugin | Modrinth allows source links and a website link; add the GitHub repo as the source. |
| CurseForge Bukkit Plugins (dev.bukkit.org) | Optional, lower priority | /features/minecraft-plugin | Older audience; only if it costs no maintenance beyond copying release notes. |
| BuiltByBit (builtbybit.com) free resource | Optional | /features/minecraft-plugin | Read their rules on self-promotion of services first. |
| GitHub repository | README badges and a "Get a store" link, topics: minecraft, spigot, paper, velocity, folia, webstore, stripe | /minecraft-server-store | Add a short "How it works" section linking /blog/sell-minecraft-ranks-with-automatic-delivery. |

Keep the version table on every listing in sync with the docs (src/content/docs.js, "Supported platforms").

## 2. GitHub

- quick-systems organisation profile README: one line about quickshop with a link to the homepage.
- quickshop-themes repository (public, accepts theme pull requests): link /features and the theme docs (/docs#theme-editor)
  from its README. Theme authors are credited by name on the store, which gives them a reason to link their theme.
- Awesome lists: open a pull request only where quickshop genuinely fits the list's scope (for example lists of Paper or
  Velocity plugins). One PR per list, accept a rejection.

## 3. Communities of server owners

Participate as the developer, answer the question asked, and link a guide only when it answers it.

- r/admincraft (Reddit): answer questions about selling ranks within the EULA, Stripe payouts, networks and delivery.
  Link /minecraft-donation-store or a blog guide when it is the best answer. Follow the subreddit's self-promotion rules.
- SpigotMC and PaperMC forums / Discord: support threads for the plugin itself.
- Polish communities: forum and Discord groups of Polish server owners (for example the communities around Polish hosting
  providers). The Polish landing page /pl/itemshop-minecraft and the Polish docs (/docs?lang=pl) are the links to use.
- Hosting knowledge bases: many hosts publish "how to set up a webstore" articles (today mostly about Tebex). Offer a
  factual guide for their KB about installing the quickshop plugin. They decide whether to publish it.

## 4. Directories and listings

| Directory | Category | Notes |
|---|---|---|
| AlternativeTo (alternativeto.net) | Add quickshop as an alternative to Tebex and CraftingStore | Fill in only true facts; no self-written reviews. |
| Product Hunt | Launch once, when a release is worth showing | One launch, no vote solicitation. |
| SaaS directories that cover game-server tools | Only curated ones with real editorial review | Skip directories that sell links. |
| Stripe Partner directory | Only if quickshop becomes eligible under Stripe's programme | Do not claim partnership before it is granted. |

## 5. Content others can cite

- /compare/tebex is neutral and sourced. Keep it dated and re-check the Tebex facts every quarter; an accurate comparison is
  what gets linked from forum threads asking "Tebex alternative?".
- /minecraft-donation-store summarises Mojang's guidelines and links the official text. Hosting blogs that explain
  "what can I sell" are natural places for a citation.
- Blog guides with exact commands (LuckPerms, server modes, DNS records) are what Reddit and Discord answers link to.

## 6. What not to do

- No buying links, guest posts on link farms, or "SEO packages".
- No posting the same promotional message in many communities.
- No keyword-stuffed anchor text requests; let people link with the words they choose.
- No fake accounts, sock puppets or incentivised reviews (this also breaks Mojang's and most platforms' rules).

## 7. Tracking

- Google Search Console, Links report: top linking sites and pages, monthly.
- Bing Webmaster Tools, Backlinks: same.
- Keep a short log (date, where, URL, status) in this folder if links are requested by hand.
