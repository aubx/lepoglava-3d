# Rad na vožnji Lepoglavom

## Rad s osobom koja ne programira

- Preuzmi tehnički dio posla. Iz opisa mjesta pronađi trasu, pripremi radnu kopiju, pokreni igru, izradi dogovorenu izmjenu, provjeri je i popravi nedostatke. Ne traži od korisnika da crta rutu, čita kod ili izvršava naredbe koje možeš izvršiti sam.
- Ako su dvije lokacije jednako vjerojatne, pokaži ih na karti. Za nedavnu promjenu koju ne prikazuju dostupni izvori objasni koja bi nova fotografija pomogla. Ostale dijelove nastavi samostalno.
- Prvo pokaži rezultat, poveznicu za probu ili snimke i kratko objasni što radi, što si popravio i što još nije provjereno. Tehničke rezultate navedi zasebno. Ako nemaš pristup telefonu, mjerenju ili izvoru, jasno označi što nedostaje. Poštuj dogovoreni opseg i vidljivost probne verzije.

## Samostalne kopije i hosting

- Razvijaj igru lokalno u korisnikovoj kopiji. Ne pretpostavljaj da postoji hosting. Ne traži pristup izvornom poslužitelju i ne preuzimaj stare skripte za objavu. Za novi hosting slijedi [upute za agenta](deployment/README.md).
- Slijedi [upute za probu i hosting](docs/objava.md). Lokalnu adresu ponudi samo na računalu na kojem igra radi. U oblaku provjeri podržava li alat privatni pregled. Inače pokaži snimke i predloži kako omogućiti vožnju. Za objavu koristi samo odobreni hosting, adresu i vidljivost.

## Prije izmjene

- Zabilježi granu, commit i lokalne izmjene. Sačuvaj tuđi rad. Ovaj je repozitorij samostalan. Ostavi Tour, Tour2 i njihov poslužiteljski sadržaj netaknutima.
- Pročitaj [upute za pokretanje](docs/tehnika.md#lokalno-pokretanje-i-provjere). U korijenu koristi Node 24 i PHP 8.5. Za prvu probu pokreni `npm ci`, `npm run build` i `npm start`. Provjeri [lokalnu igru](http://127.0.0.1:8094/lepoglava/). Nakon izmjene izvora ponovi izgradnju. Mapa `dist/` nastaje automatski.
- Za vidljivu izmjenu prije rada snimi postojeću igru. Prije provjera i objave pokaži na jednoj slici označene kadrove prije i poslije uz isti uređaj, kut, vrijeme i grafiku. Za pripremu prijedloga izgradi samo ono što je potrebno za snimanje. Za ostale izmjene usporedi ponašanje uz jednake ulaze.

## Što uređivati

- U `src/` su lokalna geometrija, trasa, materijali i stranica. U `engine/` su vozila, način vožnje, sučelje, kamere i optimizacije. Prije izrade objekta potraži postojeći model. Za raslinje i uličnu opremu prilagodi vrstu, mjerilo i položaj.
- Za [novu ulicu](docs/ulice.md) iz naziva polazišta i cilja pronađi trasu na karti. Za plan i provjeru prepoznatljivih građevina koristi aktualni GPT Astra u načinu Persistent kad je dostupan. Za ponavljajuće poslove možeš koristiti Sol prema [planu rada](docs/plan.md). Zapiši izvore, odluke i nepoznanice izvan razgovora.

## Kada prihvatiti prizor

- Za svaku izmjenu ulice u igri provjeri [Google Street View i Apple Look Around](docs/biljeske.md#dvostruka-provjera-ulice) iz oba smjera. Pri svakom prikazu napretka uz igru pokaži isti pogled na ulicu ili službenu poveznicu. Uskladi položaj i visinu kamere, smjer, vidni kut i omjer slike. Zapiši datum snimanja odvojeno od datuma pregleda, nedostupne kutove i procjene. Izvorne fotografije i panorame drži izvan Gita i igre.
- Primijeni [provjeru iz tri udaljenosti](docs/biljeske.md#provjera-iz-tri-udaljenosti). Ponovi isti kadar po suncu i snijegu. Za svaki nedostatak sačuvaj kadar i dodaj provjeru kojom ga možeš ponovno otkriti.
- Ulaz pregledaj od nogostupa do vrata, odozgo i iz visine rubnjaka u povratku. Provjeri oba ruba prilaza, cijelu širinu prve stube, unutarnje kutove i završetke zidova. Usporedi najvišu vidljivu plohu s podlogom kotača. Pokreni `--edges` i pregledaj snimke.
- Pri izmjeni ceste provjeri parkirana vozila uz prijelaze, oba kraja obilaska u ručnoj vožnji, kartu, sjene u kretanju i kameru pri vožnji unatrag. Isprobaj zapreke s oba vozila.
- Za promjenu naslovnice provjeri položaj auta i zvonika uz traku učitavanja na računalu, tabletu i telefonu. Za sličice vremena zadrži isti položaj kamere i auta u svim godišnjim dobima.

## Provjere i predaja

- Odaberi [provjere prema zahvatu](docs/tehnika.md#koju-provjeru-pokrenuti). Na Forgeu pokreći samo jednu provjeru ili snimanje odjednom uz `DRIVE_TEST_JOBS=1`, `DRIVE_TEST_ANGLE=gl` i zajedničko zaključavanje. Primjer je `flock /tmp/pregrada-tour-tests/0.lock npm test`.
- **Memorija i trajanje kadra obvezne su granice.** Usporedi pokretanje i vožnju zasebno na istom fizičkom telefonu prema [protokolu](docs/tehnika.md#protokol-za-stvarni-telefon). Sačuvaj štedljivi prikaz i oporavak nakon gubitka grafičkog konteksta. Ako mjerenja nedostaju ili prelaze granice, izdanje ostaje probno. Emulaciju i simulator prijavi odvojeno.
- Pregledaj razlike i pokreni `git diff --check`. Navedi provjereni commit, naredbe, rezultate i otvorena pitanja. Pri objavi provjeri inačicu na dogovorenoj adresi prije i nakon promjene. Promjena uputa sama po sebi ne traži objavu igre.
