// Polish dashboard text for this area: English text (the key the code passes to t) to Polish.
// The "connect your server" guide (app/app/shop/[id]/servers/connect) and the setup nudges that lead to it.
const pl = {
  // Guide header and the live connection state
  "Connect your Minecraft server": "Podłącz swój serwer Minecraft",
  "Your store takes payments, but the items are handed out by a small plugin on your server. Four steps, about five minutes. Nothing is delivered until it is done.":
    "Sklep przyjmuje płatności, ale przedmioty wydaje mały plugin na Twoim serwerze. Cztery kroki, około pięciu minut. Dopóki tego nie zrobisz, nic nie zostanie wydane.",
  "Your store": "Twój sklep",
  "Your server": "Twój serwer",
  "Waiting for your server": "Czekam na Twój serwer",
  "Follow the steps below. This page notices your server by itself, a few seconds after it connects.":
    "Wykonaj kroki poniżej. Ta strona sama zauważy Twój serwer kilka sekund po połączeniu.",
  "Stopped listening for now": "Na razie przestałem nasłuchiwać",
  "Nothing has connected in a while, so this page stopped asking. Finish the steps, then check again.":
    "Od dłuższego czasu nic się nie połączyło, więc strona przestała pytać. Dokończ kroki i sprawdź ponownie.",
  "Your server is connected": "Twój serwer jest podłączony",
  "Paid orders now reach your server by themselves.": "Opłacone zamówienia trafiają teraz same na Twój serwer.",
  "Paid orders now reach your server by themselves, even while you are offline.":
    "Opłacone zamówienia trafiają teraz same na Twój serwer, nawet gdy jesteś offline.",
  "Your server was connected before": "Twój serwer był już podłączony",
  "It was last seen {ago}. Start the server again, or go through the steps once more.":
    "Ostatnio widziany {ago}. Uruchom serwer ponownie albo przejdź kroki jeszcze raz.",
  "This page could not be loaded": "Nie udało się wczytać tej strony",
  "{count} OF {total} DONE": "GOTOWE: {count} Z {total}",
  "Back to the shop": "Wróć do sklepu",
  "Try a delivery without paying": "Sprawdź wydanie bez płacenia",
  "Make a voucher for one of your products and redeem it on your store with your own nickname. The plugin hands it out like a paid order.":
    "Utwórz voucher na jeden ze swoich produktów i zrealizuj go w sklepie na własny nick. Plugin wyda go jak opłacone zamówienie.",
  "Steps to connect your server": "Kroki podłączenia serwera",
  "Step {number}:": "Krok {number}:",
  "Next": "Teraz",

  // Step 1: download
  "Download the plugin": "Pobierz plugin",
  "One jar for Spigot and Paper 1.8.8 or newer, Folia 1.20.1 or newer, and Velocity. Put it in the plugins folder and start the server once, so it writes its config.":
    "Jeden plik jar na Spigota i Papera 1.8.8 lub nowsze, Folię 1.20.1 lub nowszą oraz Velocity. Wrzuć go do folderu plugins i uruchom serwer raz, żeby zapisał swoją konfigurację.",
  "your-server": "twoj-serwer",
  "drop it here": "wrzuć tutaj",
  "appears after the first start": "pojawi się po pierwszym uruchomieniu",
  "I already have it": "Już go mam",

  // Step 2: key
  "The key lets your server collect the orders of this shop, and works only for it. It is shown in full once, so keep this page open until the config is saved.":
    "Klucz pozwala serwerowi odbierać zamówienia tego sklepu i działa tylko dla niego. Pełny klucz widać tylko raz, więc nie zamykaj tej strony, dopóki nie zapiszesz konfiguracji.",
  "Your new key. It is already filled in below.": "Twój nowy klucz. Jest już wpisany poniżej.",
  "This shop already has a key. Keys are hidden once created, so if yours is not at hand, create a new one.":
    "Ten sklep ma już klucz. Klucze są ukrywane po utworzeniu, więc jeśli nie masz swojego pod ręką, utwórz nowy.",
  "Create a new key": "Utwórz nowy klucz",
  "Manage keys": "Zarządzaj kluczami",
  "It is already in the config below. Copy the config in the next step.": "Jest już w konfiguracji poniżej. Skopiuj ją w następnym kroku.",

  // Step 3: config
  "Paste it into the config": "Wklej to do konfiguracji",
  "Open {path} on your server and replace these two lines. Leave the rest as it is.":
    "Otwórz {path} na serwerze i podmień te dwie linie. Resztę zostaw bez zmian.",
  "Put your key in place of {placeholder}, or create one in step 2 and it is filled in here.":
    "Wpisz swój klucz w miejsce {placeholder} albo utwórz go w kroku 2, a pojawi się tutaj sam.",
  "Paste it into {path} on your server.": "Wklej to do {path} na serwerze.",
  "Put your key in place of {placeholder} after pasting.": "Po wklejeniu wpisz swój klucz w miejsce {placeholder}.",
  "Select the lines and copy them by hand.": "Zaznacz linie i skopiuj je ręcznie.",
  "Running a proxy network? Put the jar on every backend server and set serverInternalIp on each, exactly as on its {modes}. One server needs nothing more.":
    "Masz sieć z proxy? Wrzuć jar na każdy serwer backendowy i ustaw na każdym serverInternalIp dokładnie tak jak w jego {modes}. Pojedynczy serwer nie potrzebuje nic więcej.",
  "server mode": "trybie serwera",

  // Step 4: test
  "Reload and test": "Przeładuj i przetestuj",
  "Run these in game or in the server console. On Velocity the command is /quickshopv.":
    "Wpisz to w grze albo w konsoli serwera. Na Velocity komenda to /quickshopv.",
  "SERVER CONSOLE": "KONSOLA SERWERA",
  "Not listening right now": "Teraz nie nasłuchuję",
  "Something else showed up?": "Pojawiło się coś innego?",
  "The shop ID or the key does not match. Copy the two lines from step 3 again, without extra spaces, save the file and run /quickshop reload.":
    "ID sklepu albo klucz się nie zgadza. Skopiuj jeszcze raz dwie linie z kroku 3, bez dodatkowych spacji, zapisz plik i uruchom /quickshop reload.",
  "The plugin still reads an empty config. Save the file in plugins/quickshop/, then run /quickshop reload.":
    "Plugin wciąż czyta pustą konfigurację. Zapisz plik w plugins/quickshop/, a potem uruchom /quickshop reload.",
  "Your server cannot reach quickshop. Some hosts block outgoing connections: allow HTTPS (port 443) out, and read the reason in the server console.":
    "Serwer nie może połączyć się z quickshop. Niektóre hostingi blokują połączenia wychodzące: zezwól na wychodzący HTTPS (port 443), a przyczynę sprawdź w konsoli serwera.",
  "The plugin did not load. Check that the jar is in plugins/, restart the server and look for quickshop in the startup log. On Velocity the command is /quickshopv.":
    "Plugin się nie wczytał. Sprawdź, czy jar jest w plugins/, zrestartuj serwer i poszukaj quickshop w logu startowym. Na Velocity komenda to /quickshopv.",
  "Full plugin guide": "Pełny poradnik pluginu",

  // Ways into the guide: shop home, settings, servers, products, the shop list
  "Download the plugin, paste a key into its config and run a test. Until then, nothing reaches your players.":
    "Pobierz plugin, wklej klucz do jego konfiguracji i zrób test. Do tego czasu nic nie trafi do graczy.",
  "Start the guide": "Uruchom przewodnik",
  "Payments go straight to your own Stripe account. Until it is connected, the store cannot take payments.":
    "Płatności trafiają prosto na Twoje konto Stripe. Dopóki go nie połączysz, sklep nie przyjmie płatności.",
  "Almost there. Players can already pay, but their items are handed out by the plugin on your server, so connect it next.":
    "Prawie gotowe. Gracze mogą już płacić, ale przedmioty wydaje plugin na Twoim serwerze, więc podłącz go teraz.",
  "Your server runs the plugin, so paid items are delivered automatically. Adding another server takes the same steps.":
    "Twój serwer ma plugin, więc opłacone przedmioty są wydawane automatycznie. Kolejny serwer dodasz tymi samymi krokami.",
  "Install it on your server so purchased items get delivered automatically. The guide walks you through it in four steps.":
    "Zainstaluj go na serwerze, żeby kupione przedmioty były wydawane automatycznie. Przewodnik przeprowadzi Cię przez to w czterech krokach.",
  "Connection guide": "Przewodnik podłączania",
  "Paid items are handed out by the quickshop plugin on your Minecraft server. The guide takes you through it with a live check.":
    "Opłacone przedmioty wydaje plugin quickshop na Twoim serwerze Minecraft. Przewodnik przeprowadzi Cię przez to i na żywo sprawdzi połączenie.",
  "Open the guide": "Otwórz przewodnik",
  "Download the plugin, put the jar in your server's plugins folder and start the server once.":
    "Pobierz plugin, wrzuć jar do folderu plugins na serwerze i uruchom serwer raz.",
  "Paste both into {path} as shopId and apiKey, then run {command}.": "Wklej oba do {path} jako shopId i apiKey, a potem uruchom {command}.",
  "Connect a server": "Podłącz serwer",
  "Next: connect your Minecraft server": "Dalej: podłącz swój serwer Minecraft",
  "Players can buy, but the plugin on your server is what hands the items out. It takes about five minutes.":
    "Gracze mogą kupować, ale to plugin na Twoim serwerze wydaje przedmioty. Zajmie to około pięciu minut.",
  "Server not connected": "Serwer niepodłączony",
};

export default pl;
