# Doel

Voeg een goedkeuringsniveau toe aan de vergoedingopbouw, gekozen op basis van het bedrag dat daadwerkelijk wordt uitbetaald: `manager` boven €250 en anders `teamleider`.

# Analyse

`berekenVergoeding` verwerkt declaraties in twee paden. Kilometervergoedingen leveren direct een bedrag op; overige categorieën worden eerst begrensd door `MAXIMUM_PER_CATEGORIE`. De opbouw bevat momenteel geen goedkeuringsniveau. Voor de gevraagde toets moet de vergelijking daarom plaatsvinden op `uitTeKeren` in beide paden, dus ná eventuele aftopping. `src/vergoeding/tarieven.js` bevat al de overige benoemde vergoedingsregels en is de passende plek voor de drempel.

# Stappen

1. Voeg in `src/vergoeding/tarieven.js` een benoemde, geëxporteerde constante voor de goedkeuringsdrempel van 250 euro toe.
2. Gebruik die constante in `src/vergoeding/bereken.js` om voor elk declaratiepad `manager` te kiezen als het uiteindelijke `uitTeKeren`-bedrag hoger is dan de drempel, en anders `teamleider`.
3. Voeg de gekozen waarde toe als `opbouw.goedkeuring`, zonder de bestaande opbouwvelden of vergoedingsregels te wijzigen.
4. Voeg regressietests toe in `test/vergoeding.test.js` voor precies €250,00 (`teamleider`), €250,01 (`manager`) en een hotelnota van €300 die tot €250 wordt afgetopt (`teamleider`).

# Tests

- Voer de gerichte vergoedingtests uit met `node --test test/vergoeding.test.js`.
- Voer daarna `npm run check` uit om lint en de volledige bestaande testset te valideren.

# Buiten scope

- Wijzigingen buiten `src/vergoeding/` en `test/`, waaronder workflows, `package.json` en dependencies.
- API-wijzigingen en aanpassingen aan andere vergoedingsregels.
- Aanpassingen aan bonnetjes-, kilometer- of categoriegrenzen.

# Risico's en open vragen

- De kilometerberekening heeft een apart retourpad; zorg dat dit pad eveneens `opbouw.goedkeuring` krijgt en de uiteindelijke vergoeding als basis gebruikt.
- De eis is strikt “hoger dan €250”; controleer dat exact €250 dus `teamleider` blijft.
