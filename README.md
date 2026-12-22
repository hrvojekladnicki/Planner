# Planner

Osobni planer (To Do, tjedni plan, liste, web stranice) sa sinkronizacijom u stvarnom vremenu između mobitela i računala preko Firebasea (Google prijava + Firestore).


## Novo u v5.1

- **Server** (`server/`, Cloudflare Worker): obavijesti kad je Planner zatvoren, recept iz slike, čitanje recepta s linka. Postavljanje: [server/UPUTE.md](server/UPUTE.md). Adresa se upisuje u `config.js`.
- **Imam doma** (`pantry.js`): označi namirnice i vidi što možeš skuhati i čemu fali najmanje.

## Novo u v5

- **Novi izgled**: svaka sekcija ima svoju boju, početna kreće od današnjeg dana i vrpce tjedna. Font je na vlastitom serveru (`fonts/`).
- **Glatko kretanje** (`ux.js`): stranica mijenja samo ono što se promijenilo, stavke klize na novo mjesto, "natrag" vraća na isto mjesto na stranici.
- **Jedno polje za sve** (`palette.js`): `Ctrl+K` traži po cijelom Planneru, `N` ili gumb + dodaje. Razumije npr. `sutra u 18h nazvati majstora !`, `platiti struju do petka`, `hitno …`, `… #kuća`, `mlijeko, jaja #dućan`.
- **Jelovnik** (`meals.js`): tjedni plan obroka i zbrojeni popis za kupnju iz svih recepata. Ponovno slanje na popis ažurira količine, ne duplicira ih.
- **Offline**: `sw.js` sprema aplikaciju na uređaj. Uz internet se uvijek učitava najnovija verzija.
- **Sigurnija sinkronizacija**: promjene napravljene offline vide se i nakon ponovnog otvaranja, a dok se podaci ne učitaju ništa se ne može spremiti preko njih.
- **Testovi**: `npm install`, `npx playwright install chromium`, `npm test`. Na GitHubu se pokreću sami kod svakog pusha (Actions → Testovi).

`firestore.rules` se u v5 nisu mijenjala, ne treba ih ponovno objavljivati.

## Što je novo (v2)

- **Novi dizajn**: bočni izbornik na računalu; donja navigacija i gumb **+** za brzo dodavanje na mobitelu; tamna tema.
- **Dashboard**: brojke na vrhu (hitno, danas, napredak tjedna, podsjetnici), hitna lista, **“Ovaj tjedan”** (zadaci po danima + stavke iz lista kojima rok pada ovaj tjedan) i tjedni plan.
- **Drag & drop** (preko ⠿): redoslijed hitne liste, zadaci gore/dolje unutar dana i premještanje na drugi dan, stavke u listama, redoslijed lista u izborniku, web stranice.
- **Prioritet po danu**: svaki zadatak ima prioritet (obojena traka). Točkica u polju “Dodaj…” bira prioritet novog zadatka. Izbornik ⋯ na danu nudi: sortiraj po prioritetu, prenesi nedovršeno na sljedeći dan, prebaci nedovršeno u Hitno, obriši završene.
- **Sve se može uređivati**: zadaci (tekst, link, bilješka, prioritet, dan, podsjetnik), stavke u listama, liste (naziv i ikona), web stranice, kategorije. Brisanje se može poništiti.
- **Povezani linkovi**: stavka poslana iz liste na To Do ostaje povezana. Chip vodi na izvor i natrag, a kvačica na jednom mjestu označi i drugo. URL-ovi u tekstu su klikabilni. Svaka lista ima svoj URL (`#/tab/kuca`), pa radi i gumb Natrag.
- **Povijest** (`#/history`): prošli tjedni s napretkom i pretragom, “Otvori u tjednom planu”, “Prenesi nedovršeno u ovaj tjedan” i arhiva završenih hitnih stavki.
- **Podsjetnici**: uključuju se na bilo kojem zadatku ili stavci. Kad otvoriš Planner (ili dok je otvoren), dospjeli podsjetnici se prikažu u panelu, uz opcije Gotovo / +1 h / Sutra 9:00 / Viđeno. Ako dopustiš, dobiješ i sistemsku obavijest. Uz to postoji opcionalni sažetak dana pri otvaranju.
- **Mobitel / PWA**: responzivno, može se instalirati na početni zaslon (manifest + service worker).

## Novo u v3

