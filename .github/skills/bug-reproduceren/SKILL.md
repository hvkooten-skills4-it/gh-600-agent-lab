---
name: bug-reproduceren
description: Reproduceert een bug in de declaratiedesk met een falende node:test-test voordat er iets wordt gerepareerd. Gebruik dit bij elk issue met het label bug of incident, en altijd als een melding vaag is.
---

# Bug reproduceren met een falende test

1. Haal uit de melding de concrete invoer en het verwachte resultaat. Staat het verwachte resultaat er niet in, leid het af uit src/vergoeding/tarieven.js en schrijf je aanname op.
2. Gebruik het bestaande testbestand voor die module in test/.
3. Schrijf één test per voorbeeld, met de grenswaarden erbij.
4. Draai npm test en bevestig dat de nieuwe test faalt om de juiste reden.
5. Zet de uitvoer van de falende test in de PR-beschrijving onder "Reproductie".
6. Pas pas daarna de code aan, als je taak dat toestaat.