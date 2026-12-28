# Kommune-Norge v0.11.0 – tryggere lagring og kommuneprofil

Original norsk kommunesimulator. Ingen reklamer, fortsatt offline etter at alle spillfiler er hentet.

## Før oppdatering
1. Eksporter aktiv kommune til JSON i eksisterende app. Behold filen separat.
2. Pakk ut ZIP og last opp **alle** filene i samme GitHub-repo (main / root), inkludert nye storage11.js, v11.js og version.json. Ikke slett appen, ikke slett nettstedsdata.
3. Vent på grønn GitHub Pages-deploy. Åpne nettstedet med nett og åpne appen på nytt. Versjon på kartet skal vise v0.11.0.
4. Eldre spillplasser migreres til IndexedDB uten å fjerne eldre localStorage. Automatisk tid pauses på migrering/import. Dersom den gamle spillplassen er utdatert, importer den seneste eksporterte JSON-filen.
5. Innstillinger → Lagre nå. Kontroller bekreftet lagring, dato og innbyggere; åpne igjen før videre spilling.

## Nytt i v0.11
- Komprimerte, separate spillplasser med atomisk skriving, lokal forrige lagring og migreringskopi. JSON-eksport er fortsatt lesbar og kompatibel med importen. Ved feil pauses automatisk tid. Ved annen aktiv fane som lagrer nyere spill, avvises en eldre skriving. Nettleserlagring kan fortsatt bli fjernet, eksport er viktig.
- Kommuneprofil: navn, initialer, enkle våpenmotiv, farge, kompakt UI og lett kartgrafikk.
- Flytt kommunale bygg med Flytt-knappen i kartets høyre hjørne, dra og slipp. Ledig areal og vei på ny tomt kreves. Gammel adresse er i drift frem til ferdigstillelse. Navn, ID, bemanning og kapasitet beholdes. Ikke alle spesialbygg eller privat/fylkes/statlig eiendom kan flyttes. Kan avbrytes fra prosjektoversikten.
- Skyveknapp og manuelt tallfelt for etatsrammer og individuelle driftsbudsjett. Midlertidige rammer kan vare 3, 6, 12 eller 24 måneder.
- Etatene viser faktisk siste månedsaktivitet, prosjekter og driftsregnskap for egne bygg. Ny manuell vurdering kan startes.
- Søk og sideinndeling for eiendommer og bussruter. Kompakt kart og valgfri lett grafikk, færre unødvendige karttegn og animasjoner. Færre gjentakende busskapasitetssaker og privat energiproduksjon fortsatt tilgjengelig i forsyningsmodellen.
- Hurtigere prognoseberegninger ved flere like virksomheter; simuleringen kan fortsatt bruke flere sekunder per måned i svært store byer.

## Testet
JavaScript-syntaks, modellkjøring med stor eksportert kommune (512 658 innbyggere, 522 bygg, 201 bussruter), komprimering/dekomprimering og migreringslogikk med simulert database, simulert lagringsfeil, prosjektflytting og meny-/kartkjøring i testmiljø. Ikke testet på fysisk iPhone eller med en faktisk Safari/IndexedDB-instans; sjekk bekreftet lagring før du fortsetter.

---

# Kommune-Norge v0.10.0 – levende by, privat næringsliv og regionale tjenester

Original norsk kommune- og bybyggingssimulator for mobil og PC. Alle pengestrømmer, bedrifter, avtaler og hendelser er fiktiv spillsimulering. Ingen reklame, eksterne datatjenester eller virkelige kjøp.

## Oppdatering uten å starte på nytt
1. Eksporter spillet fra ☰ og behold JSON-kopien privat.
2. Pakk ut ZIP-filen og last opp alle 16 filene direkte i roten av eksisterende GitHub-prosjekt. Velg Commit changes.
3. Vent til GitHub Pages er ferdig. Åpne spillet med internett tilgjengelig, lukk og åpne igjen om nødvendig. Datoen skal vise **v0.10.0**.
4. Ikke slett appen eller nettstedsdata. Lagringsnøkler og kartkoordinater er bevart. Oppstart forsøker å ta migreringskopi automatisk; behold likevel egen eksport.

