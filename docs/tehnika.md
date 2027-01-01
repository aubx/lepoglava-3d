# Kako je izgrađena 3D vožnja Lepoglavom

[Početak](../README.md) · [Vodič za početnike](vodic.md) · [Izvori i bilješke o provjerama](biljeske.md)

**Ovo su tehničke upute za agenta i programere.** Možete ih prepustiti agentu i nastaviti s [vodičem za početnike](vodic.md). Ako želite isprobati postojeću igru u vlastitoj kopiji, pošaljite mu ovu poruku.

> Pripremi i pokreni igru prema docs/tehnika.md. Instaliraj što nedostaje u radnoj kopiji. Provjeri otvara li se igra, pokreni primjenjive testove i pokaži mi snimku vožnje. Ako nešto zapne, istraži uzrok i ponovi provjeru. Pripremi pregled prema docs/objava.md i reci što još nije provjereno.

[Veće karte na mobitelu](#veće-karte-na-mobitelu) · [Naredbe za lokalnu probu](#lokalno-pokretanje-i-provjere) · [Dodavanje ulice](ulice.md) · [Objava](objava.md)

## Veće karte na mobitelu

Iz [Pregrade](https://apps.pregrada.info/tour/) preuzeli smo optimizacije za veće karte. U Lepoglavi se od Doma kulture do prijelaza kod crkve vozimo oko 288 metara. U Pregradi se s trga može krenuti prema Kostelu, Sopotu ili Vinagori. Koliko toga mobitel mora pripremiti za takvu vožnju?

### Koliko je velika karta Pregrade

Na punoj karti 1. siječnja 2027. izbrojili smo **181 dionicu ukupne duljine 153,2 km**. Dionice nose 152 različita naziva, a na karti se mogu odabrati 63 polazišta. Jedna ulica može imati nekoliko dionica, a neki nazivi označavaju prilaze ili naselja.

Na karti su **3 244 obrisa građevina**. Obris je tlocrt kuće, gospodarske zgrade, drugog objekta ili samo jednog dijela zgrade.

**Koliko je modela detaljno izrađeno?** Za najmanje **690 obrisa** postoji zaseban model ili pojedinačno razrađeno pročelje. Na popisu detaljnih modela u gradskom dijelu pronašli smo 342 obrisa s karte. Na jugu smo za još 348 građevina zabilježili detalje pročelja, uključujući 1 013 prozora, 248 vrata i 143 balkona. Ostala područja vode drukčije popise pa iz ukupnog broja obrisa ne možemo izračunati koliko je tipskih modela na cijeloj karti.

**Primjer s južnih cesta.** U jednom skupu od 1 388 građevina ima 696 kuća, 455 gospodarskih zgrada, 234 šupe i 3 hale. Od tih **696 kuća**, za **217** je posebno zabilježen raspored detalja na pročelju. Za preostalih **479** takvog zapisa nema. Igra se služi zajedničkim pravilima za raspored otvora, a oblik krova, boja i drugi detalji mogu se razlikovati od kuće do kuće.

Uz južne ceste zabilježeno je i 221 mjesto za prometne znakove, ogledala i pokazivače brzine te 11 nadstrešnica na autobusnim stajalištima.

Uz zadane postavke na iPhoneu igra izostavlja dio sporednih cesta. Tako ostaje **167 dionica, 135,3 km cesta i 2 802 obrisa građevina**. Pregrada je podijeljena na šest područja. Igra detaljno priprema područje u kojem počinje vožnja i njegov neposredni okoliš. Dalje od polazišta zadržava ceste, teren i jednostavnije oblike zgrada i drveća. Lepoglava zasad stane u [jedno područje](../engine/areas.js).

### Koliko memorije troši Pregrada

**Na testnom računalu potrošnja u ljetnoj vožnji smanjila se za oko 56 %.** Mjerenje smo proveli 30. prosinca 2026. u Chromiumu s postavkama za iPhone. Zbrojili smo memoriju grafičkih spremnika, tekstura, JavaScripta i polja podataka. Najviše smo uštedjeli na grafičkim spremnicima, koji su se smanjili s 533 na 231 MB, i teksturama, s 219 na 69 MB.

| Prikaz Pregrade | Prije optimizacije | Poslije |
| --- | ---: | ---: |
| Ljeto | 1 244 MB | 552 MB |
| Božić | 1 422 MB | 613 MB |
| Štedljivi prikaz | 1 134 MB | 505 MB |

### Koliko memorije Safari dopušta jednoj stranici

Da bi oslobodio memoriju, iOS može bez upozorenja ugasiti proces koji u Safariju prikazuje igru. To se može dogoditi čim stranica prijeđe dopuštenu granicu potrošnje memorije. Safari može ponovno učitati stranicu ili prikazati poruku o pogrešci.

Na dva stvarna telefona 30. prosinca 2026. pokrenuli smo praznu testnu stranicu. U jednom pokusu postupno je zauzimala memoriju stranice, a u drugom grafičku memoriju. Zabilježili smo koliko je memorije stranica uspjela zauzeti prije nego što je sustav ugasio proces. **Vrijednosti iz dvaju pokusa ne zbrajaju se.**

| Uređaj | Memorija stranice | Grafička memorija |
| --- | ---: | ---: |
| iPhone 14 Pro Max | 1 632 MiB | 1 600 MiB |
| iPhone 15 Pro | 1 968 MiB | 1 952 MiB |

Na iPhoneu 15 Pro zapis sustava pri prekidu rada navodi granicu od **2 048 MiB za jedan proces**. Na iPhoneu 14 Pro Max imamo samo rezultat pokusa. Testna stranica prikazivala je oznaku MB, a memoriju je zauzimala u koracima od 16 MiB.

**Za igru treba ostaviti rezervu.** [Raspoloživa memorija ovisi i o drugim aplikacijama](https://developer.apple.com/documentation/xcode/diagnosing-issues-using-crash-reports-and-device-logs). Pri učitavanju nove ulice privremeno mogu ostati u memoriji i stari i novi podaci. Zato pri proširenju karte [provjeravamo vršnu potrošnju pri pokretanju i u vožnji](#protokol-za-stvarni-telefon).

U zasebnom pokusu tijekom ljetne vožnje Pregradom na **iPhoneu 15 Pro** mjerili smo koliko još memorije stranica može zauzeti prije nego što sustav ugasi proces. Nakon optimizacija ta je rezerva porasla sa **144 na 752 MiB**. Potrošnju od 552 MB u prvoj tablici izmjerili smo na računalu.

**U simulatoru iPhonea 15 Pro** 1. siječnja 2027. pratili smo memoriju procesa za prikaz stranice i grafiku zajedno. U dva pokretanja sunčane scene zabilježeni su vrhovi od 948 i 851 MiB pri učitavanju te 1 099 i 878 MiB tijekom prvih 15 sekundi vođene vožnje. Ta provjera obuhvaća više vrsta memorije od prosinačke, pa rezultate ne možemo izravno usporediti.

<details>
<summary>Izvori i način brojanja</summary>

Brojke za kartu dobivene su iz inačice Pregrade `289032d6`. Zbrojili smo razmake između uzastopnih točaka svake dionice iz `availableRoads` do vidljivih zapreka, bez udvostručavanja za povratak. Broj naziva ne uključuje neimenovane dionice. Stariji [vodič Pregrade](https://apps.pregrada.info/tour/pomoc/#obuhvat) navodi 145 km i 163 dionice.

Karta spaja pet skupova obrisa (526 + 369 + 292 + 519 + 1 538). Od 361 oznake iz `detailedIds` u gradskom skupu ostaju 342 nakon što izuzmemo pet otvorenih površina i 14 obrisa prenesenih u područje Sopota. U `jugHomeLayer.buildings` brojili smo građevine s barem jednim detaljem u polju `facade`. Posebne modele iz drugih popisa nismo pribrajali. Za prometnu opremu koristili smo `jug-sign-positions.json` i `jug-sign-shelters.json`. Broj vidljivih detalja ovisi o uređaju i udaljenosti kamere.

Prosinačke vrijednosti potječu iz bilježaka o optimizaciji Pregrade i snimaka rezultata pokusa od 30. prosinca 2026. Modeli telefona navedeni su prema podacima osobe koja je provela pokus. Za siječanj smo ponovno izračunali vrhove iz uzoraka procesa WebContent i GPU u simulatoru s iOS-om 27.3. Testirana inačica `b86bf420` imala je istu cestovnu mrežu kao `289032d6`.

</details>

### Što smo primijenili u Lepoglavi

- **Manje privremenih kopija.** [Teren](../src/corridor.js) se priprema red po red. Na iPhoneu [igra](../src/world.js) predaje gotove dijelove ulice grafičkom procesoru i oslobađa privremenu memoriju prije obrade parkiranih vozila. Tako se dva zahtjevna posla manje preklapaju.
- **Manje sitnih spremnika.** U [pokusu zabilježenom u izvornom kodu Pregrade](../engine/lean.js) 40 000 zasebnih spremnika po 500 bajtova zauzelo je u simulatoru iPhonea oko 689 MB, iako su sami podaci imali samo 20 MB. Zato pogon na iPhoneu više modela smješta u zajedničke spremnike. Brojke se odnose samo na taj pokus u simulatoru.
- **Više detalja u blizini.** [Prikaz prema udaljenosti](../engine/visibility.js) zadržava obrise krovova i pročelja dok postupno izostavlja sitne dijelove. Na iPhoneu igra može [sažeti podatke za udaljene dijelove grada](../engine/far.js) ako to preglednik podržava. Dok im se vozilo približava, igra priprema podatke za prikaz. Kad ostanu dovoljno daleko iza vozila, oslobađa grafičku memoriju.
- **Manje teksture.** Na iPhoneu [ograničenje za teksture](../engine/main.js) koje pogon prilagođava iznosi 384 piksela po duljoj stranici, a u štedljivom prikazu 256. Smanjivanje prije učitavanja u grafičku memoriju štedi prostor i tijekom pripreme prizora.
- **Ponovna uporaba modela.** Na mobitelu [parkirani automobili](../src/fleet.js) dijele jedan model u više boja. Na računalu u punom prikazu dostupna su tri modela. Fićo i Ferguson ostaju dostupni za vožnju.
- **Prilagodba u pokretu.** Pri automatskoj razlučivosti u uobičajenom prikazu [pogon](../engine/frame-budget.js) može smanjiti razlučivost 3D prizora i količinu detalja kad vožnja uspori. Karta, natpisi i komande ostaju oštri. Na iPhoneu pogon čeka dva uzastopna razdoblja usporavanja prije smanjenja i 12 sekundi stabilnog rada prije povećanja razlučivosti.

### Što znamo za iPhone 14

Potrošnju za **Lepoglavu** mjerili smo zasebno. U [Chromeovoj emulaciji iPhonea 14](#što-se-može-zaključiti-iz-mjerenja) nakon jedne dorade najviši zabilježeni uzorak pri učitavanju pao je sa 64,7 na 56,3 MiB. U zasebnoj usporedbi nakon uklanjanja suvišnog koda vrh u vožnji porastao je za 0,59 MiB. Mjerili smo samo dio memorije preglednika. **Još nemamo potvrdu kako velika karta radi na stvarnom iPhoneu 14.**

Prije proširenja agent bilježi početno stanje. Nakon izmjene uspoređuje istu vožnju pod jednakim uvjetima i dodatno ispituje novu ulicu. Za stabilno izdanje moraju proći [sva četiri mjerenja na istom telefonu](#protokol-za-stvarni-telefon). Ako uređaj ili mjerenje ukupne memorije nisu dostupni, rezultat ostaje probni.

> Provjeri proširenu kartu na slabijem mobitelu, po mogućnosti na iPhoneu 14. Usporedi pokretanje i istu vožnju prije i poslije izmjene. Skreni u novu ulicu, okreni se, vrati se do polazišta i ponovi vožnju nakon povratka iz druge aplikacije. Provjeri zastajkivanje, nestajanje zgrada i ponovno učitavanje. Ako je potrošnja veća ili prikaz sporiji, pronađi uzrok, popravi ga i ponovi mjerenje. Odvoji rezultate emulacije od stvarnog uređaja.

## Jedan pogon, dva grada

Za 3D prikaz koristimo [Three.js](https://threejs.org/). U [glavnoj petlji](../engine/main.js) `WebGLRenderer` crta svaki kadar, a [world.js](../src/world.js) povezuje ulicu, vozila i rasvjetu. Za rad s kamerama, geometrijom i materijalima korisni su [dokumentacija](https://threejs.org/docs/) i [interaktivni primjeri](https://threejs.org/examples/).

[Postupak izgradnje](../build.mjs) pomoću alata esbuild sastavlja Lepoglavu iz izvornih modula igre [Pregrada Vožnja](../engine/). Zajednički su prikaz u Three.js-u, Fićo i Ferguson (IMT 539), ovjes, mjenjač, zvuk, kamere, izbornici, komande i oporavak nakon gubitka grafičkog konteksta. Traka učitavanja i procjena vremena dijele isti spremnik iz Pregrade. Na niskim zaslonima provjerite prekriva li sličice vremena.

Pogon je uključen u repozitorij. [Početna stranica](../src/index.php) pokreće [učitavanje](../engine/opening.js), zatim [glavnu petlju](../engine/main.js). Ona učitava [lokalni svijet](../src/world.js). [Vođena ruta](../engine/tour.js), [karta](../engine/navigation.js) i [kamera](../engine/camera.js) izravno uvoze [podatke Lepoglave](../src/route-data.js). Za drugi grad počnite od tih podataka, zatim promijenite gradnju prizora i sadržaj stranice. Vozila, način prikaza i učitavanje zadržite.

[Lokalna pročelja](../src/frontages.js), [crkva](../src/church.js) i [čipka na Fići](../src/lace.js) daju mjestu prepoznatljiv izgled. Za živice, stabla, vozila i zapreke ponovno se koriste modeli iz Pregrade. Prilagođavaju se položaj, veličina i raspored.

### Gdje mijenjati kod

| Mapa | Namjena |
| --- | --- |
| [src/](../src/) | Zgrade, ceste, tlo, kamere, oznake i posebnosti Lepoglave |
| [engine/](../engine/) | Izdvojeni dijelovi Pregrade, uključujući vozila i predloške sučelja |
| [tests/](../tests/) | Provjere geometrije, vožnje i prikaza |
| [deployment/](../deployment/README.md) | Upute za agenta koji priprema igru za odabrani hosting. |
| [docs/](./) | Objašnjenja, izvori i snimke igre |

U prvoj verziji skripta je pri svakoj izgradnji tražila i zamjenjivala dijelove Pregradina koda. Kad je Pregrada dobila novu traku učitavanja, te su zamjene prestale raditi. Zadržali smo jedan [mjerač učitavanja](../engine/loading-meter.js) i uklonili zamjene teksta iz izgradnje. Sada uređujete datoteke koje igra izravno uvozi. Izmjene u Pregradi ovdje se ne primjenjuju automatski.

Uklonili smo objekte koji pripadaju samo Pregradi, primjerice kunagorsku cestu i kostelski bazen. Na ovoj dionici nema jezera, pa ovjes više ne računa plovnost. I dalje provjerava podlogu ispod svakog kotača. [Test prijelaza na travu](../tests/suspension.test.mjs) pokazuje kako provjeriti nagib i trenutak kad obje osovine napuste kolnik.

Naredba `node build.mjs --analyze` prikazuje veličinu paketa i 20 najvećih doprinosa. Za svaku JavaScript datoteku u korijenu mapa `src/` i `engine/` koja ne pridonosi igri, učitavanju ni pozadinskom radniku ispisuje upozorenje. Prije uklanjanja provjerite koristi li se u testu ili se učitava zasebno. Izgradnja će se prekinuti ako u paket uđu poznate datoteke pregradskog terena poput `hills.json`. Poslužite samo izgrađenu mapu `dist/`.

## Od karte do kotača

Agent iz opisa puta sam pronalazi izvore, računa položaje i usklađuje visine. Sljedeći koraci opisuju kako se to radi u kodu.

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

### Naslovnica s Fićom

Tri slike u `src/` prikazuju isti prilaz crkvi u dnevnom svjetlu. Za njih je Fićo posebno postavljen na bližu traku, s prednjom pločicom prema kameri. Za ponavljanje u **privremenoj kopiji** promijenite samo polja pogleda `naslovnica` u [route-data.js](../src/route-data.js) prema tablici. Za `park` unesite objekt s poljima `x`, `z`, `yaw` tim redom, a za `at` i `to` nizove. Visine su u metrima iznad lokalnog tla, kut vozila u radijanima.

| Slika i veličina | Vozilo `park` | Kamera `at` | Cilj `to` | `fov` |
| --- | --- | --- | --- | ---: |
| `cover.webp` 1560 × 945 | -96.5, -254.17, -2.36 | [-94.23, 0.89, -249.24] | [-90, 13.85, -299] | 78 |
| `cover-portrait.webp` 720 × 1400 i `cover-tablet.webp` 900 × 1024 | -94.68, -253.45, 2.88 | [-96.5, 1.15, -250.15] | [-66, 15, -297.1] | 87 |

Postavite `width` na 30. Ponovite izgradnju, otvorite [lokalni kadar](http://127.0.0.1:8094/lepoglava/?vrijeme=sunce&pogled=naslovnica&sat=14:00&oblaci=10), sakrijte komande tipkom **H** i snimite u navedenim veličinama. Prenesite samo tri WebP slike. Zadržite postojeće dimenzije i ne povećavajte veličinu datoteka. Izvorni pogled `naslovnica` ostaje za sličice vremena.

### Provjera izbliza

- U ručnoj vožnji krenite ravno od Doma kulture i skrenite ulijevo u igri. Kotači prelaze preko rubnjaka, ovjes reagira na promjenu visine, a vozilo zaustavlja niski kameni zid ispod živice. Na suprotnoj strani provjerite ogradu uz stubište. Na otvorenim dijelovima može se prijeći na oba nogostupa. Na otvorenoj površini provjerite možete li prijeći s ceste preko nogostupa na travu i vratiti se. Ponovite vožnju Fićom i Fergusonom. Granicu čine čvrste prepreke i vanjski rub terena. Vođenu vožnju provjerite zasebno do prijelaza kod crkve.
- Otvorite `?vrijeme=sunce&pogled=rub-zavoj`, zatim `rub-kuca` i `rub-trgovina`. Provjerite spaja li se podnožje na uglu bez visinske razlike, zaklanja li travnjak prozore, završava li odvod uz tlo i vidi li se završni rub opločenja. Visina podnožja zajednička je svim zidovima pojedine zgrade. U vrtu uz zavoj nagib je procijenjen zbog grube mreže visinskih podataka.
- U izborniku **Ugođaj** i na početnom odabiru vremena provjerite četiri različite sličice. Za sva godišnja doba i sve četiri inačice opcije **Trenutno** koristite isključivo isti pogled `pogled=naslovnica`. Fićo, prijelaz i zvonik moraju ostati na istim mjestima. Za ljeto, jesen i zimu postavite `vrijeme=sunce`, `jesen` i `snijeg`. Za **Trenutno** koristite `vrijeme=sunce&sat=16:00&oblaci=46`, `vrijeme=jesen&sat=16:00&oblaci=63`, `vrijeme=snijeg&sat=09:00&oblaci=57` ili `vrijeme=bozic`. Sličica se bira po kalendaru za Zagreb, bez snimke uživo. Ponovite snimanje u igri bez kontrola pri 768 × 384 i spremite kao WebP pri 384 × 192 u `src/weather-*.webp`.

| Pretraga odredišta na karti | Ferguson pred zaprekom |
| --- | --- |
| ![Pronađena crkva](slike/karta.webp) | ![Zaustavljanje na kraju odvojka](slike/ograda.webp) |

## Lokalno pokretanje i provjere

Ove naredbe izvršava agent u svojem radnom okruženju. Adresa koja počinje s `127.0.0.1` radi samo na računalu na kojem je igra pokrenuta. Ako agent radi u oblaku, za pregled treba poslati [privatnu poveznicu iz tog alata ili snimke igre](objava.md#kako-zatražiti-probu).

[![Node.js 24 ili noviji](oznake/node.svg)](https://nodejs.org/)
[![PHP 8.5](oznake/php.svg)](https://www.php.net/)

Uz Node.js 24 i PHP 8.5 krenite iz korijena repozitorija. Za provjeru u pregledniku potreban je WebGL 2. Nakon promjene izvora ponovite `npm run build`. Poslužitelj čita već izgrađenu mapu `dist/`.

Na zajedničkom računalu Forge postavite `DRIVE_TEST_JOBS=1` i `DRIVE_TEST_ANGLE=gl`. Ispred svake naredbe za provjeru stavite `flock /tmp/pregrada-tour-tests/0.lock` kako bi se provjere iz različitih kopija projekta izvršavale jedna po jedna. Za naredbu sa spremanjem slika upišite ga odmah prije riječi `node`.

```sh
npm ci
npm run build
npm test
npm exec -- playwright install chromium
npm start
```

Otvorite [lokalnu vožnju](http://127.0.0.1:8094/lepoglava/). U drugom terminalu iz korijena repozitorija odaberite provjeru.

### Koju provjeru pokrenuti

`npm test` pokreće provjere u Nodeu. [Geometrija i vožnja](../tests/route.test.mjs) obuhvaćaju zavoje, rubnike, prilaze, zaustavljanje, uvodni let i šest fotografskih pogleda. Zasebno se provjeravaju [ovjes i prijelaz na travu](../tests/suspension.test.mjs), [napredak učitavanja](../tests/loading-meter.test.mjs) i [filtriranje vremenskih podataka](../tests/weather.test.mjs). Pad testa potražite po nazivu u izlazu. Za ponavljanje samo ovjesa pokrenite `node --test tests/suspension.test.mjs`.

Za [provjeru u Chromiumu](../tests/check.mjs) poslužitelj mora raditi. Primjer sprema slike izvan projekta. Za svaku novu probu odaberite novu mapu. Zamijenite `--covers` jednom opcijom iz tablice. Više opcija pokrenite u zasebnim naredbama.

```sh
LEPOGLAVA_SHOTS=../snimke-prije node tests/check.mjs http://127.0.0.1:8094/lepoglava/ --covers
```

| Nakon promjene | Opcija | Što se provjerava i što još treba pogledati |
| --- | --- | --- |
| Komandi, vozila ili vođene rute | `--default` ili bez opcije | Ručno kretanje, vođeni dolazak pred prijelaz, oba vozila i preuzimanje dodirom u emulaciji. Na telefonu zasebno izmjerite potrošnju. |
| Naslovnice ili trake učitavanja | `--covers` | Pri 1366 × 800, 820 × 1024, 390 × 844 i 390 × 664 učitava se samo odgovarajuća slika. Pri 390 × 664 dodatno otvara adresu bez parametara, odabire Ljeto i provjerava razmak između sličica i trake. Na snimkama pogledajte zaklanja li traka auto i je li odrezan zvonik. |
| Kraja ulice | `--barriers` | Oba vozila prilaze svakoj prečki s 8 m. Preostala udaljenost središta vozila mora biti veća od 1 m i manja od 2,4 m. Zatim ručno provjerite vožnju unatrag. |
| Odvojka Belostenca | `--belostenca` | Provjerava položaj i smjer Fiće na 54 m. Usporedite snimke ceste i karte iz [vježbe](ulice.md#kako-provjeriti-vožnju). |
| Stuba, staza, živice ili terena | `--edges` | U deset dnevnih pogleda odabrani dijelovi opločenja moraju imati manje od 5 % zelenih piksela, a kosine najmanje 70 %. Za svaki novi prilaz dodajte vlastite uzorke. |
| Izgleda ulice | `--capture` | Sprema kadrove igre, uključujući devet pogleda iz [tablice](biljeske.md#dvostruka-provjera-ulice). Usporedite ih s panoramama ručno. |
| Sličica odredišta | `--gallery` | Sprema šest pogleda bez komandi. Provjerite prikazuje li svaki kadar pravo odredište. |

Uspješna naredba završava izlaznim kodom 0. Snimke pregledajte i kada provjera prođe. Primjerice, automatski test rasporeda ne zna na koju stranu gleda Fićo.

| Prije popravka | Nakon spajanja sa zajedničkim prikazom | Dodirne komande |
| --- | --- | --- |
| ![Traka preko sličica](slike/prije.webp) | ![Razmak ispod sličica](slike/sada.webp) | ![Štedljivi prikaz i komande na dnu zaslona](slike/dodir.webp) |

Za ručnu provjeru otvorite [početnu adresu](http://127.0.0.1:8094/lepoglava/) bez parametara u novom privatnom prozoru pri 390 × 664. Parametar `vrijeme=sunce` preskače izbor. Odaberite **Ljeto** i pratite donji rub sličica do početka vožnje.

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

Agent priprema obje inačice, ponovljivu vožnju i usporedbu. Za mjerenje mu trebaju pristup telefonu i odgovarajući alat. Ako ih nema, osoba koja ima opremu može prikupiti mjerenja prema uputama u nastavku i predati ih agentu na analizu.

Prvu izmjerenu inačicu sačuvajte s oznakom commita i uvjetima mjerenja. Kad postoji stabilna inačica, koristite je kao osnovu. Za svaku fazu zasebno uzmite veći vrh ukupne memorije i veći 95. percentil trajanja kadra iz dvaju prolaza. Nijedan od ta četiri rezultata ne smije porasti. Nedostaje li usporedivo mjerenje, dođe li do ponovnog učitavanja ili gubitka položaja, odgodite stabilno izdanje. Rezultate emulatora, simulatora i fizičkog telefona vodite odvojeno.

1. Zapišite oznaku verzije, uređaj, sustav, preglednik i alat za mjerenje. Spojite telefon na računalo. Zatvorite ostale kartice. Zapišite točan naziv mjerne veličine u alatu, jedinicu i koje procese obuhvaća. Za ukupnu memoriju koristite najveće istodobno zauzeće koje sustav pripisuje pregledniku s otvorenom igrom, uključujući prikaz stranice i grafiku. Ne zbrajajte odvojene vrhove ni zajedničke međuspremnike dvaput. Ako alat vidi samo JavaScript ili proces prikaza, prijavite taj dio zasebno i označite ukupnu memoriju kao neizmjerenu.
2. Uključite snimanje memorije i trajanja kadrova prije hladnog pokretanja. Prvu dionicu završite kad vozilo prihvati komande. Zatim odvezite prvih 60 m, cijeli obilazak i povratak. Nakratko prijeđite u drugu aplikaciju i vratite se. Zabilježite gubitak položaja ili ponovno učitavanje.
3. Isprobajte staru i novu verziju dvaput, drugi put obrnutim redom. Usporedite najveću potrošnju i 95. percentil trajanja kadra za svaku fazu. To je trajanje koje premašuje samo najsporijih 5 % kadrova. Ne mijenjajte vrijeme, vozilo, prikaz ni ograničenje sličica.

| Verzija i uređaj | Uvjeti | Pokretanje · vrh i p95 | Vožnja · vrh i p95 | Povratak |
| --- | --- | --- | --- | --- |
| Primjer obrasca · [commit, telefon, OS, preglednik] | Fićo, sunce, štednja, 60 FPS | [MiB] / [ms] | [MiB] / [ms] | [isti položaj ili prekid] |
