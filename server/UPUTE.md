# Planner server: postavljanje korak po korak

Server je mali program na Cloudflareu. Radi tri stvari: šalje podsjetnike i kad je Planner zatvoren, čita recept sa slike i čita stranice recepata.

**Gdje je što:** aplikacija je na GitHubu (GitHub Pages), podaci i prijava su na Firebaseu, server je na Cloudflareu. **Na Firebaseu ne treba ništa mijenjati**, `firestore.rules` su ista kao u v4.

## 1. Objavi novu verziju Plannera
1. U Planneru: **Postavke → Sigurnosna kopija → Preuzmi kopiju**.
2. Raspakiraj zip. Na github.com/hrvojekladnicki/Planner: **Add file → Upload files**, povuci **sav sadržaj** raspakirane mape (i podmape `fonts`, `server`, `tests`, `.github`), pa **Commit changes**.
3. Na kartici **Actions** pričekaj zelenu kvačicu kod *pages build and deployment*.
4. Otvori Planner i osvježi s **Ctrl+Shift+R**. Na mobitelu ga potpuno zatvori i ponovno otvori. Lijevo dolje treba pisati **Sinkronizirano**.

Planner sada radi. Ostalo uključuje obavijesti i recept iz slike.

## 2. Otvori račune
1. **Cloudflare** (besplatan plan): dash.cloudflare.com/sign-up. Potvrdi e-mail.
2. **Claude API** (samo za recept iz slike): platform.claude.com. Dodaj malo kredita, isključi automatsku nadoplatu i postavi mjesečni limit u **Spend limits**. Zatim u **API keys** napravi ključ `planner`.

## 3. Objavi server
Treba **Node.js 22.19 ili noviji** (`node --version`). U terminalu (WSL ili PowerShell) uđi u raspakiranu mapu `server`:

```bash
cd putanja/do/Planner/server
npm install
npx wrangler login
npx wrangler deploy
```

- `login` otvara preglednik, klikni **Allow**.
- `deploy` kod prvog puta može pitati za ime `workers.dev` poddomene. Odaberi bilo što, npr. svoje ime. Bazu napravi sam.
- Na kraju ispiše adresu, npr. `https://planner-server.tvoje-ime.workers.dev`. **Kopiraj je.**

Ako javi da nedostaje `database_id`: pokreni `npx wrangler d1 create planner-server`, dobiveni `database_id` dodaj u `wrangler.jsonc` pokraj `database_name` i ponovi `npx wrangler deploy`.

## 4. Upiši tajne
Svaka naredba pita za vrijednost, zalijepi je i pritisni Enter. Ne upisuj ih ni u jednu datoteku, repo je javan.

```bash
npx wrangler secret put ALLOWED_EMAILS
npx wrangler secret put ANTHROPIC_API_KEY
```

- `ALLOWED_EMAILS`: Gmail kojim se prijavljuješ u Planner. Za više osoba odvoji zarezom. Nitko drugi ne može koristiti server.
- `ANTHROPIC_API_KEY`: ključ iz koraka 2. Bez njega obavijesti rade, a recept iz slike ne.

Provjera: otvori adresu servera u pregledniku. Oba polja trebaju biti `true`.

## 5. Poveži Planner sa serverom
1. Na GitHubu otvori `config.js` i klikni olovku.
2. Upiši adresu između navodnika: `window.PLANNER_SERVER = 'https://planner-server.tvoje-ime.workers.dev';`
3. **Commit changes** i pričekaj minutu-dvije.

## 6. Uključi i isprobaj
1. Na **svakom** uređaju: zvonce → **Javi mi i kad je Planner zatvoren** → dopusti obavijesti → **Pošalji probnu obavijest**.
   Na iPhoneu prvo dodaj Planner na početni zaslon (Dijeli → Dodaj na početni zaslon) i otvori ga odande.
2. Dodaj "danas u 18:05 proba" s vremenom nekoliko minuta unaprijed, zatvori Planner i pričekaj.
3. **Kuharica → Slikaj recept**.

## Ako nešto ne radi
| Poruka | Rješenje |
|---|---|
| Ovaj Google račun nema pristup serveru | E-mail u `ALLOWED_EMAILS` nije isti kao u Planneru |
| Server nije dostupan | Provjeri adresu u `config.js` (bez razmaka, počinje s `https://`) |
| API ključ nije ispravan / nema kredita | Ponovi `npx wrangler secret put ANTHROPIC_API_KEY` ili dodaj kredit |
| Probna obavijest ne stiže | Dopusti obavijesti pregledniku u postavkama mobitela i isključi štednju baterije za njega |

Zapisi servera uživo: `npx wrangler tail`.

## Dobro je znati
- Obavijest stigne unutar otprilike minute od zadanog vremena.
- Na serveru su samo nazivi i vremena nadolazećih podsjetnika. Slika recepta se šalje Claude API-ju i ne sprema se na server.
- Limit je 30 slika dnevno (`DAILY_SCANS` u `wrangler.jsonc`).
- Podsjetnike šalje samo tvoj planner, ne i oni koje su drugi podijelili s tobom.
- Kod idućih verzija nemoj prebrisati `config.js`, inače ponovno upiši adresu.