## Nytt i v0.10.0
- **Kart og mobil:** mindre, kompakt kategorimeny for bygg, sentrerte symboler, små holdeplassmarkører uten H, kartmarkering av utbyggingsforslag, nye informasjonslag.
- **Portefølje:** Næring og turisme har søk, eierskapsfilter og sortering med 20 virksomheter per side. Velg Selg flere, angi antall og kriterier, gjennomgå finansierte bud og godkjenn samlet. Underskuddsvirksomheter og vern av kulturtilbud er standard. Salget gir kommunal inntekt og endrer fremtidige kommunale driftsresultater. Valgfri automatisk avhending av tapsvirksomheter.
- **Byfornyelse:** Plan og bygg kan i samarbeid med en etat omregulere, kjøpe inn og erstatte private regulerte tomter når det mangler byggeplass. Prosjekter vises på kartet og har kostnad, påvirkning, byggetid og fullmakter. Eksisterende offentlige bygg, regulert campus og veinett fjernes ikke automatisk. Avbrytelse gir ikke tilbake brukt innløsningskostnad.
- **Privat marked:** fiktive spillaktører med etablerings- og oppkjøpsforslag, egne kapitalrammer, boligkvartaler, handel, hotell og industri; selskapene finansierer godkjente private prosjekter. Kjente kjedenavn brukes som simulerte virksomheter; merkene har enkle tekstsymboler, ikke offisielle logoer.
- **Kjøpesenter:** butikkmiks og dekningsgrad, leieavtaler, forbruk, besøk, ansatte, lokal kundeetterspørsel, leietakerresultat, åpning og nedleggelse, valg av egen butikkmiks for kommunale kjøpesentre. Private aktører driver selv. Leietakeromsetningen er ikke kommunal inntekt.
- **Regionale tjenester:** sykehusoversikt vurderer større befolkningsgrunnlag, avstand og kapasitet. Veiforbindelser og reisetid brukes til å dele tjenester med nabobydeler; små bydeler gir mindre utslag på kommunens samlede tillit. Tidligere sykehus beholdes. Gamle hendelser med manglende årsak får en forklarende etikett.
- **Renovasjon:** ny etat, mottak, renovasjonsbiler, renhold, bemanning, avfallsdekning, avgifter, simulert overnattingsavgift og mulighet for å øremerke inntekten som regnskapsandel. Konkurranseutsetting for buss, renovasjon og gate-/vinterrenhold.
- **Økonomi og politikk:** kommunale selskaper, aksjeandel, kapital, utbytte, regelmessig konjunktur, kommuneplanmål, nye utfordringer, månedlige rapporter, sesong- og klimahendelser, energiutbygging med forskjellige teknologier, forenklet kommunesammenslåing.
- **Begrensninger:** individuelle innbyggere, selvstendige nabokommuner, reelle merkevarelogoer og full flyrute-/konkurransesimulering er ikke simulert. Effekter, avgifter og eiermyndighet er forenklet spilllogikk. Det kan ta flere sekunder å beregne en spillmåned i en stor by; faktisk iPhone-ytelse er ikke verifisert.

## Testet
Den eksisterende Solvik-lagringen med 510 024 innbyggere og 468 bygg er testet for migrering og gjenlagring. Oppstart, omregulering, privatfinansierte prosjekter, kjøpesentermiks, renovasjon, kommunalt selskap, regionsykehus og 20 samtidige virksomhetssalg er testet i JavaScript. Seks spillmåneder i storbyen og tolv i en ny kommune er gjennomført. En komplett fysisk iPhone-test er ikke gjennomført. 

---

# Kommune-Norge v0.9.0 – beredskap, investeringer og lokal utvikling

Original norsk kommune- og bybyggingssimulator for mobil og PC. Ingen annonser, kjøp i appen eller eksterne datatjenester. Alle inntekter, utgifter, hendelser og finansielle verdier er simulerte.

## Slik oppdaterer du uten å begynne på nytt

1. Åpne eksisterende spill på enheten du spiller på og eksporter lagringen fra ☰. Behold JSON-filen privat.
2. Pakk ut ZIP-en. Last opp alle 15 filene direkte til roten av samme GitHub-prosjekt, og velg Commit changes.
3. Vent på at GitHub Pages er ferdig. Åpne appen på nett, lukk den helt og åpne igjen om nødvendig. Kontroller at versjonen ved datoen er v0.9.0.
4. Ikke slett appen eller nettstedsdata. Lagringsnøklene og kartkoordinatene er bevart. En lokal migreringskopi opprettes når mulig. Import erstatter aktiv lagring.

## Nytt i v0.9.0

