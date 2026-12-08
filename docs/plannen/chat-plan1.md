# Plan: agent-reviewworkflow

## Doel

Werk `.github/workflows/agent-review.yml` bij zodat twee agents onafhankelijk een PR beoordelen en hun resultaten in een comment worden samengevoegd.

## Analyse

De workflow heeft al triggers voor PR-labels, pushes en handmatige starts, maar bevat nog placeholders voor de voorwaarden, matrix, artifacts en consolidatie. De huidige handmatige diff gaat altijd uit van `main`, ook als de PR een andere basisbranch heeft. De reviewagents zijn `reviewer` en `security-auditor`.

## Stappen

1. Laat de review alleen lopen bij het toevoegen van label `agent-review`, bij een push terwijl het label aanwezig is, of bij een handmatige start met een geldig PR-nummer.
2. Maak een matrix met beide agents en zet `fail-fast` uit. Bepaal voor beide startwijzen de juiste PR-head en basis voor de diff; gebruik geen ongecontroleerde input in shellcommando's.
3. Voer per agent de review uit en upload het eigen bestand als `review-<agent>`. Laat een ontbrekend reviewbestand de job expliciet laten falen.
4. Laat een consolidatiejob op de matrix wachten en ook na een mislukte review lopen, maar niet na annulering of een overgeslagen review. Download de beschikbare reviewartifacts, vermeld ontbrekende resultaten expliciet en plaats precies een samengevoegde PR-comment.
5. Geef alleen de consolidatiejob de benodigde PR-schrijfrechten. Beperk de reviewjobs tot leesrechten en voer geen onbevestigde PR-code uit met schrijfrechten of geheimen.

## Tests

- Controleer de workflow met een beschikbare GitHub Actions-validator en test de voorwaarden voor label toegevoegd, ander label, push met en zonder label en handmatige start.
- Controleer dat beide matrixjobs doorgaan als een agent faalt, en dat ontbrekende reviewbestanden een mislukte job opleveren.
- Controleer consolidatie met twee, een en geen beschikbare artifacts: steeds een comment met aanwezige resultaten en duidelijke meldingen voor ontbrekende reviews. Controleer dat een overgeslagen of geannuleerde run geen comment plaatst.
- Verifieer in een GitHub Actions-testrun dat handmatige starts de juiste PR-basis gebruiken en dat uitsluitend de consolidatiejob PR-schrijfrechten heeft.

## Buiten scope

Wijzig geen agentinstructies, applicatiecode, secrets of branchbescherming als onderdeel van deze workflowupdate.

## Risico's en open vragen

- Een `pull_request`-run vanuit een fork beschikt doorgaans niet over repositorysecrets en heeft mogelijk geen PR-schrijfrechten. Documenteer mislukking duidelijk; omzeil deze beperkingen niet.
- De bestaande implementer-agent mag alleen `src/`, `test/` en `docs/` wijzigen en kan deze workflowwijziging daarom niet uitvoeren zonder een expliciete wijziging van die beperking of een andere uitvoerder.
- Menselijke review en merge van dit plan zijn nodig voordat uitvoering start.
