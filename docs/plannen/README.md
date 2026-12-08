# Plannen

De agent `planner` laat de subagent `plan-schrijver` hier een plan vastleggen:

- Voor een issue: `<issuenummer>-plan.md` (bijvoorbeeld `104-plan.md`).
- Voor een chatopdracht zonder issue-nummer: `chat-plan<N>.md` (bijvoorbeeld `chat-plan1.md`). Kies het hoogste bestaande positieve nummer plus een; begin bij 1. Herpogingen gebruiken hetzelfde pad en bestaande plannen worden niet onverwacht overschreven.

`planner` schrijft zelf geen bestanden. Hij roept `plan-schrijver` aan en leest daarna het planbestand terug om te controleren of het bestaat, niet leeg is en de vereiste kopjes bevat: Doel, Analyse, Stappen, Tests, Buiten scope, Risico's en open vragen. Bij een ontbrekend of onvolledig plan volgen maximaal twee herpogingen (drie aanroepen in totaal), telkens met een nieuwe controle. Daarna stopt hij met een expliciete foutmelding als er nog geen geldig plan is. Bij een toegangsweigering of privacy- of beveiligingsblokkade stopt hij direct.

De oplevering is het bestand, niet alleen een plan in de chat. `plan-schrijver` is alleen bedoeld als subagent en staat niet in de agentkeuzelijst. De controle door `planner` vervangt geen menselijke goedkeuring.

Waarom in een bestand en niet alleen in de chat?

- **Goedkeuren**: een mens beoordeelt het plan in een pull request, met comments per regel.
- **Overdracht**: de agent `implementer` (of een collega) leest het plan in een nieuwe sessie. Er gaat geen context verloren.
- **Verantwoording**: achteraf is te zien welk plan er was goedgekeurd en of de uitvoering ervan afweek.

Werkwijze met poort (hoge controle):

1. Issue toewijzen aan Copilot met agent **planner** → PR met alleen het plan.
2. Review en merge van de plan-PR = het plan is goedgekeurd.
3. Hetzelfde issue opnieuw toewijzen met agent **implementer** → PR met code en tests.

Voor een chatopdracht geldt dezelfde menselijke review- en mergepoort. Geef het exacte chatplanpad door aan de implementer en reviewer; bij onduidelijkheid welk plan geldt, vraag om verduidelijking.