- **Oppstart:** logo, fremdriftsindikator med faktiske oppstartsetapper og statusmeldinger. Ved oppstartsfeil vises hjelp med ny innlasting, uten å slette data. Prosenten beskriver etapper, ikke antall nedlastede byte.
- **Navigasjon:** seks hovedgrupper i Kommune, søk, snarveier, favoritter og tilbakeknapp. Bygg og reguler er sortert i temagrupper, blant annet utdanning og beredskap. Kompaktere oppsett og mer konsistente knapper.
- **Etatsbudsjetter:** samlet rask budsjettjustering, anbefalinger, endring i ramme og umiddelbar ny vurdering ved vedtatt endring. Midlertidig høyere ramme i seks måneder. Etater kan bare sette i gang tiltak som behov, myndighet, midler og tilgjengelige plasseringer faktisk tillater.
- **Beredskap:** ny direktør, brannstasjoner, legevakter, politistasjoner, ambulansestasjoner og sykehus. Stasjoner, ansatte og kjøretøy, unike kallesignaler, patrulje, simulert responstid, utrykninger langs veinett og konsekvenser for berørte bydeler. Automatisk behovsstyrt utbygging og drift innen delegert mandat og rammer. Statlige og regionale tilbud håndteres gjennom forenklede samarbeidsavtaler.
- **Fond og reserver:** separate saldi, krisereserver, månedlig automatisk avsetning og simulerte investeringer med svingende verdi. Innskudd tas fra tilgjengelig kasse; fondspenger bokføres ikke samtidig som disponible kontanter.
- **Lokale tilskudd:** opprett egne ordninger for blant annet fritidsklubb, kunst, kultur og idrett. Årsrammer, maksimum per søknad, bydel, prosjektvarighet og delegert behandling. Utbetalte prosjekter får registrerte aktiviteter, besøkstall og lokale effekter. Følg rapporter fra tilskuddsoversikten og bydelene.
- **Utfordringer:** nye mål for beredskap, reserver og gjennomførte lokaltiltak.
- **Kontinuitet:** eksisterende kommune, kart, bygninger, tidligere tiltak og lagring migreres. Eldre spillmekanikk er videreført.

## Testing og begrensninger

Syntaks, migrering av eksisterende storby, oppstartskode, fondsoverføringer, lokale tilskudd, midlertidige budsjetter, automatiske beredskapsprosjekter, kallesignaler, veiforbindelse ved utrykning og lagring er testet. Simulasjon av tolv måneder i en eldre storby og 24 måneder i en ny kommune er gjennomført. Det er ikke kjørt en full ende-til-ende-test i en faktisk iPhone-nettleser. Store kommuner kan fortsatt kreve tid til simulering og karttegning. Beredskap og fond er spillmodeller, ikke fullstendige virkelighets-, juridiske eller investeringsmodeller. Behold en eksportert sikkerhetskopi før oppdatering.

## Tidligere oppdateringer

