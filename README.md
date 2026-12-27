# Kommune-Norge v0.4.1 – selvstendig kollektivplanlegging
En original, fiktiv norsk kommune- og bybyggingssimulator. Ingen reklame, ingen kjøp i appen, ingen ekstern database.

## Oppdatering fra 0.1, 0.2, 0.3 eller 0.4
1. Åpne eksisterende spill, velg ☰ > Eksporter lagring på enheten du spiller på.
2. Pakk ut ZIP-en og last opp **alle 11 filene inni** til roten av det samme GitHub-prosjektet. Ikke opprett et nytt prosjekt eller endre nettadresse.
3. Commit changes. Vent til GitHub Pages har publisert.
4. Åpne nettappen mens du er på nett. Lukk og åpne igjen ved behov hvis den gamle versjonen fortsatt er cachet.
5. v0.3-lagringer beholdes på samme kart og får driftsregnskap og årsrammer. Gamle v0.1/v0.2-lagringer migreres til 72 × 54-kart. Bevarer kommune, økonomi, dato, bygg, veier, soner, bommer, parkering og historikk. Gamle kartkoordinater justeres til større kart; noen startvirksomheter kan legges til ledige tomter i etablerte kommuner.
6. **Ikke slett nettstedsdata**. Importer sikkerhetskopi via ☰ hvis nødvendig. Import erstatter aktivt spill.

## Nytt i 0.4.1
- Samferdsel kan selv etablere holdeplasser, kjøpe busser og sette nye ruter i drift. Gå til Kommune > Administrasjon > Samferdsel > Åpne direktør > Endre budsjett og mandat. Aktiver delegasjon og automatisk ruteplanlegging. Velg Vekst eller Balansert. Direktøren vurderer en rute straks ved vedtak, deretter vekst månedlig, balansert kvartalsvis (første vurdering skjer neste måned også ved eksisterende ruter).
- Ruteplanlegging søker sammenhengende, trafikkerbare veier nær bebyggelse i åpne områder. Eksisterende stopp kan gjenbrukes. Den prioriterer nye områder, og stopper når dekningen er god nok, årsrammen er brukt opp eller fri likviditet er for lav. En rute med driftsunderskudd kan bli utsatt hvis den truer driftsreserven. Maks én ny rute per spillmåned.
- Busskjøp og nye stopp trekkes fra både etatens prosjektramme og kommunens disponible investeringsramme; bussdrift og billettinntekter inngår i ordinær drift. Sparemandat eller avslått delegasjon stopper nye investeringer. Fungerende eksisterende ruter beholdes; manuelle ruter endres ikke automatisk.
- Kollektiv og direktørens dialog viser status, siste vurdering, kostnad, passasjerer og prognose. Velg Vurder ny bussrute nå for umiddelbar vurdering. Alle ruter kan redigeres/fjernes manuelt. Ruteplanleggeren kan etablere nye tilbud senere når et område igjen mangler dekning.
- Eksisterende v0.4-lagring beholder kart, budsjett, ruter og øvrig fremdrift. Ingen ny lagringsnøkkel.

## Nytt i 0.4
- Trykk et kommunalt bygg på kartet og Åpne drift og eiendom. Se inntekter, kostnader, årsverk, lønn, andre utgifter, vedtatt årsbudsjett, tjenestekvalitet og siste måned.
- Hver virksomhet har et direktørforslag. Vedta selv, godta anbefalingen eller delegér neste års driftsbudsjett og bemanning. Manuell bemanning og budsjett påvirker både kostnader og kvalitet, og kvalitet påvirker attraktivitet og besøk. Lønn er en bindende utgift også ved lavt budsjett.
- Kommune > Administrasjon > Åpne direktør viser virksomhetene, samlede årsverk og driftsrammer. Prosjekt- og tiltaksrammene er separate fra ordinære driftsutgifter.
- Økonomi viser kasse, skjermet driftsreserve, investerings- og tiltaksramme, brukt ramme og disponible midler. Lån er begrenset av inntektsbasert gjeldstak og gir renter og avdrag. Tilskudd og godkjente investeringslån kan øke årsrammen. En begrenset ubrukt ordinær ramme kan overføres til neste år.
- Den tidligere kassebeholdningen fjernes ikke. Driften er strammere, og ordinær drift kan gi underskudd.
- Fylkeskommunale bygg har innsyn, men ikke kommunal styring. Øvrige tjenester uten individuelt bygg er fortsatt samleposter. Alle regnskap er forenklede spillberegninger.

## Spill
- Kartet er hovedskjerm. Dra for å flytte, knip for å zoome, og velg verktøy. Dra ut veier og områder.
- Kartet er 72 × 54 (3888 ruter), delt i 12 områder. Fire områder er åpne fra start, andre kan kjøpes med bycoins (+ kommunale penger). Bycoins tjenes kun ved spilloppdrag/valg, aldri ekte penger. Trykk nivåknappen for oppdrag, utvidelse og navn på bydeler. Trykk et låst område på kartet for å kjøpe det. Trykk kartdetaljer > Gi bydel navn for å endre navn og eventuelt omdøpe bygg.
- Under Bygg > Virksomheter: museum, kino, hotell, restaurant, kjøpesenter, akvarium, opplevelsespark, camping, kongressenter, gjestehavn, matmarked.
- Kommune > Næring og turisme: velg museumsverk, kinoprogram, priser, ansatte, åpningsdager, markedsføring og se besøk, turister, inntekter, utgifter og resultat. Kunstnere, verk, filmtitler og økonomi er fiktive.
- Trafikk > Busstopp og Bussrute: plasser stopp på trafikkerbar vei, velg bussrutens stopp i rekkefølge, trykk Opprett rute. Rediger billettpriser, frekvens, busser og se resultat i Kommune > Kollektiv. Bussene vises på kartet. Gågater under Veier.
- Kommune > Administrasjon: seks fiktive direktører, årsrammer, budsjettønsker, delegasjon og mandat. Vekstmandat kan gi selvstendige nye investeringer og navn på bygg. Delegert administrasjon kan fatte vedtak etter tre måneder.
- Kommune > Byggesøknader: private søknader genereres løpende. Plan og bygg godkjenner ved frist hvis delegert, eller du kan selv godkjenne/avslå. Private eiendommer må kjøpes ut/rives for ombygging.
- Kommune > Saker: varierte politiske og økonomiske hendelser; for eksempel protest, bedrifter, reiseliv, kollektivtransport, budsjett, flom og kultur. Dårlig styring kan føre til utflytting. Se årsaker i Næring og turisme. 
- Tiden går automatisk (1× = én måned per minutt). Pause eller juster 1×/2×/5× i tidsmenyen. Ved retur kan maks 24 simulerte måneder tas igjen; iOS driver ikke spillet kontinuerlig i bakgrunnen. Velg ☰ > Spilltid og AFK for innstillinger og vanskelighetsgrad.
- Tre lagringsplasser, eksport/import av JSON. Første åpning med internett er nødvendig for å laste ned offline-filene.

## Forenklinger
Spillmekanikken er fiktiv, ikke en riktig gjengivelse av norske lover/kommunaløkonomi. Offentlige enkeltbygg oppføres umiddelbart, private prosjekter etter saksbehandling. Besøk, kjøretøy, trafikk, bompengeinntekter, flytting, turisme og politiske vedtak er beregnede modeller. Anlegg og budsjett er på rutenivå, ikke detaljert 3D. Ingen nettflerspiller. Ingen mikrotransaksjoner. Museum, film, direktører og kommune er fiktive. Lagringen er lokal på samme enhet og nettadresse; sikkerhetskopi anbefales.
