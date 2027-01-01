# Kako napraviti 3D vožnju kroz svoje mjesto

[Kako je nastala Lepoglava](../README.md) · [Tehnička izvedba](tehnika.md)

„Od trga uz stari mlin do mosta pa natrag.” Tako možete opisati prvu vožnju. Dodajte ime mjesta i tri detalja po kojima biste ga prepoznali, primjerice strmi prilaz, crveni krov i drvored. U primjerima ispod zamijenite tekst u uglatim zagradama.

Trebat će vam alat s umjetnom inteligencijom koji može uređivati i pokretati kod, dopušten pristup projektu na kojem gradite igru i slabiji mobitel kakav koriste vaši igrači. Od prve probe mjerite koliko memorije igra zauzima i koliko dugo crta pojedini kadar. **Svaka izmjena mora ostati unutar početnih granica, posebno pri pokretanju i posebno u vožnji.**

[Podjela rada i procjena troška](plan.md) · [Primjer za novu ulicu](ulice.md)

## Prije prve izmjene

Vlasnik vam treba omogućiti pristup privatnom projektu [aubx/lepoglava-3d](https://github.com/aubx/lepoglava-3d). U alatu za rad s kodom odaberite taj repozitorij ili otvorite njegovu lokalnu mapu. Provjerite vidite li `README.md`, `src` i `engine`. Za prvu probu dovoljna je kopija projekta. Pristup produkcijskom poslužitelju nije potreban.

> Pročitaj README.md i docs/tehnika.md. Pokreni postojeću Lepoglavu bez izmjena i daj mi poveznicu za probu. Pokaži gdje se bira vozilo, otvara karta i pokreće Razgledavanje. Zabilježi početnu inačicu i rezultate mjerenja.

Na računalu sa zadanim postavkama očekujte prelet od crkve do Fiće. Uz štedljivi prikaz ili smanjeno kretanje možete odmah vidjeti auto. Odaberite **Razgledavanje**, zatim **Preuzmi vožnju**. Prije daljnjeg rada provjerite da auto reagira na komande. Za prijedlog nove rute dovoljno je imenovati početak i cilj. AI pronalazi položaje i predlaže trasu.

## 1. Odaberite dionicu prije izrade

Dovoljna su imena mjesta. Ako postoje dva mosta, poveznicom razjasnite na koji mislite. U Lepoglavi su poslužili [OpenStreetMap](https://www.openstreetmap.org/?mlat=46.2077217&mlon=16.0431252#map=19/46.2077217/16.0431252) i [visinski podaci DGU-a](https://geoportal.dgu.hr/cms/podaci-i-servisi/).

> Želim vožnju kroz [mjesto] od [polazište] do [cilj] pokraj [orijentir]. Pronađi povezane ulice i prikaži trasu na izvornoj karti. Izračunaj duljinu, provjeri nagibe i označi križanja, prijelaze i krajeve modela. Predloži dvije kratke dionice za prvu probu. Za svaku pokaži dostupne snimke i procijeni vrijeme i trošak. Preporuči jednu i objasni što će igrač prepoznati. Prije izrade pričekaj moj odabir.

Prednost ima mjesto za koje postoje pogledi iz oba smjera. Na kratkoj dionici isprobajte barem jedno skretanje i jedan prilaz. U Lepoglavi smo za planiranje i pregled koristili GPT Astra. Možete krenuti i s Claudeom. [Kako odabrati model, podijeliti posao i procijeniti trošak](plan.md#kako-odabrati-ai-model)

## 2. Napravite zasebnu probnu vožnju

> Za [mjesto] pripremi zasebnu privatnu kopiju projekta. Izvornu Lepoglavu ostavi netaknutu. Zadrži vozila, način vožnje, kamere, izbornike, zvuk, raslinje, opremu, učitavanje, štedljivi prikaz i oporavak nakon prekida. Zamijeni kartu, teren i zgrade samo na dogovorenoj dionici. Popiši nazive, slike i podatke koji još pripadaju Lepoglavi. Pokaži gdje vođeni obilazak staje i gdje mogu voziti dalje. Predaj mi poveznicu za probu i provjeri pokretanje iz svježe kopije.

Odvezite dionicu u oba smjera. U vođenoj vožnji kotači moraju ostati u traci kroz zavoj. Preuzmite upravljanje i nastavite iza kraja obilaska. Karta mora pratiti vozilo. Tek na stvarnom kraju modela vidljiva zapreka zaustavlja oba vozila.

| Fićo kod crkve | Ferguson pred Domom kulture |
| --- | --- |
| ![Fićo kod crkve](slike/crkva.webp) | ![Ferguson pred Domom kulture](slike/traktor.webp) |

## 3. Usporedite isto mjesto iz istog kuta

Za svako važno pročelje, raskrižje ili ulaz otvorite Google Street View i Apple Look Around gdje su dostupni. Približite položaj, visinu i smjer kamere prema trima vidljivim orijentirima, recimo uglu kuće, rubniku i stupu. Spremite isti pogled u igri da ga možete otvoriti nakon svake izmjene. Zapišite datum koji izvor prikazuje. U Lepoglavi su Googleove panorame bile iz listopada 2025., a Appleov prikaz nije pokazao datum.

> Za [tri mjesta] pripremi usporedne kadrove iz igre, Google Street Viewa i Apple Look Arounda. Uskladi kut, širinu kadra i orijentire koliko izvori dopuštaju. Otvori suprotni pogled. U igri ponovi oba kadra po suncu i snijegu. Uz svako odstupanje navedi izvor i označi vidi li se detalj dovoljno dobro za ispravak. Zatraži moju fotografiju samo za novije promjene kojih još nema na panoramama. Predloži laganu izvedbu detalja vidljivih na mobitelu.

**Isprobajte na Domu kulture.** Otvorite [igru](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-prilaz) i [Street View iz listopada 2025.](https://www.google.com/maps/@?api=1&map_action=pano&pano=5DI_xvRw3tLXIaKG1zx8xA&heading=119&pitch=-2&fov=90) u susjednim prozorima. Pronađite paketomat, podest i kraj zida sa zelenim platnom. Nacrt prikazuje dva jednaka kraka stubišta. Na panorami donji izgleda dulji. U igri smo zato napravili 12 i 6 uspona. Stvarni broj ostaje nepotvrđen. Provjerite i [drugi smjer te Appleov pogled](biljeske.md#dvostruka-provjera-ulice).

| Uskladite pročelje, paketomat i stubište | Potražite oba trijema iza živice |
| --- | --- |
| ![Uskladite pročelje, paketomat i stubište](slike/detalj.webp) | ![Potražite oba trijema iza živice](slike/trijemovi.webp) |

## 4. Prođite prilaze, rubove i sjene

Prilaz je dobar kad od parkirnog mjesta možete pogledom pratiti neprekinut put do vrata. U Lepoglavi je prva provjera pronašla beton pred trijemom, ali na slici ga je prekrivala viša trava. Na drugom je prilazu trebalo uskladiti stube, ogradu, žardinjeru i prostor oko paketomata.

> Pregledaj [ulaz ili spoj] od parkirališta do vrata, u visini kotača i odozgo. Provjeri da popločenje dodiruje cijelu prvu stubu, da ispod podesta nema rupe i da ograda, grmovi ili paketomat ostavljaju prolaz. Usporedi isti kadar prije i poslije. Prođi s oba vozila uz rubnik i zid, zatim na suncu provjeri sjene dok vozilo stoji, kreće i skreće. Provjeri i štedljivi prikaz. Ako izmjena poveća potrošnju memorije ili uspori prikaz, pojednostavni je i ponovi provjeru.

Na spojevima cesta potražite skokove u sjeni, oznakama i tragovima guma. Na otvorenom dijelu kotači trebaju moći preko rubnika, a zid treba zaustaviti vozilo. Kamera se kraj zida mora okrenuti bez prolaska kroz njega. Kad auto krene, njegova sjena mora krenuti s njim.

| Rana proba dvorišta bez prilaza | Isti pogled nakon dodavanja prilaza |
| --- | --- |
| ![Rana proba dvorišta bez prilaza](slike/dvoriste-prije.webp) | ![Isti pogled nakon dodavanja prilaza](slike/dvoriste-poslije.webp) |

Radionica je imala velika vrata, ali do njih se moglo doći samo preko trave. Novi je prilaz prijedlog. Snimka s ulice ne potvrđuje cijeli raspored dvorišta.

## 5. Odvezite cijelu rutu prije objave

Usporedite prethodnu i novu inačicu na istom uređaju, s istom grafikom, vremenom i rutom. Ponovite vožnje obrnutim redoslijedom. Rezultate emulacije vodite zasebno. U Lepoglavi su pojedine izmjene povećale vršnu potrošnju JavaScripta čak i kad je razmak između kadrova bio sličan. Provjera ukupne memorije i trajanja kadrova na fizičkom telefonu ostala je otvorena.

> Odvezi cijelu vođenu rutu i potvrdi da se auto zaustavlja prije [prijelaz ili cilj]. Ponovi je uz ručno preuzimanje, vožnju unatrag i nastavak iza kraja obilaska. Ako imaš pristup uređaju [telefon], isprobaj dodirne kontrole s oba vozila, prvi ulazak, povratak iz druge aplikacije i ponovni pokušaj učitavanja nakon pogreške. Ako nemaš pristup, pošalji mi poveznice na staru i novu inačicu i isti redoslijed koraka za obje. Zabilježi odvojeno vršnu memoriju i trajanje kadrova pri pokretanju i vožnji. Provjeri pojavljuju li se ponovno učitavanje stranice, nestale teksture ili trzaji. Ako mjerenje nedostaje ili je neka granica prijeđena, zadrži oznaku „probni prikaz” i navedi što još treba provjeriti.

| Ljeto | Jesen | Zima |
| --- | --- | --- |
| ![Zeleno stablo](slike/ljeto.webp) | ![Isti kadar, žuto lišće](slike/jesen.webp) | ![Isti kadar, snijeg](slike/zima.webp) |

Kad provjeravate godišnje doba, ostavite kameru na istome mjestu. U prvoj su verziji različiti gumbi pokazivali istu sliku. U sljedećoj se promijenila i lokacija, pa se opet nije moglo izravno usporediti vremenske uvjete.

Pogledom možete prepoznati trzaj ili ponovno učitavanje. Za mjerenje ukupne memorije zatražite pomoć osobe koja ima pristup telefonu i [alatu za mjerenje](tehnika.md#protokol-za-stvarni-telefon).

Na kraju pošaljite probnu poveznicu nekome tko poznaje mjesto. Zamolite tu osobu da bez vaših uputa pronađe most, okrene se i vrati na trg. Zapišite gdje je zastala i zašto. To je dobar početak sljedećeg popravka.