## Nytt i v0.8.0
- **Boligpolitikk og utbygging:** private utbyggere foreslår konkrete boligprosjekter i bydelene. Lilla tomter på kartet viser hvor de ønsker å bygge. Åpne avtalen, vurder faktisk antall boliger, total investering og ønsket kommunal medfinansiering. Du kan godkjenne, forhandle eller avslå. Byggearbeidet vises på kartet og private boliger åpner etter byggetiden. Se tidligere avtaler i bydelen. Du kan også be om et forslag selv.
- **Kommunal boligbygging:** bygg utleieboliger eller boliger for salg. Pris påvirker simulerte salg, og inntekter bokføres når salgene skjer. Velg bydelens arealpolitikk og en tidsbegrenset boligstøtteordning; Plan og bygg kan dele ut vedtatte tilskudd automatisk.
- **Prosjektstyring:** åpne prosjektene fra kartet eller prosjektoversikten. Pause, gjenoppta, avbryt før åpning og få beregnet refusjon av uutført kommunal investering (85 %). Bruk bycoins til å forkorte byggetiden 25 %, 50 % eller fullføre med en gang. Ikke alle prosjekttyper kan fremskyndes (f.eks. separate baneprosjekter).
- **Bycoins og nivå:** nye nivåkrav og gradvis dyrere arealutvidelse. Eksisterende åpnede bydeler forblir åpne. Nye utfordringer og varige utviklingsfordeler kan låses opp med bycoins; ingen ekte penger.
- **Campus:** reserver områder ved universitet, se studenttall, kapasitet, etterspørsel etter studentboliger og leieinntekt. Sett mål for studentboligdekning. Utvid areal ved å markere flere ruter. Direktøren vurderer utbygging basert på ledig areal, veiadkomst, mandat og penger.
- **Samferdsel:** etterspørsel varierer etter rute, befolkning, stopp, arrangement og tilgjengelighet. Automatisk tilpasning av bussflåten innen vedtatt ramme. Bomforslag med varierte satser, enkeltstasjoner og rushtid. Velg valgfri takstjustering. Bydelsoversikt og samlet driftsoversikt viser bom, buss, bane, vei og nedbetaling. Earmarking vises som beregnet regnskapsandel, ikke en egen bankkonto.
- **Veifinansiering:** ved manuell planlegging av fylkes- og riksveier kan du velge kommunal andel, ekstern finansiering og bompengefinansiert prosjektgjeld, med simulert søknad og byggetid. Aktive prosjektbommer betaler ned gjelden. Dette er spillregler, ikke faktiske norske finansieringsordninger.
- **Tilskudd:** søk midler til relevante konkrete byggeprosjekter. Du kan ikke motta samme prosjekttilskudd flere ganger; refundert tilskudd returneres ved avbrudd.
- **Bydeler og drift:** behov og faktisk tjenestebruk fordeles på relevante nærliggende områder uten å telle hele kapasiteten i alle bydeler. Mer lokale konsekvenser og reelle årsaksforklaringer. Direktoratoversikt med mandat og økonomi, samt nye prioriteringer.
- **Ytelse:** færre gjentakelser av dyre beregninger, hurtigbuffer for lokale tjenester og transport og offline-fremdrift i mindre arbeidsbolker. Store kommuner kan fortsatt være tunge på mobilen.

## Testing og begrensninger
Koden er syntakskontrollert. Simulasjons- og migreringstester har brukt en eldre lagring samt nye spill. Kartreservasjon, prosjektavbrudd, bycoins og ferdig privat utbygging er testet. Det har ikke vært mulig å kjøre en full ende-til-ende-test i en faktisk mobilnettleser her. Behold alltid eksportert sikkerhetskopi før publisering. Dette er en utvidelse av det eksisterende spillet, ikke en fullstendig omskriving.

## Tidligere oppdateringer

## Nytt i v0.7.0 – identitet, kapasitet og utdanning
- Fritidsklubber får fiktive identitetsnavn (f.eks. Gnist, Frisonen, Verkstedet, Loftet) sammen med bydelen. Andre automatisk navngitte virksomheter får lokale navn i stedet for nummererte kopier. Egne navnevalg bevares så langt de kan skjelnes fra eldre automatnavn.
- Gamle genererte navn oppdateres ved første åpning av eksisterende lagring. Nærliggende automatisk opprettede kommunale tjenestebygg av samme type samordnes i én virksomhet med flere fysiske avdelinger, når eierskap, driftsmandat, prosjekter og området tillater det. Ingen fysiske bygg, tomter, elev-/besøksplasser, årsverk eller budsjettrammer fjernes i migreringen. Egendefinerte bygg, aktive saker og private/fylkeskommunale bygg sammenslås ikke. Du kan se avdelingene i eiendomsinformasjonen.
- Direktører vurderer kapasitetsøkning på eksisterende tilbud før nye bygg. Nye automatiske plasseringsvalg har minimumsavstand etter bygningstype, eksempelvis fritidsklubb 7 ruter, bibliotek og barneskole 9, videregående 15. Utvidelser koster penger, tar tid og gir ny kapasitet når de er ferdige. Egne bygg kan fremdeles plasseres manuelt. Automatiske veier kan med vekstmandat koble til flere allerede regulerte, ubebygde tomter når en ny gate har reelt formål.
- Kommune → Utdanning og campus: fylkets videregående plasser, automatiske søknader om flere elevplasser, statlige universiteter, studieretninger og kapasitet, nærliggende praksisplasser, kommunale studentboliger med faktisk simulert utleie og husleie. Skolebygg finansieres i eksisterende modell; fylket og staten eier sine egne tilbud. Kommunal medfinansiering er en forenklet spillregel (18 %), ikke faktiske tilskuddsregler.
- Velg Planlegg universitet, plasser på ledig, uregulert tomt ved eksisterende veinett og send søknad. Krever 20 000 innbyggere, penger og minst seks tilgjengelige ruter. Lilla markering på kartet angir campusreservasjon, hvor ordinære private/kommunale bygg og regulering er sperret. Etaten kan bygge studenthybler der og samferdsel kan etablere nødvendig veiadkomst. Eksisterende utbygging berøres ikke.
- Universitetet kan foreslå flere studieplasser når det nærmer seg fullt. Du velger om du vil støtte søknaden. Studenter påvirker lokal etterspørsel ved blant annet studentbarer, restauranter, kinoer og handel; praksisplassene beregnes fra relevante arbeidsplasser. Flere studier gir nye muligheter. Næringslivet kan søke om studentkafé/bar.
- Fem nye utdanningsutfordringer med bycoins og XP.
- Klikk på en veirute med parkering eller busstopp og velg Fjern. Når veien fjernes, er bussnettet ikke lenger fullt av foreldreløse stopp og gateparkering. Ruter med alternativ trasé legges om; resten merkes ikke trafikkerbar uten å miste bussene eller ruteidentiteten. Bruk Kollektiv → Legg om for å tegne ny trasé. Første åpning rydder også opp i ugyldige gamle stopp og parkeringsfelt.
- Spillet beholder lagringsnøklene, kartet og tidligere fremdrift. Alle nye systemer er forenklede simulerte anslag. Eksporter lagringen før du oppdaterer; ikke slett appen.

