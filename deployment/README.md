# Upute za agenta na novom hostingu

[Odabir hostinga i primjeri poruka](../docs/objava.md) · [Lokalna provjera](../docs/tehnika.md#lokalno-pokretanje-i-provjere)

Za lokalni razvoj preskoči ove korake. Primijeni ih kad korisnik odabere hosting i odobri postavljanje igre.

1. **Radi u korisnikovoj kopiji.** Zabilježi granu, commit i lokalne izmjene. Slijedi [lokalne provjere](../docs/tehnika.md#lokalno-pokretanje-i-provjere). Provjeri koju je adresu korisnik odabrao i kome je dopustio pristup.
2. **Provjeri mogućnosti hostinga.** Provjeri podršku za HTTPS, PHP 8.5 i usmjeravanje zahtjeva na jednu PHP skriptu. Node.js na hostingu nije potreban ako prenosiš gotovu mapu `dist/`. [Razvojni poslužitelj](https://www.php.net/manual/en/features.commandline.webserver.php) koji pokreće `npm start` koristi samo lokalno.
3. **Prilagodi adresu i izgradi igru.** Za `https://primjer.hr/voznja/` postavi `$mount` na `/voznja` u [src/router.php](../src/router.php) i `LEPOGLAVA_PUBLIC_URL` na punu adresu sa završnom kosom crtom u postavkama hostinga. Ako zadržiš `/lepoglava/`, ne moraš mijenjati `$mount`. U radnoj kopiji s Node.js 24 pokreni `npm ci` pa `npm run build`. Pokreni `php -l` za svaku PHP datoteku u `dist/`.
4. **Pripremi zasebnu probu.** Prije prijenosa postavi zaštitu pristupa za cijelu putanju. Ako to nije moguće, prijavi ograničenje i pričekaj dogovor. Prenesi samo sadržaj `dist/`, uključujući `.encoded/`, licence i autore. Po mogućnosti ga smjesti izvan javne mape. Zahtjeve za `/voznja/` i sve adrese ispod nje interno usmjeri na izgrađeni `router.php`. Sačuvaj izvornu adresu zahtjeva u `REQUEST_URI`. Prilagodi prefiks odabranoj putanji. Zadrži postojeću stranicu i prethodno izdanje.
5. **Provjeri stvarnu adresu.** Provjeri da bez prijave nisu dostupni ni stranica ni datoteke igre. Zatim se prijavi. Pokreni vožnju, isprobaj komande i otvori pomoć. Provjeri učitavanje `drive.js`, `mobile/opening.js`, `mobile/drive.js`, modela, zvuka i `vrijeme.php`. Zahtjev za skriptu mora vratiti JavaScript. [Vremenski podaci](../src/vrijeme.php) ostaju prazni dok ne povežeš lokalni izvor mjerenja.
6. **Prije javne objave** provjeri [prava za materijale](../LICENSING.md), [memoriju i trajanje kadrova na stvarnom telefonu](../docs/tehnika.md#protokol-za-stvarni-telefon) i dogovorenu vidljivost. Ako mjerenja nedostaju ili prelaze granice, zadrži probnu inačicu. Nakon odobrene objave provjeri igru bez prijave, zabilježi objavljeni commit i u korisnikovu kopiju spremi upute za objavu i povratak na prethodno izdanje. Izostavi pristupne podatke.

## Ako nešto ne radi

- **Na računalu se igra otvara, a na iPhoneu ostaje traka učitavanja.** [Početna stranica](../src/index.php) za iPhone koristi dodatnu putanju `mobile/`. To nije zasebna mapa. Provjeri da [usmjerivač](../src/router.php) dobiva cijelu putanju i da poslužitelj ne vraća HTML umjesto skripte.
- **Na novoj adresi dobivaš 404.** Usporedi putanju u pregledniku, pravila hostinga i `$mount`. Promjena samo varijable `LEPOGLAVA_PUBLIC_URL` mijenja podatke za dijeljenje poveznice, ali ne mijenja usmjeravanje.
- **Nova inačica ne radi nakon objave.** Vrati prethodni provjereni paket i njegove postavke. Ponovi provjeru na istoj adresi. Kod prve objave bez prethodne inačice povuci neispravnu objavu i vrati prijašnje stanje hostinga.

## Samo za održavatelja izvorne igre

[Prijašnje skripte i postavke](https://github.com/aubx/lepoglava-3d/tree/ed97184933af8a8ea6224d0f173a9f224bd71497/deployment) i [tadašnji postupak objave](https://github.com/aubx/lepoglava-3d/blob/ed97184933af8a8ea6224d0f173a9f224bd71497/docs/objava.md) ostaju u povijesti Gita. Ovise o točno određenom poslužitelju, administratorskim ovlastima i konfiguraciji drugih aplikacija. Za održavanje izvorne instalacije čuvaj ih odvojeno od novih projekata. Nemoj ih pokretati na novom hostingu.
