# V42 — uitsluitend testomgeving (niet publiceren of mergen)

Deze branch is gebaseerd op V41. De openbare app en website blijven ongewijzigd. De branch bevindt zich in een openbare repository; broncode is zichtbaar, maar er zijn geen echte licenties, privégegevens, API-sleutels of echte betalingen. Publiceer deze demo niet als productie-app. Gebruik voor de volgende testfase een aparte, afgeschermde URL en origine, zodat service workers en browseropslag niet overlappen.

## Huidige demo

- Proefperiode van 30 dagen vanaf expliciete activering, op basis van fictieve gegevens (.test).
- Simuleer de laatste dag of het verlopen van de periode in Testbeheer.
- Na afloop aanvraag van een eenmalig betaalverzoek van € 4,99. Geen daadwerkelijk Tikkie of mail.
- Beheer simuleert verzending van een Tikkie en bevestiging van een betaling; daarna onbeperkte toegang.
- Simuleer bestaande gebruiker via Testbeheer voordat een proefperiode is gestart.
- Lokale testgegevens, teaminstellingen, opstellingen en wedstrijdhistorie krijgen afzonderlijke opslagkeys. Reset licentietest wist geen wedstrijdgegevens.
- Lopende wedstrijd mag worden afgerond; daarna wordt toegang vergrendeld.
- Een testcache heeft een afzonderlijke naam. Hosting moet ook afzonderlijk zijn.
- De lokale demo mag niet voor echt toegangsbeheer worden gebruikt: tijd, licentie, testbeheer en opslag zijn in de browser aanpasbaar.

## Technische controle

Voer uit: `node test-model.cjs` en `node test-ui.cjs`. De model- en gesimuleerde DOM-tests zijn geslaagd. Voor de browser-E2E-test: installeer Playwright en Chromium in een testomgeving, start `python -m http.server 8765` in de repository en voer `node test-browser.cjs` uit. De E2E-test is voorbereid maar kon niet worden uitgevoerd: de Chromium-binary ontbrak op de testmachine. Controleer daarnaast handmatig op iPhone/Safari, installeren op beginscherm, service worker, offline, delen van opstellingen, scorebord, timer, veld, keeperrotatie, thema's, geschiedenis en herladen.

## Volgende fase — backend en afgeschermd beheer

De bestaande Supabase-omgeving is actief en bevat al registratie- en mailtabellen. Laat die intact. Richt een aparte testomgeving in (geen betaalde uitbreiding zonder toestemming); verzend geen echte mails vóór testgoedkeuring.

- Authenticatie met geverifieerd e-mailadres; account-ID is de sleutel. Testtoegang uitsluitend voor aangewezen tester(s).
- Tabellen voor licenties (account, serverstartdatum, einddatum, soort, status), betaalverzoeken (uniek verzoeknummer, account, bedrag 499 cent EUR, tijd, status), beheerdersrechten en auditlog/uitgaande mailwachtrij. Geen bankgegevens opslaan.
- Server bepaalt de proefperiode en status; 30 dagen worden niet opnieuw toegekend bij opnieuw installeren. RLS voor alle tabellen; gebruiker leest uitsluitend eigen gegevens. Geen directe schrijfrechten voor licentiestatus, prijs of betaling. Geauthenticeerd serverendpoint voor aanvragen en afzonderlijk bevoegd beheerendpoint voor activeren.
- Verzoek: maximaal één open verzoek per account, idempotent aanmaken en transactioneel koppelen aan mailwachtrij; beheerder krijgt alleen een mail na succesvolle aanvraag. Verzenden/Tikkie-link handmatig; bevestig uitsluitend na zichtbare ontvangst van betaling. Geen automatische iDEAL- of Tikkie-integratie.
- Activering: server verifieert beheerrol (niet wijzigbare gebruikersmetadata), werkt verzoek en licentie atomair bij, schrijft auditlog en eenmalige bevestigingsmail. Geen publieke beheerknop in productie.
- Offline: server-ondertekend bewijs met einddatum voor proefaccounts; verifiëren met openbare sleutel en opnieuw synchroniseren bij internet. Actieve wedstrijd niet onderbreken. Een lokale, openbare PWA kan niet absoluut worden beschermd tegen iemand die de broncode aanpast; geen absolute beveiligingsclaim.
- Bestaande gebruikers: geef vóór omschakeling tijd om een gratis licentie te claimen via gecontroleerde uitnodiging of handmatige goedkeuring. Bestaande lokale opstellingen niet wissen. Lokale opslag alleen is geen betrouwbaar bewijs van gebruik vóór de overgang; geen automatische afwijzing voor bestaande gebruiker zonder opslag. Eerst migratie en herstel testen; de openbare versie blijft draaien tot expliciete goedkeuring.
- Controleer vóór echte betalingen de toepasselijke voorwaarden en KVK/zakelijke verplichtingen.
- Officiële release pas na expliciete schriftelijke goedkeuring van Alex. Houd main als stabiele branch. Leg de goedgekeurde versie vast, maak een productiepatch zonder demo, controleer regressie, publiceer pas daarna. Voor rollback: herstel de vorige bekende goede commit zonder opgeslagen wedstrijdgegevens te verwijderen.

## Acceptatie vóór productie