## Nytt i v0.6.4 – vedlikeholdsprogram og tillitsregnskap
- Eiendom og drift gjennomfører flere budsjettfinansierte reparasjoner, rehabiliteringer og forebyggende tiltak per måned, både ved nytt mandat og automatisk. Antall tiltak følger antall kommunale bygg og mandatet. Prioritering av kritiske tjenester, respekt for eierskap, delegasjon, årsramme og kommunens samlede tiltaksramme. Nye tiltak kan ikke gjentas ubegrenset i samme måned.
- Direktørens vedlikeholdsprogram viser anslått etterslep, foreslått årsramme, gjennomførte tiltak, før/etter-tilstand og kostnader. Budsjettønsket er et estimat, ikke en automatisk bevilgning.
- Tillit beregnes med faktisk tjenestekapasitet og kvalitet i forhold til dagens innbyggere. Dårlig tilstand har et proporsjonalt månedstrekk, ikke et fast trekk per bygg. Bomkostnad vurderes med beregnet bompengeinntekt per innbygger i stedet for summen av takstene. Skatt påvirker attraktiviteten, uten separat dobbelt trekk.
- Trykk Tillit for månedlig regnskap og kapasitetsoversikt; den første registreringen vises etter første spillmåned. Eksisterende tilstand og økonomi beholdes, ingen gratis rehabilitering eller tvungen tillitsøkning.

## Nytt i v0.6.3
- Riv / fjern er en mindre, diskré knapp nederst til høyre i kartets informasjonsrute, etter detaljene og bydelens statistikk. Prisen vises i bekreftelsesdialogen før noe rives. Kartets separate Riv-verktøy og angreknapp er uendret.
- Lagringsformatet er uendret.

## Nytt i v0.6.2
- Tidligere kunne Priser og drift bare godta inntil 150 årsverk. Nå vokser grensen med ferdigstilt kapasitet og kartareal, samt bemanningsbehovet på åpne attraksjoner. Samme grense brukes i driftsregnskapets bemanningsskjema. Eldre bemanningsvedtak beholdes.
- Grunnbemanning og attraksjonenes automatiske årsverk vises separat. Du kan se total lønn, forventede utgifter og om de overstiger driftsbudsjettet. Direktørens anbefaling tar hensyn til parkens størrelse. Utvidelsesprosjekter gir økt grense først etter ferdigstillelse.
- Ingen tvungne bemanningsøkninger. Lagringsformat uendret. Alle funksjoner fra v0.6.1 følger med.

## Nytt i v0.6.1
- Riveknapp merket **Riv** på høyre side av kartet. Trykk én gang for rivemodus, trykk på et felt eller dra over flere. Trykk knappen igjen eller Ferdig for å avslutte.
- Velg en vei eller bygning på kartet og trykk Fjern veien / Riv bygget direkte fra informasjonsruten. Kostnaden står på knappen. Bydelens statistikk ligger nå under det valgte objektet.
- Riv / fjern ligger også først i både Veier- og Bygg-menyene. Engangsbekreftelse viser pris, kartfelt, eventuelle bygg og berørte bussruter; du kan angre fra kartet før neste spillmåned. Eierskap og pågående prosjekter er fortsatt beskyttet.
- Ingen endring av lagringsformat eller spilløkonomi. Alle v0.6-funksjonene følger med.

