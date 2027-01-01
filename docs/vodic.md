# Kako napraviti 3D vožnju kroz svoje mjesto

[Kako je nastala Lepoglava](../README.md#kako-je-nastala-3d-lepoglava) · [Tehnička izvedba](tehnika.md)

„Od trga uz stari mlin do mosta pa natrag.” Tako možete opisati prvu vožnju. Dodajte ime mjesta i tri detalja po kojima biste ga prepoznali, primjerice strmi prilaz, crveni krov i drvored. U primjerima ispod zamijenite tekst u uglatim zagradama.

**Vi opisujete mjesto i birate što želite vidjeti u igri.** AI pronalazi trasu, izrađuje model i provjerava vožnju. Za to odaberite alat koji ima pristup datotekama, može pregledavati slike i pokretati igru. Svaki tekst u citatu možete mu poslati kao poruku.

[Podjela rada i procjena troška](plan.md) · [Primjer za novu ulicu](ulice.md)

## Prije prve izmjene

Otvorite [javni projekt Lepoglava](https://github.com/aubx/lepoglava-3d) u tom alatu ili mu dajte poveznicu na projekt. Za probu je dovoljna vlastita kopija.

> Pripremi lokalnu kopiju projekta https://github.com/aubx/lepoglava-3d. Pročitaj AGENTS.md i docs/tehnika.md. Pokreni igru bez izmjena i daj mi poveznicu za probu. Isprobaj Razgledavanje i Preuzmi vožnju. Sačuvaj početne snimke i rezultate provjera za usporedbu. Poštuj ograničenja memorije i trajanja kadrova pri pokretanju i u vožnji. Ako nešto ne možeš izmjeriti, reci što nedostaje.

## 1. Odaberite dionicu prije izrade

Dovoljna su imena mjesta. Ako postoje dva mosta, poveznicom razjasnite na koji mislite. U Lepoglavi su poslužili [OpenStreetMap](https://www.openstreetmap.org/?mlat=46.2077217&mlon=16.0431252#map=19/46.2077217/16.0431252) i [visinski podaci DGU-a](https://geoportal.dgu.hr/cms/podaci-i-servisi/).

> Želim vožnju kroz [mjesto] od [polazište] do [cilj] pokraj [orijentir]. Pronađi povezane ulice i prikaži trasu na izvornoj karti. Izračunaj duljinu, provjeri nagibe i označi križanja, prijelaze i krajeve modela. Predloži dvije kratke dionice za prvu probu. Za svaku pokaži dostupne snimke i procijeni vrijeme i trošak. Preporuči jednu i objasni što će igrač prepoznati. Prije izrade pričekaj moj odabir.

Prednost ima mjesto za koje postoje pogledi iz oba smjera. Na kratkoj dionici isprobajte barem jedno skretanje i jedan prilaz. U Lepoglavi smo za planiranje i pregled koristili GPT Astra. Možete krenuti i s Claudeom. [Kako odabrati model, podijeliti posao i procijeniti trošak](plan.md#kako-odabrati-ai-model)

## 2. Zatražite prvu vožnju

> Za [mjesto] pripremi zasebnu privatnu kopiju projekta. Izvornu Lepoglavu ostavi netaknutu. Zadrži vozila, način vožnje, kamere, izbornike, zvuk, raslinje, opremu, učitavanje, štedljivi prikaz i oporavak nakon prekida. Zamijeni kartu, teren i zgrade samo na dogovorenoj dionici. Popiši nazive, slike i podatke koji još pripadaju Lepoglavi. Pokaži gdje vođeni obilazak staje i gdje mogu voziti dalje. Predaj mi poveznicu za probu i provjeri pokretanje iz svježe kopije.

> Prođi dionicu u oba smjera. Pokaži mi ulazak u zavoj, preuzimanje upravljanja i nastavak iza kraja obilaska. Provjeri prati li karta vozilo i zaustavlja li zapreka na kraju ulice i Fiću i Ferguson.

| Fićo kod crkve | Ferguson pred Domom kulture |
| --- | --- |
| ![Fićo kod crkve](slike/crkva.webp) | ![Ferguson pred Domom kulture](slike/traktor.webp) |

## 3. Kako prepoznati dobru usporedbu

Na oba kadra trebali biste vidjeti isti ugao kuće, rubnik i najbliži stup na približno istim mjestima. U Lepoglavi su Googleove panorame bile iz listopada 2025., a Appleov prikaz nije pokazao datum.

> Za [tri mjesta] pripremi usporedne kadrove iz igre, Google Street Viewa i Apple Look Arounda. Uskladi kut, širinu kadra i orijentire koliko izvori dopuštaju. Sačuvaj položaje kamera i zapiši datume snimanja ako su poznati. Ponovi usporedbu iz suprotnog smjera. U igri ponovi oba kadra po suncu i snijegu. Uz svako odstupanje navedi izvor i označi vidi li se detalj dovoljno dobro za ispravak. Zatraži moju fotografiju samo za novije promjene kojih još nema na panoramama. Predloži laganu izvedbu detalja vidljivih na mobitelu.

**Primjer Doma kulture.** Na [nacrtu](biljeske.md#izvori-dionice) su dva jednaka kraka stubišta. Na [Street Viewu](https://www.google.com/maps/@?api=1&map_action=pano&pano=5DI_xvRw3tLXIaKG1zx8xA&heading=119&pitch=-2&fov=90) donji izgleda dulji. U [igri](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-prilaz) smo zato predvidjeli 12 uspona do podesta i još šest do ulaza. Stvarni broj ostaje nepotvrđen. [Usporedbe iz oba smjera i Appleov pogled](biljeske.md#dvostruka-provjera-ulice)

| Uskladite pročelje, paketomat i stubište | Potražite oba trijema iza živice |
| --- | --- |
| ![Uskladite pročelje, paketomat i stubište](slike/detalj.webp) | ![Potražite oba trijema iza živice](slike/trijemovi.webp) |

## 4. Kako opisati što izgleda pogrešno

Prilaz je dobar kad od parkirnog mjesta možete pogledom pratiti neprekinut put do vrata. U Lepoglavi je prva provjera pronašla beton pred trijemom, ali na slici ga je prekrivala viša trava. Na drugom je prilazu trebalo uskladiti stube, ogradu, žardinjeru i prostor oko paketomata.

> Pregledaj [ulaz ili spoj] od parkirališta do vrata, u visini kotača i odozgo. Provjeri da popločenje dodiruje cijelu prvu stubu, da ispod podesta nema rupe i da ograda, grmovi ili paketomat ostavljaju prolaz. Usporedi isti kadar prije i poslije. Prođi s oba vozila uz rubnik i zid, zatim na suncu provjeri sjene dok vozilo stoji, kreće i skreće. Provjeri i štedljivi prikaz. Ako izmjena poveća potrošnju memorije ili uspori prikaz, pojednostavni je i ponovi provjeru.

Dovoljna je i kratka primjedba iz vožnje, primjerice „Kad krenem od Doma kulture, sjena auta pojavi se tek nakon nekoliko metara. Snimi polazak, popravi sjenu i pokaži mi isti prizor prije i poslije.”

| Rana proba dvorišta bez prilaza | Isti pogled nakon dodavanja prilaza |
| --- | --- |
| ![Rana proba dvorišta bez prilaza](slike/dvoriste-prije.webp) | ![Isti pogled nakon dodavanja prilaza](slike/dvoriste-poslije.webp) |

Radionica je imala velika vrata, ali do njih se moglo doći samo preko trave. Novi je prilaz prijedlog. Snimka s ulice ne potvrđuje cijeli raspored dvorišta.

## 5. Što treba provjeriti prije objave

**Na istom stvarnom mobitelu nova inačica mora ostati unutar početnih granica za memoriju i trajanje kadrova.** Pokretanje i vožnja provjeravaju se zasebno. U Lepoglavi su neke izmjene trošile više memorije iako se vožnja činila jednako glatkom.

> Odvezi cijelu vođenu rutu i potvrdi da se auto zaustavlja prije [prijelaz ili cilj]. Ponovi je uz ručno preuzimanje, vožnju unatrag i nastavak iza kraja obilaska. Slijedi protokol iz docs/tehnika.md. Ako imaš pristup uređaju [telefon], isprobaj dodirne kontrole s oba vozila, prvi ulazak, povratak iz druge aplikacije i ponovni pokušaj učitavanja nakon pogreške. Ako nemaš pristup, pošalji mi poveznice na staru i novu inačicu i isti redoslijed koraka za obje. Zabilježi odvojeno vršnu memoriju i trajanje kadrova pri pokretanju i vožnji. Provjeri pojavljuju li se ponovno učitavanje stranice, nestale teksture ili trzaji. Ako mjerenje nedostaje ili je neka granica prijeđena, zadrži oznaku „probni prikaz” i navedi što još treba provjeriti.

| Ljeto | Jesen | Zima |
| --- | --- | --- |
| ![Zeleno stablo](slike/ljeto.webp) | ![Isti kadar, žuto lišće](slike/jesen.webp) | ![Isti kadar, snijeg](slike/zima.webp) |

Na ovim se slikama mijenjaju lišće i snijeg, a auto i kamera ostaju na istome mjestu. U prvoj su verziji svi gumbi prikazivali istu sliku. U drugoj se mijenjala i lokacija, pa je bilo teško vidjeti razliku među godišnjim dobima.

Bez pristupa fizičkom telefonu AI može pripremiti obje inačice i [upute za mjerenje](tehnika.md#protokol-za-stvarni-telefon). Rezultat iz simulatora vodi se zasebno. Za stabilno izdanje potrebna su stvarna mjerenja.

Na kraju pošaljite probnu poveznicu nekome tko poznaje mjesto. Zamolite tu osobu da bez vaših uputa pronađe most, okrene se i vrati na trg. Zapišite gdje je zastala i zašto. To je dobar početak sljedećeg popravka.
