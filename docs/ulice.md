# Kako dodati ulicu

**Ulicu možete dodati bez programiranja i čitanja koda.** Recite agentu gdje želite skrenuti i do kojeg mjesta voziti. On pronalazi trasu, izrađuje cestu i zgrade te provjerava može li se proći u oba smjera.

## 1. Opišite kamo želite stići

Ovu poruku možete poslati [agentu](plan.md#kako-odabrati-ai-model) bez izmjena.

> Želim u Lepoglavi nastaviti Ulicom Ivana Belostenca od sadašnje zapreke do prvog sljedećeg raskrižja. Za početak želim samo ručnu vožnju. Pripremi kopiju projekta https://github.com/aubx/lepoglava-3d i slijedi AGENTS.md i docs/ulice.md. Na karti mi pokaži gdje bi završila vožnja. Provjeri Google Street View i Apple Look Around iz oba smjera. Procijeni duljinu, složenost i trošak. Što možemo ponovno iskoristiti, a za što nedostaju snimke? Pričekaj moj odabir prije izrade.

Za novu ulicu dovoljno je zamijeniti prvu rečenicu, primjerice „Dodaj skretanje kod škole i nastavi do ulaza u sportski centar.” Ako postoje dva moguća skretanja, agent ih može pokazati na karti. Novija fotografija pomaže ako je, primjerice, škola nakon snimanja dobila drugi ulaz.

## 2. Zatražite probnu vožnju

> U pripremljenoj kopiji snimi postojeće stanje i zabilježi potrošnju memorije i glatkoću vožnje. Zatim izradi dogovorenu dionicu. Zadrži vozila, komande, raslinje i optimizacije za mobitele. Spoji cestu, nogostupe i prilaze. Uskladi kartu i zapreke. Fićom i Fergusonom prođi spoj u oba smjera, provjeri zaustavljanje i vožnju unatrag. Ispravi probleme i ponovi provjere. Zadrži sadašnju trasu Razgledavanja.
>
> Pripremi probu prema docs/objava.md. Pokaži mi slike iz igre uz snimke ulice iz istog kuta i navedi neprovjerene detalje. Usporedi memoriju i glatkoću prikaza na istom telefonu pri učitavanju i u vožnji. Ako nemaš pristup telefonu, označi što nedostaje. Bez javne objave.

Želite li da auto **sam skrene** u novu ulicu, zamijenite zadnju rečenicu prvog odlomka porukom „Uključi skretanje u Razgledavanje. Provjeri polazak s karte, povratak i ručno preuzimanje vožnje.” U sadašnjoj igri odvojak se vidi na karti, ali ga vođeni obilazak zaobilazi.

## 3. Kako prepoznati dobar rezultat

Usporedba treba pokazati pogled iz auta prije i poslije izmjene i isto mjesto na [Street Viewu i Apple Look Aroundu](biljeske.md#dvostruka-provjera-ulice), gdje su dostupni. Ako jedan kadar prikazuje cijelu kuću, a drugi samo vrata, prvo treba uskladiti kameru.

| Prilaz zavoju | Povratak prema Domu kulture |
| --- | --- |
| ![Zavoj sa stupićima i parkiralištem](slike/zavoj.webp) | ![Povratni pogled uz parkirane automobile](slike/povratak.webp) |

- **Možete li proći?** Ako auto stane nasred otvorene ceste, možda je ostala nevidljiva prepreka ondje gdje je prije bila prečka.
- **Prepoznajete li skretanje?** Pogledajte redoslijed kuća, oblik zavoja i što se vidi između zgrada. Često se iz suprotnog smjera najbolje vidi što nedostaje.
- **Imaju li prilazi smisla?** Pratite pogledom put od nogostupa do vrata. Trava preko donje stube ili ograda pred ulazom dobar su razlog za doradu.

Ako nešto izgleda pogrešno, opišite iz kojeg smjera dolazite i što vidite.

> Kad se vraćam prema glavnoj ulici, desno uz prvu kuću staza završava u travi prije stuba. Pronađi taj ulaz i usporedi ga sa snimkom ulice. Provjeri cijelu širinu prve stube, popravi spoj i pokaži isti kadar iz oba smjera. Dodaj provjeru koja će otkriti ako se trava opet pojavi.

**Što se događa kad karta naraste?** Agent provjerava može li mobitel učitati dodatne kuće i zadržati glatku vožnju kroz zavoj. Ako se poveća vršna potrošnja memorije ili trajanje kadra pri učitavanju ili u vožnji, agent [prilagođava prikaz i ponavlja mjerenja](tehnika.md#veće-karte-na-mobitelu). Bez uspješnih provjera na istom stvarnom telefonu dionica ostaje probna.

## Primjer iz igre · pet metara više u Ulici Ivana Belostenca

U ovoj smo vježbi produljili asfalt sa 67 na 72 m. Prečka stoji četiri metra prije kraja asfalta. Fićo je u oba kadra na 54. metru, pa se razmak do prečke povećao **s 9 na 14 metara**. Na karti se pomak jedva vidi. Zato je važan i pogled iz auta.

| Prije · 67 m | Lokalna proba · 72 m |
| --- | --- |
| ![Fićo devet metara od prečke](slike/belostenca-67.webp) | ![Fićo na istome mjestu, prečka pet metara dalje](slike/belostenca-72.webp) |
| ![Položaj na odvojku prije produljenja](slike/karta-67.webp) | ![Produljeni odvojak uz isti položaj vozila](slike/karta-72.webp) |

Za ponavljanje vježbe dovoljan je ovaj zahtjev. Ravnih pet metara služi provjeri igre. Stvarni nastavak ulice treba odrediti prema karti i snimkama.

> U zasebnoj lokalnoj kopiji ponovi primjer iz docs/ulice.md. Snimi odvojak na 67 m, produlji ga na 72 m i ponovi snimke s istog mjesta. Pokaži kartu, udaljenost do prečke i prolazak oba vozila preko starog kraja vožnje. Provjeri ostaje li obilazak do crkve isti. Sačuvaj rezultate, a probnu kopiju vrati na 67 m. Bez objave.

---

## Tehničke bilješke za agenta i programere

Ako ste agentu poslali gornji zahtjev, on preuzima sve korake u nastavku. Od njega očekujte usporedne snimke, rezultat vožnje i objašnjenje što je popravio.

### Kako provjeriti račun

U [route-data.js](../src/route-data.js) vježba mijenja samo `belostenca.length` sa 67 na 72. Funkcija `closedEnd` izračunava položaj prečke. Za oba slučaja vrijedi isti početak (−5,7 i 16,1), smjer (−0,997 i 0,077) i širina 4,4 m.

| Mjera | Prije | Poslije |
| --- | ---: | ---: |
| Duljina asfalta | 67 m | 72 m |
| Položaj prečke duž odvojka | oko 63 m | oko 68 m |
| Središte prečke (x, z) | −68,51 i 20,95 | −73,50 i 21,34 |

### Kako provjeriti vožnju

Uz [pokrenutu lokalnu igru](tehnika.md#lokalno-pokretanje-i-provjere) agent izvodi sljedeće naredbe prije izmjene. Nakon izmjene ponavlja `npm run build` i iste provjere s novom mapom `../snimke-poslije`. Na Forgeu vrijede [pravila za zaključavanje](tehnika.md#lokalno-pokretanje-i-provjere).

```sh
node --input-type=module -e "import {roadEnds} from './src/route-data.js'; console.log(roadEnds[2])"
LEPOGLAVA_SHOTS=../snimke-prije node tests/check.mjs http://127.0.0.1:8094/lepoglava/ --belostenca
LEPOGLAVA_SHOTS=../snimke-prije node tests/check.mjs http://127.0.0.1:8094/lepoglava/ --barriers
```

- `--belostenca` potvrđuje položaj i smjer Fiće na 54 m. Sprema `belostenca-54.png` i `belostenca-54-map.png`. Pomak prečke vidi se usporedbom snimaka i koordinata.
- `--barriers` ispituje zaustavljanje oba vozila. Svaki put kreće 8 m prije **trenutačne** prečke. Na odvojku sprema `end-2-fico.png` i `end-2-tractor.png`. Za vožnju unatrag i prolazak cijelim odvojkom treba dodatna proba.
- Nakon vježbe agent vraća duljinu na 67 m u probnoj kopiji i ponavlja izgradnju.

### Što se mijenja za stvarnu ulicu

1. **Trasa.** Agent iz [OpenStreetMapa](https://www.openstreetmap.org/way/318440998) i visinskih podataka usklađuje trasu s postojećim koordinatama. Zapis je `[x,z,y]`. Nulta točka glavne trase ostaje kod Doma kulture. Za zavoj postoje `southBend` i `bendSections`, a za glavnu trasu `survey`, `roadPolyline` i `roadStations`.
2. **Teren i kotači.** U [scenery.js](../src/scenery.js) odvojak gradi `gradedPath`, a spoj `strip`. Sadašnja visina ovisi o Z. Za vlastiti nagib ulice ista visina duž osi mora vrijediti za asfalt i kotače. U [corridor.js](../src/corridor.js) uvjet `x < -5.6` u `pavingCoordinates` vrijedi za postojeći krak. Novi treba vlastitu provjeru položaja i tragova u snijegu.
3. **Rub terena.** Travnjak je širok 170 m. Uz `lawnWest = −85` i odmak od 2,2 m središte vozila može do x = −82,8. Za dulji nastavak prvo se proširuje tlo, zatim `terrainBounds`.
4. **Prečke i karta.** [Podloga i prepreke](../src/world-street.js), [vidljive prečke](../src/road-ends.js) i [karta](../engine/navigation.js) moraju se slagati. Na spoju se uklanjaju i prečka i sudar. Za novi krak treba uskladiti `availableRoads`, `ends` i po potrebi `destinations`. Za najbližu cestu i okretanje služi zasebni `driveRoads`. Sada sadrži samo glavnu os. U njemu je `width` polovica širine.
5. **Obilazak i naziv.** [routeFrom](../engine/tour.js) slijedi glavnu os. Za skretanje treba povezati trake u oba smjera, odredište i mjesto zaustavljanja. [streetName](../engine/driving.js) zasad vraća isti naziv i na odvojku.
6. **Izgled i provjere.** Za [kuće u drugom redu](../src/second-row.js) poznati su obrisi, a skrivena pročelja ostaju procjene. Agent uspoređuje prilaze, rubove i sjene iz oba smjera po suncu i snijegu. U [testove trase](../tests/route.test.mjs) dodaje obje strane spoja i prilagođava broj završetaka. U [provjere u pregledniku](../tests/check.mjs) dodaje kadrove i kontrolne točke nove ulice.