## Nytt i v0.6
- **Bydelsinnsikt:** Trykk på en kartblokk og åpne Bydelsinnsikt, eller velg Kommune > Bydelsinnsikt. Se lokal tilfredshet, befolkning, boligkapasitet, boligpriser og husleie, aldersgrupper, jobber, arbeidsledighet, pendlerstrømmer, reisetid, kollektivdekning, skole-, barnehage-, omsorgs- og fritidsdekning, forsyning, natur og turisme. Hver bydel registrerer utviklingen måned for måned.
- **Kartlag:** Trykk på ▧ på høyre side av kartet. Velg trivsel, jobber, reisevei, kollektiv, boligpress, skoler, trafikk, forsyning, natur, turisme eller vanlig kart. Fargene er simulerte nøkkeltall på bydelsnivå.
- **Arbeidsplasser og migrasjon:** Arbeidsstyrken fordeles etter boligområder og endringer i lokal attraktivitet. Tilgjengelige jobber fordeles først lokalt, deretter langs sammenhengende veinett og aktive kollektivruter. Dårlig tilgjengelighet bidrar til ledighet, sosialhjelp og utflytting. Næringsetterspørselen tar hensyn til boligfordeling.
- **Privat næringsliv:** Private bedrifter søker om å bygge for egen regning. Åpne Kommune > Privat næringsliv, godkjenn manuelt eller la planleggingsenheten behandle automatisk. Se egen finansiering, resultat, antall ansatte, ferdigstilling og eventuelle konkurser. Private eiere kan forsøke å effektivisere eller overta stengte virksomheter igjen.
- **Havn, fiskeri og luftfart:** Bygg cruisekai, fiskerihavn, fiskeforedling, godshavn, regional flyplass eller kommunale utleieboliger. Kystanlegg må ha sjøkontakt; flyplass må dekke minst 4 kartfelt. Drift beregnes etter sesong, adkomst, kapasitet, pris og kvalitet. Turister fra cruise/fly inngår i turismeprognosen. Fiskeforedling begrenses av råstoff fra fiskeri og godsimport. Trykk på virksomheten for driftsregnskap eller takster.
- **Anbud:** Når du bestiller et kommunalt bygg, får du tre entreprenørtilbud umiddelbart. Velg pris, tid og forventet kvalitet, la administrasjonen velge eller bygg direkte. Risiko for forsinkelse gir faktisk endret ferdigdato. Anbud har egen oversikt; automatiske etatsprosjekter får entreprenør innen vedtatt ramme.
- **Samferdsel:** Under Kommune > Samferdsel kommer foreslåtte bomringer med plassering ved eksisterende innfartsveier, passeringer, bruttoinntekt, driftskostnad, investering og tillitseffekt. Velg takst, timesregel, rabatt og passeringstak; kun spilleren kan vedta og sende samlet søknad. Stasjonene åpner bare etter godkjenning. Forslag markeres med oransje spørsmålstegn og vises også i varsel øverst på kartet.
- **Bussterminaler og ekspressbuss:** Samferdsel kan bygge terminaler ved befolknings- og arbeidsplassknutepunkter innen vedtatt ramme. Når terminaler er klare og veitilknytningen har et tilstrekkelig passasjergrunnlag, konkurranseutsettes ekspresslinjer med tre fiktive operatørtilbud. Lilla ruter på kartet, lavere takst, lavere beregnet driftskostnad og oppstart neste måned. Bygging og anbud er delegert som standard; kan styres under direktørens mandat.
- **Lokalavisen:** Kommune > Lokalavisen viser faktisk utvikling i bydelene, åpninger, byggekontrakter, investeringer og lokal økonomi. Avisen har også kommunens journal.
- **Økonomisk utsikt:** Enkel fireårsprognose i Økonomi, uten nye bindinger eller obligatoriske ventetider. 80 utfordringer totalt, inkludert bydelsmål, private investeringer, kontrakter, fiskeri, cruise og boliger.
- v0.5.2-funksjoner og lagringsnøkkel er beholdt. Eldre lagringer får nye regionale data automatisk; arbeidsmarkedet beregnes på nytt etter tilgjengelighet, så nøkkeltall kan endre seg etter oppdateringen.
- Testet ved simulering av lagringsmigrasjon fra v0.5.2, kartlag, privat byggesak, anbud, havn, manuell bomringgodkjenning, automatisk bussterminal og ekspressanbud samt lagring/gjenåpning samt regresjonstester fra tidligere versjoner. Den nye modellen er aggregert på bydelsnivå; den simulerer ikke hver innbygger eller bil. Visuell testing på fysisk iPhone gjenstår.