- **Notes**: u bočnom izborniku (na mobitelu donja traka). Možeš imati neograničeno bilježaka, a svaka ima tekst, naslove i **checkliste**. Predlošci: prazna, checklista, popis za dućan, popis materijala.
  - Enter u checklisti dodaje novu stavku, a Backspace na praznoj je briše. Zalijepljeni popis s više redaka postaje više stavki. `[] ` ili `- ` na početku retka pretvara ga u checklistu, a `# ` u naslov.
  - Napredak (npr. 3/8), filtar “Neoznačeno” za dućan, drag & drop redaka.
  - Izbornik ⋯ nudi: Odznači sve, Označene na dno, Obriši označene, Kopiraj kao tekst, Pošalji u Hitno, Prikvači, Dupliciraj, Obriši.
  - Brzo dodavanje (+ ili tipka N) → “U bilješku”: `mlijeko, kruh, jaja` dodaje 3 stavke.
- **Google Calendar**
  - Bez postavljanja: u uređivanju zadatka klikni **“Dodaj u Google Calendar”**. Otvara se kalendar s već popunjenim događajem.
  - Pravi sync (Postavke → Google Calendar → Client ID): tvoji događaji vide se u tjednom planu i u “Ovaj tjedan”. Zadatak se šalje kao događaj, a premještanje ili uređivanje ažurira događaj. Ako zadatak ima podsjetnik, Google Calendar te podsjeti **na mobitelu i kad je Planner zatvoren**. Upute za Client ID su u postavkama.
- **Dijeljenje plannera** (Postavke → Dijeljenje): dodaj nečiji Google e-mail. Ta osoba nakon prijave u bočnom izborniku bira “Moj planner / tvoj planner”.
- **Sigurnost**: ugrađena provjera uživo (Postavke → Sigurnosna provjera), stroža Firestore pravila, CSP, filtar linkova, sigurnosna kopija (izvoz/uvoz JSON). Detalji su u **SECURITY.md**.

Prečaci na računalu: `N` otvara brzo dodavanje, `/` pretragu, `Esc` zatvara prozor.

## Novo u v4.4

- **Popravljen bug u Notes/listama**: kursor više ne skače na početak retka dok tipkaš. Uzrok: svaka potvrda spremanja s poslužitelja je ponovno crtala ekran.
  - Backspace na početku stavke sada **spaja** stavku s prethodnom.
  - Enter na praznoj stavki izlazi iz checkliste.
- **↶ Poništi / ↷ Ponovi**: gumb gore desno ili **Ctrl+Z / Ctrl+Shift+Z** (izvan polja za upis). Radi za sve: zadatke, liste, bilješke, recepte, projekte i dashboard listu.
- **📌 Dashboard lista**: bilo što zakačiš na dashboard s **prioritetom, rokom, podsjetnikom i bilješkom**. To može biti bilješka, lista, stavka liste, DIY projekt, OPG stranica ili podsekcija, checklista ili zadatak projekta, recept ili izlet.
  - Checklista se vidi i kvači izravno na dashboardu, a nove stavke se dodaju odmah tamo.
  - Filtri: traži po imenu, prioritet, izvor/projekt, datum (danas, ovaj tjedan, zakašnjelo, bez roka) i gotovi.
- **Liste**: svaka stavka može imati opis i **checklistu** (podzadatke). Lista se može prikazati **bez checkboxa** (kao bilješke) i zakačiti na dashboard.
- **Kuharica — uvoz s linka**: zalijepi link javne stranice recepta i automatski se popune naslov, porcije, vremena, sastojci, koraci, kategorija, oznake i slika.
  - Čita se schema.org JSON-LD, a ako ga nema, tekst stranice.
  - Stranica se dohvaća preko javnog CORS posrednika (allorigins, corsproxy, r.jina.ai).
- **Projekti s izborom kartica**: postoje dvije vrste projekata, uz ⚙ Kartice za uključivanje i isključivanje pojedinih kartica.
  - **DIY** ima materijal, alat, korake, slike i linkove.
  - **Bilješke/OPG** ima **zadatke s rokovima, checkliste, bilješke**, linkove i slike.
- **Ugniježđene podsekcije**: npr. **OPG / Papirologija**, **OPG / Plan radova** i **OPG / Bilješke i linkovi**, sa zasebnim uređivanjem, premještanjem i kačenjem na dashboard. Predložak "Plan radova" ima okvirni godišnji raspored (rezidba, gnojenje, zaštita, berba, pečenje rakije).



Nova sekcija u bočnom izborniku (na mobitelu: **Kids** i **Više** u donjoj traci).

