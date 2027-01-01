# Kako napraviti 3D vožnju kroz svoje mjesto

[Kako je nastala Lepoglava](../README.md#kako-je-nastala-3d-lepoglava) · [Tehnička izvedba](tehnika.md)

**Ne morate znati programirati, čitati kod ni crtati rutu.** Vaš je dio odabrati kamo želite voziti i reći što prepoznajete, a što izgleda pogrešno. Agent traži izvore, izrađuje igru, vozi, uspoređuje slike i popravlja pogreške.

## Prva poruka agentu

AI agent je pomoćnik koji može raditi na projektu. Odaberite [alat](plan.md#kako-odabrati-ai-model) u kojem može otvarati poveznice, pregledavati slike, mijenjati datoteke i pokretati igru. Za probu na vlastitom računalu ne trebate hosting. Ako želite poveznicu za druge igrače, pogledajte [gdje smjestiti igru](objava.md#gdje-smjestiti-igru).

Kopirajte poruku i zamijenite tekst u uglatim zagradama.

> Želim napraviti 3D vožnju kroz [mjesto], od [polazište] do [cilj]. Važno mi je da se vidi [prepoznatljiv detalj]. Kao osnovu uzmi https://github.com/aubx/lepoglava-3d. Pripremi zasebnu kopiju i slijedi upute iz AGENTS.md i docs/vodic.md. Samostalno obavi sav tehnički posao. Prvo mi pokaži prijedlog na karti, dostupne snimke i procjenu troška. Pričekaj moj odabir dionice. Nakon toga izradi i provjeri igru, popravi propuste i pokaži mi probnu vožnju prema docs/objava.md. Bez javne objave.

Za Lepoglavu bi opis mogao glasiti „U Lepoglavi želim voziti od Doma kulture do crkve. Želim prepoznati stubište uz zeleni paketomat i vidjeti zvonik dok izlazim iz zavoja.”

Ako vam agent pošalje popis naredbi, recite mu „Pokreni ih u svojoj kopiji i pokaži mi rezultat.” Ako alat može samo razgovarati, otvorite projekt u alatu s pristupom datotekama i mogućnošću pokretanja programa.

Sljedećih pet koraka pokazuje što očekivati. Dodatne poruke možete poslati ako nešto nedostaje.

## 1. Odaberite dionicu prije izrade

Agent sam pronalazi povezana raskrižja, zavoje i visine. U Lepoglavi su za to poslužili [OpenStreetMap](https://www.openstreetmap.org/?mlat=46.2077217&mlon=16.0431252#map=19/46.2077217/16.0431252) i [visinski podaci DGU-a](https://geoportal.dgu.hr/cms/podaci-i-servisi/). Ako postoje dva mosta, agent ih može pokazati na karti. Vi samo odaberete pravi.

> Pokaži mi dvije kratke dionice za prvu probu. Za svaku procijeni vrijeme i trošak, pokaži snimke iz oba smjera i reci što nedostaje. Preporuči jednu na kojoj možemo isprobati skretanje i prilaz kući.

## 2. Zatražite prvu vožnju

Nakon odabira agent najprije pokreće izvornu igru, sprema snimke i bilježi početnu potrošnju memorije i glatkoću vožnje. U kopiji zadržava vozila, komande, kamere, zvuk, raslinje i prilagodbe za mobitele. Za vaše mjesto izrađuje teren, cestu i zgrade te mijenja nazive i slike.

> Odabirem dionicu pokraj mlina. Izradi je i provozaj se u oba smjera Fićom i Fergusonom. Pokaži mi gdje mogu preuzeti upravljanje i koliko dalje mogu voziti. Provjeri prati li me karta. Ispravi što ne radi i ponovi vožnju prije nego što mi pokažeš rezultat.

| Fićo kod crkve | Ferguson pred Domom kulture |
| --- | --- |
| ![Fićo kod crkve](slike/crkva.webp) | ![Ferguson pred Domom kulture](slike/traktor.webp) |

## 3. Kako prepoznati dobru usporedbu

Na oba kadra trebali biste vidjeti isti ugao kuće, rubnik i najbliži stup na približno istim mjestima. U Lepoglavi su Googleove panorame bile iz listopada 2025., a Appleov prikaz nije pokazao datum.

> Pokaži mi tri mjesta iz istog kuta u igri i na dostupnim snimkama iz Google Street Viewa i Apple Look Arounda. Provjeri i suprotni smjer. Označi što se ne vidi i što si procijenio. Nakon popravka ponovi iste kadrove.

Ako se ulaz nedavno promijenio, može pomoći vaša fotografija. Agent prvo traži dostupne snimke i objašnjava koji mu detalj nedostaje.

**Primjer Doma kulture.** Na [nacrtu](biljeske.md#izvori-dionice) su dva jednaka kraka stubišta. Na [Street Viewu](https://www.google.com/maps/@?api=1&map_action=pano&pano=5DI_xvRw3tLXIaKG1zx8xA&heading=119&pitch=-2&fov=90) donji izgleda dulji. U [igri](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-prilaz) smo zato predvidjeli 12 uspona do podesta i još šest do ulaza. Stvarni broj ostaje nepotvrđen. [Usporedbe iz oba smjera i Appleov pogled](biljeske.md#dvostruka-provjera-ulice)

| Pročelje, paketomat i stubište | Dva trijema iza živice |
| --- | --- |
| ![Pročelje, paketomat i stubište](slike/detalj.webp) | ![Dva trijema iza živice](slike/trijemovi.webp) |

## 4. Kako opisati što izgleda pogrešno

Prilaz je dobar kad od parkirnog mjesta možete pogledom pratiti neprekinut put do vrata. U Lepoglavi je prva provjera pronašla beton pred trijemom, ali na slici ga je prekrivala viša trava. Na drugom je prilazu trebalo uskladiti stube, ogradu, žardinjeru i prostor oko paketomata.

> Iz auta vidim velika vrata radionice, ali do njih mogu doći samo preko trave. Provjeri gdje je prilaz i pokaži mi kako izgleda nakon popravka.

Agent treba potražiti isti problem i na drugim ulazima. Za pogrešku koja se vidi samo u pokretu pomozite mu kratkim opisom, primjerice „Kad krenem od Doma kulture, sjena auta pojavi se tek nakon nekoliko metara.”

| Rana proba dvorišta bez prilaza | Isti pogled nakon dodavanja prilaza |
| --- | --- |
| ![Rana proba dvorišta bez prilaza](slike/dvoriste-prije.webp) | ![Isti pogled nakon dodavanja prilaza](slike/dvoriste-poslije.webp) |

Radionica je imala velika vrata, ali do njih se moglo doći samo preko trave. Novi je prilaz prijedlog. Snimka s ulice ne potvrđuje cijeli raspored dvorišta.

## 5. Što treba provjeriti prije objave

**Na istom stvarnom mobitelu nova inačica mora ostati unutar početnih granica za memoriju i trajanje kadrova.** Pokretanje i vožnja provjeravaju se zasebno. U Lepoglavi su neke izmjene trošile više memorije iako se vožnja činila jednako glatkom.

> Provjeri cijelu vožnju, preuzimanje upravljanja, vožnju unatrag i povratak iz druge aplikacije. Usporedi obje inačice prema pravilima za mobitele iz docs/tehnika.md. Pokaži što si popravio, što si stvarno isprobao i što još nije provjereno. Ako mjerenja nedostaju ili su rezultati lošiji, zadrži probnu inačicu.

| Ljeto | Jesen | Zima |
| --- | --- | --- |
| ![Zeleno stablo](slike/ljeto.webp) | ![Isti kadar, žuto lišće](slike/jesen.webp) | ![Isti kadar, snijeg](slike/zima.webp) |

Na ovim se slikama mijenjaju lišće i snijeg, a auto i kamera ostaju na istome mjestu. U prvoj su verziji svi gumbi prikazivali istu sliku. U drugoj se mijenjala i lokacija, pa je bilo teško vidjeti razliku među godišnjim dobima.

Ako agent nema pristup stvarnom telefonu, priprema obje inačice i [postupak za osobu koja ima uređaj i alat za mjerenje](tehnika.md#protokol-za-stvarni-telefon). Emulacija pomaže otkriti pogreške, ali za stabilno izdanje potrebna su mjerenja na uređaju.

Poznajete li mjesto, pokušajte pronaći most i vratiti se do škole bez uputa. Ako se izgubite, recite agentu na kojem ste skretanju očekivali vidjeti poznatu zgradu ili znak. [Kako pripremiti objavu](objava.md)