## Nytt i v0.5.2
- Bygg virksomheter over 1–36 sammenhengende kartfelt, eller utvid eksisterende og påbegynte anlegg til maksimalt 64 felt totalt. Velg bredde/dybde fra øvre venstre rute; senere utvidelse velges via virksomhetens drift eller prosjektdetaljer. Alle felt har samme anleggs-ID.
- Opplevelsespark: planlegg karusell, pariserhjul, familiebane, berg-og-dal-bane, vannattraksjon, fritt fall, lekeland og scene. Attraksjonene tar plass, koster investering og løpende drift, har byggetid og øker kapasitet og turistattraktivitet. Hotell, camping, restauranter og attraksjoner i nærheten får lokale turistsynergier.
- Kommune > Næring og turisme > Ansett direktør / mandat: velg økonomi-, vekst-, kvalitets- eller balansert profil. Lønn trekkes i driftsbudsjettet. Delegert direktør vurderer pris, bemanning, åpningstid, markedsføring og driftsramme. Se endret prognose og faktisk resultat i virksomhetens drift. Ved manuell endring av driften unntas virksomheten automatisk fra direktørstyring; slå den på igjen i virksomheten.
- Legg kommunale kommersielle virksomheter ut for salg. Private aktører gir bud over tid; velg selv om du aksepterer. Salgsbeløpet legges til kasse og investeringsramme. Privat eier har egne inntekter og utgifter; kommunen kan fortsatt se driften, men ikke styre den. Salg overfører hele anlegget. Driftsgaranti vises i avtalen; private aktører holder tilbudet åpent og forsøker å forbedre driften.
- Kommune > Arbeidsmarked og NAV: jobbtilbud, arbeidsstyrke, ledighet, ledige stillinger og kommunale sosialhjelpsutgifter. Ledighet gir lavere attraktivitet og ved vedvarende mangel på jobber utflytting. Arbeidsplasser kommer fra utbygde nærings-/industritomter, bemannede bygg og turistvirksomheter. Økonomi og næring kan regulere nye næringstomter automatisk; private byggesaker og ferdigstillelse skaper arbeidsplassene. Ved migrering fra eldre lagringer estimeres eksisterende arbeidsliv én gang for å unngå brå, kunstig høy ledighet.
- Kultur og reiseliv bygger ved delegert mandat etter etterspørsel, tilgjengelige tomter, konkurranse, byggetid og vedtatt ramme. Utbygging vurderes på nytt når mandat vedtas. Ekstrem ekspansjon tillater inntil tre nye prosjektstarter per vurdering. Økonomi, oppvekst, teknisk og samferdsel har fortsatt egne automatiske tiltak. Midler skal ikke brukes bare for å bruke dem.
- Utzooming bruker forenklet, bufret kartgrafikk, færre detaljer og samlede tegningsoppdateringer. Bussanimasjon stanses ved stor utzooming; månedsskiftet utsettes under aktiv kartgest. Faktisk iPhone-ytelse varierer med størrelse på kommunen.
- Beholder det gamle lagringsformatet, med nye valgfrie datafelt. Ingen nullstilling ved oppdatering.

## Nytt i v0.5.1
- Veidirektøren vurderer etterspørsel og ledig byggeareal per bydel. Nye gater bygges som sammenhengende strekk og får minst to tomter mellom parallelle veier. Ekstrem ekspansjon gir ikke fritak for avstands- og tetthetsregler.
- Kommune > Samferdsel > Veinett og bystruktur: velg en prioritert utbyggingsbydel, eller automatisk etter lokalt behov.
- Velg Foreslå opprydding, velg bydel, gjennomgå kartet (oransje veier foreslås fjernet), og godkjenn kun hvis du liker planen. Riving og tilbakeføring koster 0,3 mill. kr per veirute.
- Bevarer eksisterende nettets forbindelser, direkte adkomst til bygg og regulerte tomter, holdeplasser, parkering, bom, bane, øyforbindelser og manuelle bussruter. Valgfritt kan automatiske busslinjer legges om med samme stopp dersom omveien er moderat. Ingen riving ved oppdateringen. Opprydding foreslår kun eldre veier registrert med byggeår av automatiseringen; ikke alle tette veier kan fjernes trygt.

