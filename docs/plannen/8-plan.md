# US-102

## Doel
Voeg aan elke vergoeding een goedkeuringsniveau toe dat wordt bepaald door het bedrag dat daadwerkelijk wordt uitbetaald: boven €250 is goedkeuring door een manager nodig; anders volstaat een teamleider.

## Analyse
`berekenVergoeding` past voor niet-kilometerdeclaraties het categor maximum toe en bepaalt daarna `uitTeKeren`. De functie geeft ook kilometerdeclaraties via een apart vroegtijdig resultaat terug. Er is nog geen goedkeuringsniveau. `tarieven.js` bevat de vergoedingsdrempels en is de passende plek voor de benoemde grenswaarde. De goedkeuring moet voor beide berekeningspaden uit het uit te keren bedrag volgen, niet uit het ingediende bedrag.

## Stappen
1. Voeg in `src/vergoeding/tarieven.js` een benoemde constante voor de goedkeuringsdrempel van 250 euro toe.
2. Pas `src/vergoeding/bereken.js` aan zodat ieder resultaat `opbouw.goedkeuring` bevat. Kies `manager` uitsluitend als `uitTeKeren` groter is dan de constante; gebruik anders `teamleider`. Bepaal dit na aftopping voor categorieën met een maximum.
3. Voeg in `test/vergoeding.test.js` regressietests toe voor exact €250,00 (teamleider), €250,01 (manager) en een hoteldeclaratie van €300 die tot €250 wordt afgetopt (teamleider). Controleer daarbij ook het resulterende uit te keren bedrag.

## Tests
- Voer de relevante tests uit met `node --test test/vergoeding.test.js`.
- Voer `npm run check` uit voor lint- en volledige testvalidatie.

## Buiten scope
Wijzigingen buiten `src/vergoeding/` en `test/`, waaronder workflows, `package.json`, dependencies, API's en andere vergoedingsregels.

## Risico's en open vragen
- Kilometerdeclaraties hebben geen maximum per categorie, maar leveren eveneens een uit te keren bedrag op. Pas dezelfde goedkeuringsregel op hun berekende bedrag toe zodat het resultaat consequent het verplichte `opbouw.goedkeuring` bevat.
- Behoud bestaande velden in `opbouw`; voeg de goedkeuring toe zonder bestaande uitvoer of vergoedingsregels te wijzigen.