- **🍳 Kuharica** — vlastiti recepti sa slikama.
  - **Zalijepi recept**: tekst s weba ili iz poruke se sam raspodijeli na naslov, porcije, vrijeme, sastojke i korake.
  - Količine se prepoznaju (`250 g`, `1/2 žličice`, `2–3 režnja`) pa se **skaliraju** po broju porcija.
  - Sastojci i koraci se mogu kvačiti. Vremena u koracima (“20 min”) postaju **timeri** sa zvukom i obaviješću.
  - **Kuhaj korak po korak**: velika slova, ekran ostaje upaljen, swipe lijevo/desno.
  - Ostalo: kategorije, oznake, ocjena, favoriti, “Skuhao sam” brojač, linkovi/izvor, galerija s naslovnom slikom.
  - Sastojci idu **na popis za dućan** (bilješka “🛒 Popis za dućan”). Uz to: kopiranje kao tekst, dijeljenje, ispis i “planiraj za danas”.
- **🍸 Kokteli i napitci** — 19 recepata s postera i 9 zimskih/domaćih dodataka. Dodaci su: kuhana rakija, kuhano bijelo vino, Bombardino, Hot Buttered Rum, vruća čokolada s Baileysom, topli jabučni punč, Old Fashioned, White Russian i Orahovac.
  - Skaliranje po osobama, prikaz u ml / cl / oz, filtri po žestici, favoriti, ocjene i vlastita bilješka.
  - **Moj bar**: označiš što imaš doma i vidiš što možeš napraviti odmah, a što ti fali za samo jedan sastojak.
  - Dodaj svoju fotku, prilagodi recept (tvoja verzija) ili dodaj potpuno novi napitak.
- **🔨 DIY** — projekti po **podsekcijama** (Stolarija, Kuća, Vrt, Elektrika, Popravci, OPG). Podsekcije se mogu dodavati i uređivati.
  - Predlošci: drvena vrata, polica/ormar, nadstrešnica/pergola, popravak.
  - **Materijal** s količinom, cijenom, trgovinom/linkom i kvačicom “nabavljeno”, plus zbrojevi troška. Zalijepi popis i dobiješ više stavki (npr. “4 kom grede 12,50 €”).
  - **Alat**, **koraci** (svaki korak može imati slike), **galerija** skica i fotki, **linkovi**, mjere, budžet, rok i status.
  - Nenabavljeni materijal može ići na popis za kupnju ili u Hitno. Projekt se može dodati na To Do.
- **🧒 Kids** — školski raspored po djetetu.
  - **Zvono**: generator (početak, trajanje sata, mali i veliki odmor). Podržane su **A/B smjene** koje se izmjenjuju tjedno.
  - Raspored sati s obojenim predmetima: klik na polje i odabir predmeta, uz automatski prelazak na idući sat.
  - Izvanškolske aktivnosti i **važni datumi**: testovi, zadaće, izleti, “nema nastave”. Datum može dodati i podsjetnik u tjedni plan.
  - Na **Dashboardu** je kartica “Djeca danas” s podacima *U školi 08:00 – 12:35*, trenutnim satom i nadolazećim testovima.

### ✈️ Izleti i putovanja
- Svaki izlet ima datume **od–do**, **odredište** i **smještaj**. Oba su linkana na Google Maps (karta i navigacija).
- **Plan po danima** je izrađen po uzoru na Špik trip planner:
  - Dani se sami slože iz datuma.
  - Svaka aktivnost ima trajanje, fiksni početak, mjesto, vožnju, cijenu, link, ocjenu za djecu i oznaku "provjereno". Satnica se računa sama.
  - Planner upozorava na više od 2 h vani bez pauze i na kasni završetak dana.
  - Za svaki dan postoje način ☔ "loše vrijeme" i link na **rutu dana** u Google Maps.
  - Postoji i **banka ideja**, a kartice se povlače između dana.
- **Prijedlozi za izlete** su brze ideje s mjestom, linkom i opisom. Iz njih kasnije napraviš pravi izlet.
- **Pakiranje** po osobama ili grupama, s predlošcima (Odrasli, Djeca, Zima, More, Auto) i kopiranjem iz drugog izleta.
- **Linkovi po kategorijama** (smještaj, rezervacije, aktivnosti, hrana, prijevoz, vrijeme), uz brze linkove: Booking, TripAdvisor, yr.no i restorani.
- **Troškovi** (plaćeno / za platiti / budžet), **važne informacije** (check-in, broj rezervacije…), slike i bilješke.
- Izlet se može dodati u Google Calendar i u tjedni plan (uz podsjetnik za pakiranje dan prije), a plan se može kopirati kao tekst.
- **Uvoz**: plan kopiran iz trip-planner artifacta (⋯ → Copy plan). Gotov je uvoz "Špik zimovanje" (`data/trip-spik.json`).