## Nytt i v0.5
- Kartet er 162 × 126 = 20 412 ruter (5,25 ganger det gamle kartet på 72 × 54), 63 områder å låse opp. Eksisterende områder beholdes.
- 66 utfordringer: milepæler og kvartalsoppdrag med XP og bycoins. Trykk på nivået øverst for å hente belønning og utvide kommunen.
- Samferdselsdirektøren kan selv bygge lokalveier, holdeplasser, busslinjer og kjøpe busser. Balansert, vekst, ekstrem ekspansjon, midlertidig ekspansjon i seks måneder eller sparing.
- Bygg bro, undersjøisk tunnel, ferge selv ved å velge to kystpunkter (Veier), eller tillat direktøren å velge øyforbindelse etter behov, kostnad og terreng. Byggetid før åpning.
- Trikk/bybane og lokaltog: Kommune > Samferdsel, eller bussnett. Velg korridor langs en eksisterende bussrute og vedta prosjekt. Investeringen finansieres i flere omganger av samferdsels årsramme. Byggetid minst 24/42 måneder. Prosjekter kan settes på pause. Billettpris, avganger, inntekt, drift, estimert bilreiser erstattet. Bane kan redusere behovet for busser på samme korridor. Automatisk baneutbygging er et valgfritt mandat.
- Skoler, omsorg, kultur, energi, vann og avløp har faktisk byggestart, reservasjon, byggemåneder og åpning før inntekter, driftsutgifter og kapasitet kommer. Ordinære små veier bygges direkte. Se Kommune > Eiendommer for pågående bygg.
- Vann, avløp og strøm har lokal kapasitet, behov og mangel; forsyningskriser kan bremse bygging og tilflytting. Vann og avløp/energi har egen direktør og kan vedta nye anlegg automatisk.
- Kapasitet og bruk vises separat på offentlige bygg, også fylkeskommunale skoler. Nærhet til innbyggere, transport og konkurrenter påvirker foretakenes etterspørsel.
- Vedtak i festival, idrett og utstillingssaker får resultater i Næring og turisme: ekstra turistbesøk, lokalt forbruk, omsetning, kollektivturer og kommunalt nettoresultat. Opprett et destinasjonsselskap med markedsføringsbudsjett og varig drift.
- Hendelser blir filtrert etter behov og hva som nylig er gjort; ikke de samme arrangements- og samarbeidssakene hele tiden. Lokale bydelsdilemmaer kan påvirke lokal handel negativt eller positivt i seks måneder. Se Politikk for bydelsoversikt.
- Bruk klokkeinnstillingene til å velge 0,25× (måned på fire minutter), 0,5×, 1×, 2× eller 5×. Fraværssimulering maks 24 måneder per gjenåpning, valgfritt.
- Tidligere funksjoner, frie bygg-, parkerings-, bom-, virksomhets- og driftsvalg beholdes.

## Hvis direktøren ikke bygger
Gå til Kommune > Administrasjon > Samferdsel > Åpne direktør > Endre budsjett og mandat. Vedta årsramme, delegasjon, automatisk vei, buss og øyforbindelser. Velg Ekstrem ekspansjon for rask bygging. Direktøren skal ikke bygge på vann (uten forbindelse), låste kartområder, private bygg eller der det mangler egnet tomt. Samferdselens handlingsrom viser både etatens gjenstående ramme og kommunens disponible investeringsmidler. En stor etatsramme alene er ikke nok dersom kommunens investeringsramme eller driftsreserve setter grensen. Åpne Økonomi for å vedta større investeringsramme eller ta lån (innenfor spillmodellens grenser). Automatisk vurdering skjer ved vedtak og hver spillmåned.

## Teknisk
HTML/CSS/JS PWA med service worker og lokallagring. Drift offline etter første vellykkede lasting. Ikke bytt URL eller slett lagringsdata; spill kan eksporteres/importeres som JSON. Ulike enheter deler ikke lagring. Ingen eksterne avhengigheter etter nedlasting. Gamle versjoner kan være cachet inntil appen er åpnet med nett.

Banespor er forenklede korridorer langs eksisterende veier; beregnede passasjerer, bilreiser, økonomi og tjenestebehov er anslag i spillmodellen, ikke faktiske norske planleggingsberegninger.
