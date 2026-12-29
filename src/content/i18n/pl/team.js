// Polish dashboard text for this area: English text (the key the code passes to t) to Polish.
const pl = {
  // Role names and descriptions (src/lib/shop-role-names.js) and the role refusal (src/lib/shop-roles.js)
  Manager: "Menedżer",
  Editor: "Edytor",
  Support: "Wsparcie",
  Viewer: "Podgląd",
  "Products and their console commands, codes, orders and refunds": "Produkty i ich komendy konsoli, kody, zamówienia i zwroty",
  "Products and their console commands, categories and discount codes": "Produkty i ich komendy konsoli, kategorie i kody rabatowe",
  "Orders and deliveries, no refunds": "Zamówienia i dostawy, bez zwrotów",
  "Can look, cannot change anything": "Może przeglądać, niczego nie zmienia",
  "Your role in this store does not allow this": "Twoja rola w tym sklepie na to nie pozwala",

  // Team page
  "Your plan has no team seats": "Twój plan nie obejmuje miejsc w zespole",
  "{used} of {max} seats used": "Zajęte miejsca: {used} z {max}",
  "Team seats": "Miejsca w zespole",
  "Role changed": "Rola zmieniona",
  "{name} is now {role}.": "{name} ma teraz rolę: {role}.",
  "Could not change the role": "Nie udało się zmienić roli",
  "Everyone here helps run this shop. What each person can do depends on their role. Only the owner can delete the shop, change its look or change this list.":
    "Wszystkie te osoby pomagają prowadzić sklep. To, co może każda z nich, zależy od jej roli. Tylko właściciel może usunąć sklep, zmienić jego wygląd albo tę listę.",
  "Role for the new teammate": "Rola nowej osoby w zespole",
  "Editor, Support and Viewer roles": "Role Edytor, Wsparcie i Podgląd",
  "Role of {name}": "Rola: {name}",
  "Your plan has no team seats. Pro gives 3 per store and Network 15, with roles.":
    "Twój plan nie obejmuje miejsc w zespole. Pro daje 3 na sklep, a Network 15, razem z rolami.",
  "Invite a teammate above and pick their role. Managers get the same tools as you, except the shop's look, its team and deleting it.":
    "Zaproś kogoś powyżej i wybierz rolę. Menedżer ma te same narzędzia co ty, poza wyglądem sklepu, zespołem i usuwaniem sklepu.",

  // Invitation page
  "You join as {role}: {access}. Your own account and your own shops stay yours alone.":
    "Dołączasz z rolą {role}: {access}. Twoje konto i twoje własne sklepy pozostają tylko twoje.",

  // Network API keys (account page)
  "Could not create the API key": "Nie udało się utworzyć klucza API",
  "API key created": "Klucz API utworzony",
  "It is on your clipboard. It is shown only once.": "Jest w schowku. Pokazujemy go tylko raz.",
  "Copy it now, it is shown only once.": "Skopiuj go teraz, pokazujemy go tylko raz.",
  "API key revoked": "Klucz API unieważniony",
  "Could not revoke the API key": "Nie udało się unieważnić klucza API",
  "API key copied to your clipboard.": "Klucz API skopiowany do schowka.",
  API: "API",
  "Network API": "API Network",
  "Read-only REST access to the orders, products and sales of the stores you own. Buyer emails are never included. A key is shown in full only once.":
    "Dostęp REST tylko do odczytu do zamówień, produktów i sprzedaży sklepów, których jesteś właścicielem. Adresy email kupujących nigdy nie są udostępniane. Pełny klucz pokazujemy tylko raz.",
  "Which stores the key can read": "Które sklepy klucz może odczytać",
  "All your stores": "Wszystkie twoje sklepy",
  "New API key": "Nowy klucz API",
  "Copy this key now. It is not shown again.": "Skopiuj ten klucz teraz. Nie pokażemy go ponownie.",
  "Copy the new API key": "Skopiuj nowy klucz API",
  "API keys could not be loaded": "Nie udało się wczytać kluczy API",
  "No API keys yet": "Nie masz jeszcze kluczy API",
  "Create one to read your stores from your own tools: a Discord bot, a spreadsheet or a dashboard.":
    "Utwórz klucz, aby odczytywać sklepy we własnych narzędziach: bocie na Discordzie, arkuszu albo panelu.",
  "Last used {date}": "Ostatnio użyty {date}",
  "Revoke API key {prefix}": "Unieważnij klucz API {prefix}",
  "Try it": "Wypróbuj",
  "Up to {count} requests a minute per key. Answers are JSON.": "Do {count} zapytań na minutę na klucz. Odpowiedzi są w formacie JSON.",
  "Revoke this API key?": "Unieważnić ten klucz API?",
  "Anything using it stops getting answers straight away.": "Wszystko, co z niego korzysta, od razu przestanie dostawać odpowiedzi.",

  // API messages: /api/shops/[id]/members, /api/invites/[token], /api/api-keys
  "This store has no free team seat right now. Ask the owner to free a seat or change their plan, then open this link again.":
    "Ten sklep nie ma teraz wolnego miejsca w zespole. Poproś właściciela o zwolnienie miejsca albo zmianę planu, a potem otwórz ten link ponownie.",
  "Pick a role from the list": "Wybierz rolę z listy",
  "Only the shop owner can change roles": "Tylko właściciel sklepu może zmieniać role",
  "You can keep at most 5 API keys. Revoke one you no longer use first.": "Możesz mieć najwyżej 5 kluczy API. Najpierw unieważnij ten, którego już nie używasz.",
  "Unknown API key": "Nieznany klucz API",
  "The name must be text": "Nazwa musi być tekstem",
};

export default pl;
