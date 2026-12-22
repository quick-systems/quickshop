import { faArrowsRotate, faCodeBranch, faRoute, faUserClock } from "@fortawesome/free-solid-svg-icons";

import { PluginDemo } from "@/components/marketing/HomeSections";
import { CardGrid, Code, Cta, Faq, Hero, MarketingShell, Related, Section, Steps, Table } from "@/components/marketing/parts";
import { PLUGIN_GITHUB, PLUGIN_RELEASES } from "@/content/marketing/facts";
import { marketingPage } from "@/content/marketing/pages";
import { marketingMetadata } from "@/lib/marketing-seo";

const PAGE = marketingPage("minecraft-plugin");

export const metadata = marketingMetadata(PAGE);

const PLATFORMS = [
  ["Spigot and Paper, and their forks", "Minecraft 1.8.8 and newer", "Every server that delivers orders"],
  ["Folia", "1.20.1 and newer", "Every server that delivers orders; uses Folia's schedulers on its own"],
  ["Velocity", "Velocity 3.4 API, Java 17", "Optional, on the proxy, for proxy commands"],
  ["BungeeCord and Waterfall", "No proxy plugin", "Install it on every backend instead"],
];

const RELIABLE = [
  { icon: faArrowsRotate, title: "Claimed exactly once", text: "Each claim carries a token saved in a delivery journal first. A lost answer is retried with the same token, and another server is told the order was already delivered." },
  { icon: faUserClock, title: "Offline buyers handled", text: "Deliver right away (the default) or keep an order waiting until the buyer is online, per server with deliverToOfflinePlayers." },
  { icon: faRoute, title: "Routed on networks", text: "With server modes, each backend runs only the orders routed to it. A Velocity proxy can run proxy commands of its own." },
  { icon: faCodeBranch, title: "Open source on GitHub", text: "Built for Java 8 so it loads on old and new servers. An optional update check verifies new releases before downloading them." },
];

const COMMANDS = [
  ["/quickshop test", "Checks that shopId and apiKey are a valid pair", "quickshop.test (operators)"],
  ["/quickshop reload", "Reads config.yml again", "quickshop.reload (operators)"],
  ["/quickshopv test, reload", "The same on a Velocity proxy", "the same permissions"],
];

const FAQ = [
  { q: "Is the plugin free?", a: `Yes, on every plan. Download it from the shop page or from the [GitHub releases](${PLUGIN_RELEASES}).` },
  { q: "Does it open a port or need a web server?", a: "No. The plugin polls quickshop over HTTPS every few seconds (checkIntervalSeconds, 5 by default, minimum 3) and claims paid orders. There is no address to configure." },
  { q: "What if my server is offline when someone buys?", a: "The order waits on quickshop and is delivered the next time the plugin polls." },
  { q: "Does it work with Bedrock players?", a: "Only Minecraft Java Edition is supported. The store accepts Java usernames: 3 to 16 letters, digits or underscores." },
  { q: "Which plugins can it give rewards from?", a: "Any plugin with a console command. The product editor has presets for LuckPerms, EssentialsX, ExcellentCrates and vanilla commands. [Sell ranks with LuckPerms](/blog/sell-minecraft-ranks-with-automatic-delivery)." },
];

export default function MinecraftPluginPage() {
  return (
    <MarketingShell page={PAGE}>
      <Hero
        eyebrow="Minecraft plugin"
        title="One plugin delivers"
        accent="every purchase in game."
        sub="Drop one jar into plugins, paste your shop ID and API key, and paid orders run their console commands within seconds, on a single server or a whole network."
        primary={{ label: "Start for free" }}
        secondary={{ label: "View on GitHub", href: PLUGIN_GITHUB }}
      />

      <PluginDemo lang="en" />

      <Section id="platforms" band eyebrow="Platforms" title="Spigot, Paper, Folia and Velocity in one jar.">
        <Table caption="Supported platforms" columns={["Platform", "Versions", "Where it goes"]} rows={PLATFORMS} />
      </Section>

      <Section id="install" eyebrow="Install" title="Connected in five minutes.">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <Steps
            items={[
              "Drop the jar into plugins and start the server once, so it writes plugins/quickshop/config.yml.",
              "Create an API key on the shop's Settings page (shown once) and copy the shop ID.",
              "Paste both into config.yml, then run /quickshop reload.",
              "Run /quickshop test. \"Connected to the API successfully.\" means you are done.",
            ]}
          />
          <div className="flex flex-col gap-4">
            <Code label="plugins/quickshop/config.yml" text={"shopId: 'shop_...'\napiKey: '<the key you copied>'\n# networks only: this backend's server mode address\nserverInternalIp: ''\ncheckIntervalSeconds: 5\ndeliverToOfflinePlayers: true"} />
            <Table caption="Plugin commands" columns={["Command", "What it does", "Permission"]} rows={COMMANDS} />
          </div>
        </div>
      </Section>

      <Section id="reliable" band eyebrow="Delivery" title="Built so a paid order is never lost or doubled.">
        <CardGrid items={RELIABLE} columns="sm:grid-cols-2" />
      </Section>

      <Faq title="Plugin questions" items={FAQ} />

      <Related
        items={[
          { href: "/blog/sell-on-a-bungeecord-or-velocity-network", label: "Selling on a network", text: "Server modes and proxy commands." },
          { href: "/blog/sell-minecraft-ranks-with-automatic-delivery", label: "Selling ranks", text: "LuckPerms commands and variables." },
          { href: "/docs#plugin-config", label: "Docs: configuration", text: "Every config.yml option." },
          { href: "/features", label: "All features", text: "Everything a store includes." },
        ]}
      />

      <Cta title="Deliver your first order" accent="today." sub="Free to open. No card needed." primary={{ label: "Start for free" }} secondary={{ label: "Install guide", href: "/docs#install-plugin" }} />
    </MarketingShell>
  );
}
