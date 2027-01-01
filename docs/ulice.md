# Kako dodati ulicu

[Početak](../README.md) · [Pokretanje projekta](tehnika.md#lokalno-pokretanje-i-provjere) · [Trošak](plan.md)

## Prvi zadatak za osobu koja preuzima projekt

[Pokrenite lokalnu igru](tehnika.md#lokalno-pokretanje-i-provjere). U postavkama otvorite **Karta**. Potražite oznaku **Belostenca** pri dnu karte. Kratak krak vodi prema lijevom rubu karte. U ručnoj vožnji skrenite s glavne ceste na taj krak i vozite do crveno-bijele zapreke. Crvena strelica na slikama pokazuje položaj auta. Natpis u kutu igre ostaje „Ulica hrvatskih pavlina” i na odvojku.

Za vježbu produljite asfalt za pet metara **samo u lokalnoj kopiji**. Kamera i Fićo u oba su primjera na istom mjestu, 54 m od početka odvojka. Prečka se mora udaljiti od auta. Na karti cijeloga grada razlika je mala pa pomak provjerite i brojkama.

| Prije · 67 m | Lokalna proba · 72 m |
| --- | --- |
| ![Fićo pred starom zaprekom](slike/belostenca-67.webp) | ![Isti pogled i zapreka pet metara dalje](slike/belostenca-72.webp) |
| ![Položaj na odvojku prije produljenja](slike/karta-67.webp) | ![Produljeni odvojak uz isti položaj vozila](slike/karta-72.webp) |

**Kopirajte ovaj zahtjev u alat koji ima pristup repozitoriju.**

> Otvori projekt i pročitaj README.md i docs/ulice.md. Snimi Belostenca prije izmjene. U posebnoj grani privremeno produlji završetak s 67 na 72 m. Pokaži staru i novu točku zapreke na karti i iz vozila. Prođi kroz staru točku Fićom i Fergusonom, pa provjeri zaustavljanje na novoj. Provjeri da se polazište, križanje i kraj vođene vožnje nisu pomaknuli. Izmjeri memoriju i trajanje kadrova pri pokretanju i u vožnji. Bez objave.

### Kako provjeriti račun

U [route-data.js](../src/route-data.js) pronađite `belostenca`. Početak je na `x = −5,7`, `z = 16,1`, smjer je približno `(−0,997, 0,077)`, širina 4,4 m. U pokusnoj grani promijenite samo `length:67` u `length:72`. Funkcija `closedEnd` ostavlja četiri metra asfalta iza prečke. Nakon izmjene pokrenite `npm run build` i osvježite igru.

| Što provjeriti | Početno | U vježbi |
| --- | ---: | ---: |
| Duljina asfalta od početka odvojka | 67 m | 72 m |
| Položaj zapreke duž odvojka | oko 63 m | oko 68 m |
| Središte zapreke u lokalnim koordinatama (x, z) | −68,51 i 20,95 | −73,50 i 21,34 |

Za točne koordinate iz korijena projekta pokrenite `node --input-type=module -e "import {roadEnds} from './src/route-data.js'; console.log(roadEnds[2])"`. Kad završite i provjeru vožnje u nastavku, vratite izvornih 67 m i ponovite izgradnju. Vježba ne dokazuje da je nastavak u stvarnosti ravan.

### Kako provjeriti vožnju

Prije izmjene otvorite drugi terminal uz pokrenutu lokalnu igru. Nakon izmjene i ponovne izgradnje ponovite naredbu uz naziv mape `snimke-poslije`.

```sh
LEPOGLAVA_SHOTS=../snimke-prije node tests/check.mjs http://127.0.0.1:8094/lepoglava/ --belostenca
LEPOGLAVA_SHOTS=../snimke-prije node tests/check.mjs http://127.0.0.1:8094/lepoglava/ --barriers
```

Prva naredba postavlja Fiću na 54 m u obje inačice. Usporedite `belostenca-54.png` i `belostenca-54-map.png` između mapa. Prečka treba biti oko 9 m ispred auta prije izmjene i oko 14 m poslije. Druga naredba svaki put kreće 8 m prije prečke i snima zaustavljanje. Usporedite `end-2-fico.png` i `end-2-tractor.png`. Ti kadrovi služe provjeri sudara. Za potvrdu pomaka koristite prvi par.

**Koliko daleko smijete produljiti odvojak?** Zapadni rub travnjaka je na `lawnWest = −85`. Vozilo ostavlja 2,2 m prostora do ruba pa je granica njegova središta ovdje `x = −82,8`. Pokusnih 72 m stane na postojeći teren. Za dulji nastavak provjerite i proširite mrežu travnjaka širine 170 m u [scenery.js](../src/scenery.js), a zatim granice u [route-data.js](../src/route-data.js).

## Kada dodajete pravi nastavak ili novu ulicu

1. **Odredite doseg.** Dovoljni su nazivi križanja i odredišta. Iz [OpenStreetMapa](https://www.openstreetmap.org/way/318440998) preuzmite povezane točke, smjer i inačicu izvora. Za visine koristite dopuštene visinske podatke. Uskladite ishodište i osi s postojećom cestom. Zabilježite dvojbene širine. Novu fotografiju tražite za nedavno promijenjen ulaz, primjerice nakon obnove.
2. **Odaberite oblik.** Ravan odvojak ima početak, smjer, duljinu i širinu. Za zavoj koristite niz točaka i tangente kao u `southBend` i `bendSections`. Za nastavak glavne trase pogledajte `survey`, `roadPolyline` i `roadStations`. Visina je treća vrijednost u zapisu `[x,z,y]`. Provjerite da je stacionaža nula i dalje kod Doma kulture.
3. **Spojite kolnik i teren.** [scenery.js](../src/scenery.js) gradi odvojak pozivom `gradedPath`, a `strip` spaja asfalt na križanju. Ovdje visina ovisi samo o koordinati Z. Za ulicu s vlastitim nagibom računajte visinu prema prijeđenoj udaljenosti po njezinoj osi. Istim visinama odredite površinu kolnika i oslonac kotača. Provjerite spoj, sredinu i kraj iz oba smjera. U [corridor.js](../src/corridor.js) provjerite `pavingCoordinates` za tragove u snijegu i spojeve uz nogostup. Granica `x < -5.6` pripada sadašnjem odvojku. Za novi krak odredite područje i najbližu os zasebno. Proširite stvarno tlo prije pomicanja `terrainBounds`.
4. **Uskladite sudare i kartu.** [world-street.js](../src/world-street.js) gradi podlogu za kotače i prepreke. [road-ends.js](../src/road-ends.js) iz istog zapisa postavlja prečku i crtu sudara. Na spoju uklonite staru zapreku i njezin sudar, a na otvorenom kraju postavite novu. U [navigation.js](../engine/navigation.js) ažurirajte `availableRoads`, `ends` i po potrebi `destinations`. Za izračun najbliže ceste i okretanja vozila zasebno popunite `driveRoads` u [route-data.js](../src/route-data.js). Trenutačno sadrži samo glavnu os. Za novu ulicu upišite točke osi u `points` i **polovicu** širine u `width`. Isprobajte polukružno okretanje i provjerite testove koji pretpostavljaju tri kraja.
5. **Odlučite kamo vodi obilazak.** Na odvojku je sada moguća ručna vožnja. `routeFrom` prati glavnu os. Za vođeno skretanje treba uvezati putanje, smjer, traku i zaustavljanje iz oba smjera te provjeriti polazak s karte. Samo prikaz crte na karti neće promijeniti putanju. Za novi naziv prilagodite i `streetName`, koji trenutačno vraća isti naziv za cijeli model.
6. **Dodajte identitet ulice.** Počnite obrisom krova i pročelja. Zatim provjerite prilaze, stabla, slivnike i znakove. Pogledajte što nedostaje između zgrada. Pet kuća u [drugom redu](../src/second-row.js) u Lepoglavi dobilo je položaj prema obrisima na karti. Skrivena pročelja ostaju procjene.

| Prilaz zavoju | Povratak prema Domu kulture |
| --- | --- |
| ![Zavoj sa stupićima i parkiralištem](slike/zavoj.webp) | ![Povratni pogled uz parkirane automobile](slike/povratak.webp) |

## Kada je dionica spremna za pregled

Pokrenite [provjere](tehnika.md#lokalno-pokretanje-i-provjere) redom. U [tests/route.test.mjs](../tests/route.test.mjs) dodajte slučajeve s obje strane spoja. U [tests/check.mjs](../tests/check.mjs) dodajte kadar i kontrolne točke baš za novu ulicu. Provjera zapreke računa preostalu udaljenost u smjeru ceste iz obje koordinate vozila. Zato radi i kada cesta ide usporedno s osi X.

- [ ] Oba vozila prolaze stari kraj i zaustavljaju se kod nove prečke. Vožnja unatrag ostaje moguća.
- [ ] U zavoju se ne lome tragovi, nogostup ni oznake. Iz oba smjera vidi se put od nogostupa do vrata.
- [ ] Karta prati vozilo, kamera ne prolazi kroz kuću, a vozač može preuzeti upravljanje.
- [ ] Stara dionica i dalje radi. Priloženi su usporedni kadrovi po suncu i snijegu te mjerenja na istom telefonu. Nepotvrđene stavke ostaju otvorene.
