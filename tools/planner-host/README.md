# Planner SDK-host

Deze aparte commandline-app gebruikt de Copilot SDK en laadt de instructies uit [planner](../../.github/agents/planner.agent.md) en [plan-schrijver](../../.github/agents/plan-schrijver.agent.md). De declaratie-app blijft zonder dependencies; deze host heeft een eigen package en lockbestand.

## Gebruik

Vereist Node.js ^20.19.0 of >=22.12.0 en een GitHub-account met de benodigde Copilot-toegang.

Voer vanuit de repositoryroot uit:

```powershell
npm ci --prefix tools\planner-host --ignore-scripts
npm --prefix tools\planner-host start -- 104 docs\user-stories\US-104-incident-bedrag.md --allow-copilot
```

Lever vooraf een toegestaan GitHub-token aan via de procesomgeving `COPILOT_GITHUB_TOKEN`, bijvoorbeeld vanuit je goedgekeurde secretmanager. Zet het token niet in bestanden, argumenten of shellgeschiedenis.

`--allow-copilot` is expliciete toestemming om de issue-inhoud, agentinstructies en opgevraagde repositorycontext naar Copilot te versturen. Gebruik dit uitsluitend als privacy-, beveiligings- en bedrijfsbeleid dat toestaan. Controleer vooraf of de toegestane context geen gegevens bevat die niet gedeeld mogen worden. De host leest alleen bestanden onder `src/`, `test/`, `docs/`, `.github/agents/` en de contextbestanden `README.md`, `package.json`, `AGENTS.md` en `.github/copilot-instructions.md`.

Het resultaat is bijvoorbeeld `docs/plannen/104-plan.md`. Een bestaand plan wordt niet overschreven of als nieuwe oplevering geaccepteerd. Menselijke beoordeling en goedkeuring blijven vereist.

## Identiteit en hook

- De host maakt zelf een sessie-ID en onveranderlijke rolregistratie per agentinstantie. De modellen kiezen deze identiteit niet.
- De programmatische `onPreToolUse`-hook vergelijkt de SDK-aanroeper met de geregistreerde sessie en rol. Ontbrekende, afwijkende en native subagent-identiteiten worden geweigerd.
- Alleen de planner-sessie krijgt `delegate_plan`; de doelagent is vast `plan-schrijver`. De schrijver krijgt alleen lees-/zoektools en `write_plan`. Die schrijft uitsluitend naar het vastgestelde uitvoerpad.
- De toolhandlers herhalen de identiteitscontrole, zodat een ontbrekende of overgeslagen pre-tool-hook niet alsnog toegang geeft.
- Alleen deze hosttools staan op de allowlist. Algemene tools, native delegatie, shell, plugins en automatische configuratiediscovery worden niet ingeschakeld. Beheerde organisatiebeperkingen blijven van toepassing.
- De host controleert zelf na elke schrijver-aanroep het daadwerkelijke bestand, inclusief zes gevulde kopjes in de juiste volgorde. Maximaal drie schrijver-aanroepen zijn toegestaan. Zonder gecontroleerde oplevering eindigt het proces met een foutstatus.
- Toegangsweigeringen en onverwachte toestemmingsverzoeken blokkeren verdere hosttools. Fouten worden niet als succes gemeld.

De garantie geldt **binnen deze aparte host**. Het selecteren van de agent in een gewone VS Code-chat activeert deze host niet en beperkt andere hosts niet.

Lokale SDK-sessiestaat wordt opgeslagen onder `.copilot-logs/planner-host/`, dat al door Git wordt genegeerd. Deze staat kan prompts en context bevatten; behandel hem als vertrouwelijk. De host is geen OS-sandbox en beschermt niet tegen processen die zelf de repository of hostcode mogen aanpassen. Wijzig de repository niet gelijktijdig tijdens een hostrun.

## Controle zonder modelaanroepen

```powershell
npm test --prefix tools\planner-host
npm --prefix tools\planner-host start -- --help
```

De tests gebruiken een nagebootste SDK-client en controleren de hook, de daadwerkelijke handlerbeveiliging, herpogingen, bestandsoplevering en padbeperkingen. Ze versturen geen workspacegegevens en vereisen geen token. Een live run kan Copilot-verbruik veroorzaken.