- Proefperiode loopt over meerdere apparaten niet opnieuw.
- Nieuwe gebruiker kan geen beheerdersactie of gratis licentie claimen door browserdata te wijzigen.
- Geen toegang tot andere accounts, verzoeken of mails.
- Dubbele mails/activeringen uitgesloten; betaling alleen handmatig geverifieerd.
- Bestaande gebruikers behouden toegang én data, herstel bij nieuwe telefoon mogelijk.
- Publieke websiteknoppen pas activeren als Alex de officiële versie expliciet goedkeurt.

## Update: nieuwe wedstrijd / startrotatie

- Opgeslagen en verlaten wedstrijden leggen de werkelijk gebruikte beginopstelling vast. Automatische volgende wedstrijd kiest een andere beginkeeper, vermijdt herhaling op de startbank waar de rolverdeling dat toelaat en gebruikt eerdere starts bij de keuze.
- Vaste keeper voor 8v8/11v11 blijft vast. Handmatige beginbank geldt uitsluitend voor de huidige wedstrijd, niet voor volgende wedstrijden. De picker toont de daadwerkelijk geplande beginbank en beginkeeper; wijzigingen worden pas vastgelegd bij de toepassen-knop.
- Ook de onbedoeld positieve score voor direct opeenvolgende wisselbeurten is gecorrigeerd. Bestaande opgeslagen wedstrijden blijven ongewijzigd.
- Test: `node test-rotation.cjs`. Uitgevoerd: 12.096 gesimuleerde wedstrijden, 57.708 tijdvakken, 6/8/11 tegen 6/8/11, 0-6 wissels, alle bestaande leeftijden en intervallen. In de geteste evenwichtig ingedeelde teams geen opeenvolgende identieke beginkeeper (automatische modus) of herhaalde beginwissel. Bij afwijkende teamverdeling kan herhaling onvermijdelijk zijn. Handmatige startbank, archive/next/reload/previous, vaste keeper en gesimuleerde picker succesvol getest. Geen echte iPhone- of browsercontrole uitgevoerd.

## V42 TEST 3

- Thuis +: doelpunt wordt direct bijgeboekt en een naamkiezer verschijnt; overslaan mogelijk, klok blijft lopen. Tegendoelpunt opent geen kiezer. Thuis - verwijdert laatste doelpunt; in Statistiek kan een naam worden gewijzigd. Naam en kloktijd worden bij opslaan bewaard. Oude wedstrijden blijven ongewijzigd.
- Statistiek: per seizoen (juli–juni) alleen opgeslagen wedstrijden. Doelpunten, wedstrijden waarin speler volgens schema speelde, schema-minuten en keeperminuten tot opgeslagen kloktijd. Minuten zijn schattingen o.b.v. het schema, geen daadwerkelijke individuele tijdmeting. Gelijke spelersnamen worden samengevoegd; unieke namen aanbevolen.
- Wedstrijdverslag delen via systeemdeelmenu/WhatsApp of kopiëren; standaard geen spelersnamen; optioneel doelpuntenmakers. Bestaande opstellingsdeelknop blijft beschikbaar voor mede-coaches.
- Eigen clubthema: één of twee kleuren, één bewaard extra vakje (naast bestaande thema's).
- Lokale JSON-back-up met herstelbevestiging, bestandsgrootte en structuurcontrole. Alleen testteam/veld/opstellingen/historie/thema. Licenties en betaalverzoeken uitdrukkelijk uitgesloten. Geen cloudback-up. Niet herstellen tijdens lopende wedstrijd. Bewaar privé (spelersnamen).
- Tests: `node test-features.cjs` en bestaande `node test-rotation.cjs`. Model-, regressie- en gesimuleerde kleurtests geslaagd. Test echte Safari/WhatsApp, scorecorrectie, back-up downloaden/herstellen, mobiele layout, opslag en offline caching vóór release.

## Uitbreidingsvolgorde (nog niet gerealiseerd)

1. Afgeschermde testlink en echte browsertest, als eigenaar-only PWA/preview. Geen openbare GitHub Pages-bronwijziging.
2. Aparte backend/testaccounts met serverlicenties en beveiligde admin, echte mail pas na goedkeuring, handmatig betaalverzoek. Huidige gebruikers uitnodigen en bevestigen vóór proefperiode-release. Geen echte betaling of automatische incasso.
3. Bij meerdere teams: afzonderlijke team-ID en teamgebonden wedstrijdnummers, geschiedenis, opstellingen, spelers-ID's en statistieken; migratie bestaande data één keer, daarna teamwissel alleen bij gepauzeerde wedstrijd. Eerst ontwerp/test, geen dataoverschrijving.
4. Aanwezigheid per wedstrijd: afwezige spelers uitsluiten zonder namen/historie te wissen; vervolgens planner laten herberekenen vóór start. Expliciete bevestiging bij wijziging tijdens wedstrijd.
5. Privacyverklaring/voorwaarden, eventueel cloudback-up opt-in met account en veilige toegang, clublogo en onboarding, samenwerking met mede-coaches. Geen jeugdgegevens naar de cloud zonder bewuste keuze. Werkelijke individuele speeltijd vereist gebeurtenislog bij echte wissels; maak geen onjuiste claims vanuit geplande tijdvakken.
6. Tikkie/zakelijke voorwaarden en KVK verifiëren vóór echte betaalverzoeken; automatische iDEAL later pas op verzoek. Publicatie uitsluitend na Alex' goedkeuring.