### Prave fotografije
- Svaki napitak automatski dobije pravu fotografiju s Wikipedije / Wikimedia Commonsa. Fotke su pod slobodnom licencom, a izvor i autor se prikazuju ispod fotke.
- **Odaberi fotku** otvara pretragu Commonsa. Odabrana fotka se preuzme, smanji i spremi u tvoj Planner, pa radi i offline. Isti gumb postoji u Kuharici (**Pronađi pravu fotku**).
- Uvijek možeš staviti **svoju fotku** ili se vratiti na ilustraciju (🎨).

### Pohrana (skalabilno)
- Recepti, DIY projekti i vlastiti napici spremaju se kao **zasebni dokumenti** (`planners/{uid}/docs/{id}`), pa više ne vrijedi limit od 1 MB za cijeli planner.
- **Slike** se u pregledniku smanje (≈200–500 KB plus sličica) i spremaju u `planners/{uid}/blobs/{id}`. Ovo radi na besplatnom Firebase planu, bez Storagea.
- Dijeljeni planner vidi i recepte, projekte i slike.

> ⚠️ **Obavezno ponovno objavi `firestore.rules`** (Firestore → Rules → zalijepi → Publish). Bez novih pravila recepti, DIY i slike se neće spremati u oblak.

## Postavljanje (jednom)

1. Uploadaj sve datoteke i mapu `vendor/` u repo (`planner.html`, `base.css`, `v5.css`, mapu `fonts/`, `ux.js`, `meals.js`, `palette.js`, `pantry.js`, `cloud.js`, `config.js`, `app.js`, `store.js`, `drinks-data.js`, `kitchen.js`, `diy.js`, `kids.js`, `trips.js`, `pins.js`, `webimg.js`, `recipeimport.js`, `boot.js`, `features.css`, mape `img/` i `data/`, `firebase.js`, `vendor/sortable.min.js`, `index.html`, `sw.js`, `manifest.webmanifest`, `icon*.png`, `icon.svg`, `firestore.rules`).
2. **GitHub Pages**: Settings → Pages → Source: *Deploy from a branch* → `main` / root. Adresa će biti `https://hrvojekladnicki.github.io/Planner/`.
3. **Firebase Console → Authentication → Settings → Authorized domains**: dodaj `hrvojekladnicki.github.io`. Bez toga Google prijava ne radi s te adrese.
4. **Firestore → Rules**: zalijepi sadržaj `firestore.rules` → **Publish**. Ovo je obavezno: pravila su jedino što štiti podatke, a ujedno omogućuju dijeljenje.
5. U Planneru otvori **Postavke → Sigurnosna provjera** i provjeri da je sve ✅.
6. Na mobitelu otvori adresu, prijavi se istim Google računom i (po želji) odaberi *Dodaj na početni zaslon*.

Za lokalno testiranje bez prijave otvori `planner.html?local=1`. Podaci se tada spremaju samo u taj preglednik.

## Kako radi real-time sinkronizacija

- Svi podaci su u jednom Firestore dokumentu `planners/{uid}`. Svaki otvoreni uređaj sluša promjene preko `onSnapshot`, pa se izmjena s mobitela na računalu vidi za oko 1 s (i obrnuto).
- Spremanje kreće 400 ms nakon zadnje promjene, a odmah kad aplikacija ode u pozadinu ili se zatvori.
- **Offline cache** (IndexedDB): Planner se učita trenutno, radi bez interneta i sam se sinkronizira kad se veza vrati.
- Vlastiti upisi se ne primjenjuju dvaput. Ako promjena s drugog uređaja stigne dok tipkaš ili povlačiš zadatak, prikaz se osvježi tek kad završiš.
- Aktivni tab više nije dio sinkroniziranih podataka, pa promjena taba na mobitelu ne prebacuje tab na računalu.

**Ograničenje**: ako na dva uređaja mijenjaš nešto u istoj sekundi, vrijedi zadnja spremljena verzija. Za osobnu upotrebu to je rijetko. Rješenje bi bila podjela na zasebne dokumente po zadatku.

**Obavijesti kad je Planner zatvoren**: najjednostavnije preko Google Calendar synca, jer događaj s podsjetnikom javlja Google Calendar aplikacija. Drugi način je vlastiti server, vidi `server/UPUTE.md`. Bez toga Planner prikazuje podsjetnike kad ga otvoriš ili dok je otvoren.
