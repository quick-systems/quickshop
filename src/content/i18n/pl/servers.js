// Polish dashboard text for this area: English text (the key the code passes to t) to Polish.
const pl = {
  // Navigation
  "Servers": "Serwery",
  "Network": "Sieć",

  // Server health (components/dash/ServerStatus.js)
  "Online": "Online",
  "Quiet": "Bez odpowiedzi",
  "Offline": "Offline",
  "Not seen yet": "Jeszcze niewidziany",
  "Polled in the last 5 minutes.": "Odpytywał w ciągu ostatnich 5 minut.",
  "No poll for over 5 minutes. The server may be restarting or the plugin stopped.": "Brak odpytania od ponad 5 minut. Serwer może się restartować albo plugin się zatrzymał.",
  "No poll for over a day. The server is offline or the plugin is not running.": "Brak odpytania od ponad doby. Serwer jest wyłączony albo plugin nie działa.",
  "No plugin has polled for this address yet.": "Żaden plugin nie odpytał jeszcze dla tego adresu.",

  // Order states (lib/order-view.js)
  "Paid, waiting for the plugin to deliver. With deliverToOfflinePlayers: false an order waits until its buyer joins, which is not a failure.":
    "Opłacone, czeka na wydanie przez plugin. Przy deliverToOfflinePlayers: false zamówienie czeka, aż kupujący wejdzie na serwer, i nie jest to błąd.",
  "Failed": "Błąd",
  "The plugin reported an error. Fix the cause, then retry the delivery or mark the order delivered.": "Plugin zgłosił błąd. Usuń przyczynę, a potem ponów wydanie albo oznacz zamówienie jako wydane.",
  "Waiting for a server": "Czeka na serwer",
  "Paid. No server has picked the order up yet. It goes out the next time the plugin polls.":
    "Opłacone. Żaden serwer jeszcze nie pobrał zamówienia. Zostanie wysłane przy następnym odpytaniu pluginu.",
  "Waiting for the player": "Czeka na gracza",
  "A server has the order but has not delivered it yet. With deliverToOfflinePlayers: false the plugin waits until the buyer is online, so this is normal while they are away.":
    "Serwer ma zamówienie, ale jeszcze go nie wydał. Przy deliverToOfflinePlayers: false plugin czeka, aż kupujący będzie online, więc to normalne, gdy go nie ma.",
  "A command failed on the server, so the order is not delivered. It is not run again on its own: fix the cause (a wrong command is fixed in the product), then retry the delivery (all its commands run again, as its products have them now) or mark it delivered.":
    "Komenda nie powiodła się na serwerze, więc zamówienie nie jest wydane. Nie zostanie ponowione samo: usuń przyczynę (błędną komendę popraw w produkcie), a potem ponów wydanie (wszystkie jego komendy wykonają się ponownie, w obecnej wersji z produktów) albo oznacz je jako wydane.",

  // Order page: delivery
  "Paid, order created": "Opłacone, zamówienie utworzone",
  "Sent to {server}": "Wysłane do {server}",
  "Sent to a server without an address": "Wysłane do serwera bez adresu",
  "Delivered by the plugin on {server}": "Wydane przez plugin na {server}",
  "Delivered by the plugin": "Wydane przez plugin",
  "The plugin on {server} reported an error": "Plugin na {server} zgłosił błąd",
  "The plugin reported an error": "Plugin zgłosił błąd",
  "Delivery retried by you": "Ponowiłeś dostawę",
  "Delivery retried from the dashboard": "Dostawę ponowiono z panelu",
  "Marked as delivered by hand by you": "Oznaczone przez ciebie jako wydane ręcznie",
  "Marked as delivered by hand": "Oznaczone jako wydane ręcznie",
  "The buyer disputed the payment": "Kupujący zakwestionował płatność",
  "Stripe closed the dispute": "Stripe zamknął spór",
  "Refunded to the buyer": "Zwrócone kupującemu",
  "Could not retry the delivery": "Nie udało się ponowić dostawy",
  "Could not remove the server": "Nie udało się usunąć serwera",
  "Server removed": "Serwer usunięty",
  "If its plugin polls again, it shows up here again.": "Jeśli jego plugin znowu się połączy, serwer wróci na listę.",
  "Remove {server} from the list?": "Usunąć {server} z listy?",
  "Its plugin has not polled for a while. This clears its heartbeat; the address stays listed while a mode uses it. Modes and orders do not change.":
    "Jego plugin od dłuższego czasu się nie łączył. To usuwa jego ostatni sygnał; adres zostaje na liście, dopóki używa go jakiś tryb. Tryby i zamówienia się nie zmieniają.",
  "Its plugin has not polled for a while. This removes it from the list. Modes and orders do not change, and if the plugin polls again, the server shows up again.":
    "Jego plugin od dłuższego czasu się nie łączył. To usuwa serwer z listy. Tryby i zamówienia się nie zmieniają, a jeśli plugin znowu się połączy, serwer wróci na listę.",
  "Unknown server": "Nieznany serwer",
  "This server is not on the list any more. Reload the page.": "Tego serwera nie ma już na liście. Odśwież stronę.",
  "This server's plugin polled in the last 5 minutes. Stop it or set its serverInternalIp, then remove it.":
    "Plugin tego serwera łączył się w ciągu ostatnich 5 minut. Zatrzymaj go albo ustaw jego serverInternalIp, a potem usuń serwer.",
  "Delivery queued again": "Dostawa ponownie w kolejce",
  "Delivery queued with the new commands": "Dostawa w kolejce z nowymi komendami",
  "The order now runs the commands its products have today. The plugin picks it up on its next poll.":
    "Zamówienie wykona teraz komendy, które mają dziś jego produkty. Plugin pobierze je przy następnym odpytaniu.",
  "This order is older than the item list quickshop keeps, so it runs the commands it was bought with. If they are wrong, run the right ones yourself and mark the order delivered.":
    "To zamówienie jest starsze niż lista pozycji, którą zapisuje quickshop, więc wykona komendy z chwili zakupu. Jeśli są błędne, wykonaj poprawne samodzielnie i oznacz zamówienie jako wydane.",
  "A product or option of this order no longer exists, so it runs the commands it was bought with. If they are wrong, run the right ones yourself and mark the order delivered.":
    "Produkt lub opcja z tego zamówienia już nie istnieje, więc wykona ono komendy z chwili zakupu. Jeśli są błędne, wykonaj poprawne samodzielnie i oznacz zamówienie jako wydane.",
  "Its products have no commands now, so it runs the commands it was bought with. If they are wrong, run the right ones yourself and mark the order delivered.":
    "Jego produkty nie mają teraz żadnych komend, więc wykona komendy z chwili zakupu. Jeśli są błędne, wykonaj poprawne samodzielnie i oznacz zamówienie jako wydane.",
  "Part of this order is already delivered and the rest no longer matches its products, so it runs the commands it was bought with. If they are wrong, run the right ones yourself and mark the order delivered.":
    "Część tego zamówienia jest już wydana, a reszta nie pasuje już do jego produktów, więc wykona komendy z chwili zakupu. Jeśli są błędne, wykonaj poprawne samodzielnie i oznacz zamówienie jako wydane.",
  "This order is already delivered.": "To zamówienie jest już wydane.",
  "The plugin picks the order up on its next poll.": "Plugin pobierze zamówienie przy następnym odpytaniu.",
  "DELIVERY STATUS": "STATUS DOSTAWY",
  "Retry delivery": "Ponów dostawę",
  "LAST ERROR": "OSTATNI BŁĄD",
  "Waiting for the buyer to join is not a failure. The plugin delivers at once by default; with deliverToOfflinePlayers: false in its config it keeps the order until the buyer is online. {link}":
    "Czekanie, aż kupujący wejdzie na serwer, nie jest błędem. Domyślnie plugin wydaje od razu; przy deliverToOfflinePlayers: false w konfiguracji trzyma zamówienie, aż kupujący będzie online. {link}",
  "How delivery works": "Jak działa dostawa",
  "TIMES SENT": "WYSŁANO RAZY",
  "LAST SENT": "OSTATNIO WYSŁANE",
  "SERVER {number}": "SERWER {number}",
  "ROUTES TO": "TRAFIA DO",
  "Any server of this shop": "Dowolny serwer tego sklepu",
  "last heartbeat {ago}": "ostatni sygnał {ago}",
  "no heartbeat yet": "brak sygnału",
  "HISTORY": "HISTORIA",
  "See this shop's servers": "Zobacz serwery sklepu",

  // Servers page
  "SERVERS": "SERWERY",
  "No address": "Bez adresu",
  "Last heartbeat {ago}": "Ostatni sygnał {ago}",
  "No plugin with serverInternalIp: {address} has polled yet.": "Żaden plugin z serverInternalIp: {address} jeszcze nie odpytał.",
  "A plugin without serverInternalIp. It delivers orders of every mode without an address.":
    "Plugin bez serverInternalIp. Wydaje zamówienia wszystkich trybów bez adresu.",
  "PLAYERS": "GRACZE",
  "not reported": "brak danych",
  "PLATFORM": "PLATFORMA",
  "FIRST SEEN": "PIERWSZY RAZ",
  "MODES ROUTED HERE": "TRYBY KIEROWANE TUTAJ",
  "No mode uses this address. Orders only come here if a mode does.": "Żaden tryb nie używa tego adresu. Zamówienia trafią tu dopiero, gdy jakiś tryb go użyje.",
  "Products without a mode, and modes without an address.": "Produkty bez trybu i tryby bez adresu.",
  "Every game server this shop delivers to: its modes, whether its plugin is polling, and the deliveries waiting for it. A server shows up here once its plugin polls.":
    "Każdy serwer gry, na który ten sklep wydaje: jego tryby, czy plugin odpytuje i dostawy, które na niego czekają. Serwer pojawia się tu, gdy jego plugin odpyta.",
  "Servers could not be loaded": "Nie udało się wczytać serwerów",
  "This shop does not exist, or it belongs to another account.": "Ten sklep nie istnieje albo należy do innego konta.",
  "{used} of {max} servers in your plan": "{used} z {max} serwerów w twoim planie",
  "CONNECT A SERVER": "PODŁĄCZ SERWER",
  "No plugin has polled for this shop yet": "Żaden plugin nie odpytał jeszcze dla tego sklepu",
  "Install the quickshop plugin on your server (Spigot, Paper, Folia or Velocity).": "Zainstaluj plugin quickshop na serwerze (Spigot, Paper, Folia lub Velocity).",
  "Put this shop's ID and an API key in plugins/quickshop/config.yml. On a network, set serverInternalIp to the address of the mode it serves.":
    "Wpisz ID tego sklepu i klucz API w plugins/quickshop/config.yml. W sieci ustaw serverInternalIp na adres trybu, który obsługuje serwer.",
  "Run /quickshop reload, then /quickshop test. The server appears here within a minute.": "Uruchom /quickshop reload, a potem /quickshop test. Serwer pojawi się tu w ciągu minuty.",
  "Create an API key": "Utwórz klucz API",
  "Plugin guide": "Poradnik pluginu",
  "No servers yet": "Brak serwerów",
  "The plugin is connected, but no mode has an address. One server for the whole shop needs nothing more.":
    "Plugin jest połączony, ale żaden tryb nie ma adresu. Jeden serwer dla całego sklepu nie potrzebuje niczego więcej.",
  "WAITING FOR ANY SERVER": "CZEKA NA DOWOLNY SERWER",
  "Orders without a server address go to any plugin of this shop, but none without serverInternalIp has polled. {pending} waiting, {failed} failed.":
    "Zamówienia bez adresu serwera trafiają do dowolnego pluginu tego sklepu, ale żaden bez serverInternalIp nie odpytał. Oczekuje: {pending}, z błędem: {failed}.",
  "Modes without an address, delivered by any server: {modes}": "Tryby bez adresu, wydawane przez dowolny serwer: {modes}",
  "Plugin setup and API keys": "Konfiguracja pluginu i klucze API",
  "{count} waiting": { one: "{count} oczekuje", few: "{count} oczekują", many: "{count} oczekuje", other: "{count} oczekuje" },
  "{count} failed": { one: "{count} z błędem", few: "{count} z błędem", many: "{count} z błędem", other: "{count} z błędem" },

  // Settings page, connection section
  "See every server and its last heartbeat": "Zobacz wszystkie serwery i ich ostatni sygnał",

  // Network overview
  "NETWORK": "SIEĆ",
  "Network overview": "Przegląd sieci",
  "All your stores side by side: sales over the last {days} days, deliveries that need a look, and whether each store's servers are polling.":
    "Wszystkie twoje sklepy obok siebie: sprzedaż z ostatnich {days} dni, dostawy wymagające uwagi i to, czy serwery każdego sklepu odpytują.",
  "Plugin last seen {ago}": "Plugin ostatnio widziany {ago}",
  "All done": "Wszystko wydane",
  "None seen": "Brak",
  "{count} online": "{count} online",
  "{count} not polling": "{count} bez odpowiedzi",
  "{count} offline": "{count} offline",
  "Open {name}": "Otwórz {name}",
  "The overview could not be loaded": "Nie udało się wczytać przeglądu",
  "No stores yet": "Brak sklepów",
  "Stores you own show up here.": "Tutaj pojawiają się sklepy, których jesteś właścicielem.",
  "Create a store": "Utwórz sklep",
  "REVENUE": "PRZYCHÓD",
  "REVENUE, {days} DAYS": "PRZYCHÓD, {days} DNI",
  "ORDERS, {days} DAYS": "ZAMÓWIENIA, {days} DNI",
  "DELIVERIES": "DOSTAWY",
  "Waiting for the plugin": "Czeka na plugin",
  "SERVERS ONLINE": "SERWERY ONLINE",
  "Revenue counts paid orders that were not refunded. Each store keeps its own currency.":
    "Przychód obejmuje opłacone zamówienia bez zwrotów. Każdy sklep ma własną walutę.",
  "All stores": "Wszystkie sklepy",
  "{count} store": { one: "{count} sklep", few: "{count} sklepy", many: "{count} sklepów", other: "{count} sklepu" },
};

export default pl;
