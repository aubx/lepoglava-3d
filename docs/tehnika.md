# Kako je izgrađena 3D vožnja Lepoglavom

[Priča o nastanku](../README.md) · [Vodič za početnike](vodic.md) · [Izvori i bilješke o provjerama](biljeske.md)

**Prvo pokretanje** · [Naredbe za lokalnu probu](#lokalno-pokretanje-i-provjere) · [Dodavanje ulice](ulice.md) · [Objava](objava.md)

## Jedan pogon, dva grada

[Postupak izgradnje](../build.mjs) pomoću alata esbuild sastavlja Lepoglavu iz izvornih modula igre [Pregrada Vožnja](../engine/). Zajednički su prikaz u Three.js-u, Fićo i Ferguson (IMT 539), ovjes, mjenjač, zvuk, kamere, izbornici, komande i oporavak nakon gubitka grafičkog konteksta. Traka učitavanja i procjena vremena dijele isti spremnik iz Pregrade. Na niskim zaslonima provjerite prekriva li sličice vremena.

Pogon je uključen u repozitorij. [Početna stranica](../src/index.php) pokreće [učitavanje](../engine/opening.js), zatim [glavnu petlju](../engine/main.js). Ona učitava [lokalni svijet](../src/world.js). [Vođena ruta](../engine/tour.js), [karta](../engine/navigation.js) i [kamera](../engine/camera.js) izravno uvoze [podatke Lepoglave](../src/route-data.js). Za drugi grad počnite od tih podataka, zatim promijenite gradnju prizora i sadržaj stranice. Vozila, način prikaza i učitavanje zadržite.

[Lokalna pročelja](../src/frontages.js), [crkva](../src/church.js) i [čipka na Fići](../src/lace.js) daju mjestu prepoznatljiv izgled. Za živice, stabla, vozila i zapreke ponovno se koriste modeli iz Pregrade. Prilagođavaju se položaj, veličina i raspored.

### Gdje mijenjati kod

| Mapa | Namjena |
| --- | --- |
| [src/](../src/) | Zgrade, ceste, tlo, kamere, oznake i posebnosti Lepoglave |
| [engine/](../engine/) | Izdvojeni dijelovi Pregrade, uključujući vozila i predloške sučelja |
| [tests/](../tests/) | Provjere geometrije, vožnje i prikaza |
| [deployment/](../deployment/) | Skripte održavatelja za postojeći poslužitelj |
| [docs/](./) | Objašnjenja, izvori i snimke igre |

U prvoj verziji skripta je pri svakoj izgradnji tražila i zamjenjivala dijelove Pregradina koda. Kad je Pregrada dobila novu traku učitavanja, te su zamjene prestale raditi. Zadržali smo jedan [mjerač učitavanja](../engine/loading-meter.js) i uklonili zamjene teksta iz izgradnje. Sada uređujete datoteke koje igra izravno uvozi. Izmjene u Pregradi ovdje se ne primjenjuju automatski.

Uklonili smo objekte koji pripadaju samo Pregradi, primjerice kunagorsku cestu i kostelski bazen. Na ovoj dionici nema jezera, pa ovjes više ne računa plovnost. I dalje provjerava podlogu ispod svakog kotača. [Test prijelaza na travu](../tests/suspension.test.mjs) pokazuje kako provjeriti nagib i trenutak kad obje osovine napuste kolnik.

Naredba `node build.mjs --analyze` prikazuje veličinu paketa i 20 najvećih doprinosa. Za svaku JavaScript datoteku u korijenu mapa `src/` i `engine/` koja ne pridonosi igri, učitavanju ni pozadinskom radniku ispisuje upozorenje. Prije uklanjanja provjerite koristi li se u testu ili se učitava zasebno. Izgradnja će se prekinuti ako u paket uđu poznate datoteke pregradskog terena poput `hills.json`. Poslužite samo izgrađenu mapu `dist/`.

## Od karte do kotača

**1. Pripremite podatke.** Povežite [prvu](https://www.openstreetmap.org/way/88201522) i [drugu dionicu](https://www.openstreetmap.org/way/1456267696) do [prijelaza pred crkvom](https://www.openstreetmap.org/node/2188642770). © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). U [podacima rute](../src/route-data.js) već su pripremljene trojke `[x, z, y]`. Za drugi grad pretvorite koordinate karte i visinskog rastera u isti metrički sustav, oduzmite ishodište i zakrenite ravninu prema početnom pravcu. U Lepoglavi je nula kod Doma kulture, os X pokazuje prema njegovu pročelju, a Y je relativna visina.

**2. Provjerite nagib.** Bilinearnom interpolacijom iz [DGU-ova rastera](https://geoportal.dgu.hr/cms/podaci-i-servisi/) RH_ELEV_106 dobiveno je oko 240,26 m kod Doma i 232,05 m na prijelazu. [Okolni teren](../src/corridor.js) koristi 20 × 21 uzorak u razmacima od 16 m. Takva mreža ne može odrediti visinu rubnika. Nju treba zadati u presjeku ulice.

**3. Izvedite rubove iz iste osi.** [Funkcije za zaobljivanje](../engine/road-curve.js) povezuju pravce. Stacionaža je udaljenost duž osi, ovdje negativna prema crkvi. `centreAt(s)` vraća točku i jediničnu tangentu `(dx, dz)`. Za bočni odmak `b` funkcija `offsetAt` vraća `(x + b × dz, z − b × dx)`. Tako kolnik, nogostup i tragovi guma prate isti zavoj. Obratno, `roadStation(x,z)` nalazi najbliži odsječak. Prvotni spoj kod rampe naglo je mijenjao smjer za oko 10°. Prijelaz smo razvukli duž parkirališta.

**4. Odvojite cilj od granice modela.** Do sredine prijelaza ima 288,2 m. Uz `churchStop = churchStation + 4.6` obilazak završava 4,6 m ranije. Ručno nastavite preko prijelaza. Na otvorenom se može prijeći preko nogostupa do trave. Na tri kraja cesta [zapreke](../src/road-ends.js) imaju vidljivu prečku i odgovarajuću prepreku u modelu sudara.

## Kako provjeriti ono što se vidi

Za [devet usporednih pogleda](biljeske.md#dvostruka-provjera-ulice) otvorite Google Street View iz listopada 2025. i Apple Look Around gdje je dostupan. Datum Appleovih snimaka nije bio prikazan. Uskladite kut zgrade, rubnik i najbliži stup. U [localViews](../src/route-data.js) spremite položaj, visinu, smjer, nagib i vidno polje. Pri 1024 × 640 piksela vodoravni kut od 90° odgovara okomitom od oko 64°. Kod Doma smo kameru poravnali s rubnikom jer su se položaj panorame i os na karti razlikovali. Ponovite kadar u suprotnom smjeru, po suncu i snijegu.

Kod Doma kulture nacrt prikazuje dva kraka s po osam uspona. Panorame iz listopada 2025. upućuju na dulji donji krak. U igri donji krak ima 12 uspona, gornji šest. Iz nacrta smo zadržali visinu uspona od 17 cm i podest od 1,55 m. Položaji zida, stuba, žardinjere, stupa i paketomata određuju prolaz od parkirališta. U kasnijoj doradi vidljivi zid s platnom skraćen je sa 7,35 m na procijenjenih 5,08 m, a krilo dvorane uvučeno iza kosog spoja. Točne izvedene mjere ostaju za terensku provjeru. [Gradski nacrt](https://www.lepoglava.hr/uploads/dokumenti_2023/Prilog%207.%20Tehnicka%20dokumentacija%20%20-%20Adaptacija_TKIC.pdf#page=22) · [Panorama prilaza](https://www.google.com/maps/@?api=1&map_action=pano&pano=5DI_xvRw3tLXIaKG1zx8xA&heading=119&pitch=-2&fov=90) · [Tlocrt](../src/hall-plan.js) · [Stubište](../src/hall-stairs.js)

**Prilazi.** Provjerite najvišu vidljivu plohu, podlogu koju osjećaju kotači i prepreke koje zaustavljaju vozilo. [Geometrijske provjere](../tests/route.test.mjs) uspoređuju visine na 96 mjesta ispred trijemova te ispituju bočne stranice stuba, kutove i prolaz uz grmlje. U [indeks podloge](../src/world-street.js) uključite rubnik. Obojena crta na kolniku ne smije podizati kotač.

| Prva stuba i prilaz | Završetak zida uz živicu |
| --- | --- |
| ![Prva stuba i prilaz](slike/stube-poslije.webp) | ![Završetak zida uz živicu](slike/grm.webp) |

**Sjene.** U ranoj verziji sjene su se naglo pojavljivale oko 22. i 43. metra. [Prikaz svijeta](../src/world.js) sada poravnava pomake s mrežom piksela karte sjena. Sjene postupno blijede između 28 i 54 m od kamere. Za pomak kamere do 24 m i još 2 m rezerve poluširina karte iznosi 80 m. Ista tekstura pokriva veću površinu pa su rubovi mekši. Vozilo kojim upravljate ima zasebnu sjenu i ostaje izvan statične karte sjena.

![Parkirani automobili uz Dom kulture u vožnji](slike/sjena.webp)

Promatrajte iste automobile prije i poslije 22. metra. Jedna slika ne pokazuje skok sjene.

**Prelet.** U [localFlight](../src/route-data.js) zadani su vrijeme, položaj, smjer, nagib, vidno polje, najmanja širina kadra i bočni nagib. [Kamera](../engine/flight.js) glatko povezuje položaje. Nakon 19 sekundi završava točno u pogledu za vožnju koji ovisi o omjeru zaslona. Test provjerava pet omjera. Uz smanjeno kretanje ili u lakšem prikazu prelet se preskače.

### Provjera izbliza

- U ručnoj vožnji krenite ravno od Doma kulture i skrenite ulijevo u igri. Kotači prelaze preko rubnjaka, ovjes reagira na promjenu visine, a vozilo zaustavlja niski kameni zid ispod živice. Na suprotnoj strani provjerite ogradu uz stubište. Na otvorenim dijelovima može se prijeći na oba nogostupa. Na otvorenoj površini provjerite možete li prijeći s ceste preko nogostupa na travu i vratiti se. Ponovite vožnju Fićom i Fergusonom. Granicu čine čvrste prepreke i vanjski rub terena. Vođenu vožnju provjerite zasebno do prijelaza kod crkve.
- Otvorite `?vrijeme=sunce&pogled=rub-zavoj`, zatim `rub-kuca` i `rub-trgovina`. Provjerite spaja li se podnožje na uglu bez visinske razlike, zaklanja li travnjak prozore, završava li odvod uz tlo i vidi li se završni rub opločenja. Visina podnožja zajednička je svim zidovima pojedine zgrade. U vrtu uz zavoj nagib je procijenjen zbog grube mreže visinskih podataka.
- U izborniku **Ugođaj** i na početnom odabiru vremena provjerite četiri različite sličice. Za sva godišnja doba i sve četiri inačice opcije **Trenutno** koristite isključivo isti pogled `pogled=naslovnica`. Fićo, prijelaz i zvonik moraju ostati na istim mjestima. Za ljeto, jesen i zimu postavite `vrijeme=sunce`, `jesen` i `snijeg`. Za **Trenutno** koristite `vrijeme=sunce&sat=16:00&oblaci=46`, `vrijeme=jesen&sat=16:00&oblaci=63`, `vrijeme=snijeg&sat=09:00&oblaci=57` ili `vrijeme=bozic`. Sličica se bira po kalendaru za Zagreb, bez snimke uživo. Ponovite snimanje u igri bez kontrola pri 768 × 384 i spremite kao WebP pri 384 × 192 u `src/weather-*.webp`.

| Pretraga odredišta na karti | Ferguson pred zaprekom |
| --- | --- |
| ![Pronađena crkva](slike/karta.webp) | ![Zaustavljanje na kraju odvojka](slike/ograda.webp) |

## Lokalno pokretanje i provjere

Uz Node.js 24 i PHP 8.5 krenite iz korijena repozitorija.

```sh
npm ci
npm run build
npm test
npm exec -- playwright install chromium
npm start
```

Na zajedničkom računalu Forge postavite `DRIVE_TEST_JOBS=1` i `DRIVE_TEST_ANGLE=gl`. Ispred svake naredbe za provjeru stavite `flock /tmp/pregrada-tour-tests/0.lock` kako bi se provjere iz različitih kopija projekta izvršavale jedna po jedna. Za naredbu sa spremanjem slika upišite ga odmah prije riječi `node`.

Otvorite [lokalnu vožnju](http://127.0.0.1:8094/lepoglava/). U drugom terminalu iz korijena repozitorija pokrenite provjere jednu po jednu.

```sh
node tests/check.mjs http://127.0.0.1:8094/lepoglava/
node tests/check.mjs http://127.0.0.1:8094/lepoglava/ --barriers
node tests/check.mjs http://127.0.0.1:8094/lepoglava/ --edges
LEPOGLAVA_SHOTS="../snimke-lepoglave" node tests/check.mjs http://127.0.0.1:8094/lepoglava/ --capture
```

[Provjera u Chromiumu](../tests/check.mjs) obuhvaća učitavanje, ručnu i vođenu vožnju, promjenu vozila i emulaciju dodira. Opcija `--barriers` provjerava zaustavljanje obaju vozila pred svakom zaprekom. Opcija `--edges` u deset kadrova traži manje od 5 % zelenih piksela na odabranim dijelovima opločenja i najmanje 70 % na označenim kosinama. Tako otkriva i suprotnu pogrešku, beton na mjestu travnjaka. Za novi grad odredite vlastite uzorke. Opcijom `--capture` spremite kadrove za pregled prohodnosti i spojeva izbliza.

| Prije popravka | Nakon spajanja sa zajedničkim prikazom | Dodirne komande |
| --- | --- | --- |
| ![Traka preko sličica](slike/prije.webp) | ![Razmak ispod sličica](slike/sada.webp) | ![Štedljivi prikaz i komande na dnu zaslona](slike/dodir.webp) |

U emulaciji pri 390 × 664 traka je prekrivala 22 piksela sličica. Sada je razmak 12 piksela. Provjerite i dvoredni opis, okretanje zaslona i ponovni pokušaj učitavanja. Zadani cilj je 60 sličica u sekundi. Igra poštuje spremljene postavke i ograničenje od 30 pri oporavku. Zvuk je uključen, ali preglednik može čekati prvi dodir ili pritisak tipke.

## Što se može zaključiti iz mjerenja

Nakon dodavanja ukrasa na Fiću, zapreka i novih pogleda vršni je uzorak u prvoj probi dosegnuo 69,4 MiB u vožnji. Potom je izgradnja terena preuređena da obrađuje red po red, a dio boja u štedljivom prikazu pohranjen je u bajtovima. [Parkirana vozila](../src/fleet.js) u tom prikazu koriste samo `silver.glb` s dvije pojednostavljene razine detalja. Puni prikaz dodaje još dva modela.

U ponovljenoj usporedbi te dorade 1. siječnja 2027. Chrome je emulirao iPhone 14 uz sunce i štedljivu grafiku. Redoslijed je bio nova, prethodna, prethodna, nova inačica. Svakih 100 ms zbrojeni su tadašnji uzorci zauzete memorije JavaScripta i podatkovnih međuspremnika. Tablica prikazuje raspon dvaju prolaza po inačici.

| Mjerenje | Prije | Poslije |
| --- | ---: | ---: |
| Vrh pri pokretanju | 47,8–64,7 MiB | 49,5–56,3 MiB |
| Vrh do 60 m vođene vožnje | 61,2–66,9 MiB | 64,4–65,3 MiB |
| 95. percentil razmaka poziva `requestAnimationFrame` | 16,7 ms | 16,7–16,8 ms |

### Provjera nakon izdvajanja pogona

Usporedili smo prvu samostalnu inačicu `bb8ac2a` i očišćeni pogon s istim postavkama i izvorom materijala. Glavna skripta smanjila se s 1 403 405 na 1 362 432 bajta. Za oba vozila usporedili smo ukupno 14 400 koraka simulacije uz jednake naredbe na cesti i travi. Položaj, brzina, kut vozila i rad ovjesa podudarali su se.

U Chromeu na Macu ponovili smo prethodno mjerenje s emulacijom iPhonea 14. Svaki je prolaz počeo u novom pregledniku. Redoslijed je bio stara, nova, nova, stara, stara, nova inačica. Tablica prikazuje najmanji i najveći rezultat po inačici.

| Mjerenje | Prva samostalna inačica | Očišćeni pogon |
| --- | ---: | ---: |
| Vrh pri pokretanju | 54,46–58,49 MiB | 53,65–57,16 MiB |
| Vrh do 60 m vođene vožnje | 65,39–66,07 MiB | 63,73–66,66 MiB |
| Nakon prisilnog čišćenja memorije | 27,13–27,18 MiB | 26,81–26,87 MiB |
| 95. percentil razmaka poziva `requestAnimationFrame` | 16,7 ms | 16,7 ms |

**Stabilnost na telefonu ostaje otvoreno pitanje.** Najviši uzorak u vožnji porastao je za 0,59 MiB. Manja skripta i manja potrošnja nakon čišćenja ne jamče niži vrh. Ova provjera obuhvaća samo dio memorije preglednika. Na istom fizičkom telefonu usporedite ukupnu memoriju i trajanje kadrova pri hladnom pokretanju i u vožnji. Ponovite povratak iz druge aplikacije. Ako vrhovi prelaze početne granice ili se odziv pogorša, zadržite probnu verziju i [smanjite opterećenje](biljeske.md#pravilo-za-stabilno-izdanje).


### Protokol za stvarni telefon

1. Zapišite oznaku verzije, uređaj, sustav, preglednik i alat za mjerenje. Spojite telefon na računalo. U profileru sustava odaberite proces prikaza te stranice. Zatvorite ostale kartice i koristite isti način mjerenja u svim prolazima.
2. Uključite snimanje memorije i trajanja kadrova prije hladnog pokretanja. Prvu dionicu završite kad vozilo prihvati komande. Zatim odvezite prvih 60 m, cijeli obilazak i povratak. Nakratko prijeđite u drugu aplikaciju i vratite se. Zabilježite gubitak položaja ili ponovno učitavanje.
3. Isprobajte staru i novu verziju dvaput, drugi put obrnutim redom. Usporedite najveću potrošnju i 95. percentil trajanja kadra za svaku fazu. To je trajanje koje premašuje samo najsporijih 5 % kadrova. Ne mijenjajte vrijeme, vozilo, prikaz ni ograničenje sličica. Ako alat mjeri samo JavaScript, ukupnu memoriju označite kao neizmjerenu.

| Verzija i uređaj | Uvjeti | Pokretanje · vrh i p95 | Vožnja · vrh i p95 | Povratak |
| --- | --- | --- | --- | --- |
| Primjer obrasca · [commit, telefon, OS, preglednik] | Fićo, sunce, štednja, 60 FPS | [MiB] / [ms] | [MiB] / [ms] | [isti položaj ili prekid] |
