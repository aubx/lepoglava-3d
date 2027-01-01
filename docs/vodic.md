# Kako napraviti 3D vožnju kroz svoje mjesto

[Kako je nastala Lepoglava](../README.md) · [Tehnička izvedba](tehnika.md)

„Od trga uz stari mlin do mosta pa natrag.” Tako možete opisati prvu vožnju. Dodajte ime mjesta i tri detalja po kojima biste ga prepoznali, primjerice strmi prilaz, crveni krov i drvored. U primjerima ispod zamijenite tekst u uglatim zagradama.

Trebat će vam alat s umjetnom inteligencijom koji može uređivati i pokretati kod, dopušten pristup projektu na kojem gradite igru i slabiji mobitel kakav koriste vaši igrači. Od prve probe mjerite koliko memorije igra zauzima i koliko dugo crta pojedini kadar. **Svaka izmjena mora ostati unutar početnih granica, posebno pri pokretanju i posebno u vožnji.**

[Podjela rada i procjena troška](plan.md) · [Primjer za novu ulicu](ulice.md)

## Prije prve izmjene

Vlasnik vam treba omogućiti pristup privatnom projektu `aubx/lepoglava`. U alatu za rad s kodom odaberite taj repozitorij ili otvorite njegovu lokalnu mapu. Provjerite vidite li `README.md`, `src` i `engine`. Za prvu probu dovoljna je kopija projekta. Pristup produkcijskom poslužitelju nije potreban.

> Pročitaj README.md i docs/tehnika.md. Pokreni postojeću Lepoglavu bez izmjena i daj mi poveznicu za probu. Pokaži gdje se bira vozilo, otvara karta i pokreće Razgledavanje. Zabilježi početnu inačicu i rezultate mjerenja.

Na računalu sa zadanim postavkama očekujte prelet od crkve do Fiće. Uz štedljivi prikaz ili smanjeno kretanje možete odmah vidjeti auto. Odaberite **Razgledavanje**, zatim **Preuzmi vožnju**. Prije daljnjeg rada provjerite da auto reagira na komande. Za prijedlog nove rute dovoljno je imenovati početak i cilj. AI pronalazi položaje i predlaže trasu.

## 1. Dogovorite što ostaje iz Pregrade

> Pripremi zasebnu probnu vožnju za [mjesto] iz kopije ovog projekta nastalog prema igri Pregrada Vožnja. Pokaži mi prvi kratak odsječak na kojem mogu pokrenuti Fiću i Fergusona, promijeniti kameru i voziti dodirom. Preuzmi cijeli sustav vožnje, sučelje, zvuk, modele raslinja i opreme, učitavanje, štedljivi prikaz i oporavak nakon prekida. Pokaži koje optimizacije za mobitel doista rade. Za novo mjesto izradi zasebnu kartu, teren i zgrade. Usporedi s polazišnom verzijom na [model telefona] i zapiši što si stvarno provjerio.

Za planiranje, izradu prepoznatljivih zgrada i završni pregled koristite aktualni model GPT Astra uz postavku **Persistent** ako je dostupna. Neka kroz sve korake vodi isti popis izvora, procjena i otvorenih pitanja. Povoljnijim modelima poput Sola dajte odvojene provjere, primjerice položaj prijelaza i prohodnost ulaza. Neka prvo samostalno pregledaju izvore pa vrate poveznicu, opažanje i ono što nisu mogli potvrditi. Glavni agent zatim provjerava neslaganja u igri.

| Fićo kod crkve | Ferguson pred Domom kulture |
| --- | --- |
| ![Fićo kod crkve](slike/crkva.webp) | ![Ferguson pred Domom kulture](slike/traktor.webp) |

## 2. Uzmite trasu s karte

Započnite nazivima ili opisom. Ako u mjestu postoje dva mosta, poveznicom razjasnite na koji mislite. Za Lepoglavu su poslužili [OpenStreetMap](https://www.openstreetmap.org/?mlat=46.2077217&mlon=16.0431252#map=19/46.2077217/16.0431252) i [visinski podaci DGU-a](https://geoportal.dgu.hr/cms/podaci-i-servisi/).

> Od [polazište] do [cilj] pronađi povezane ulice na karti i iz njihovih podataka izračunaj trasu i duljinu. Pokaži mi je preko izvorne karte, označi križanja, prijelaze i krajeve modela te navedi izvor visina. Odredi gdje vođena vožnja sigurno staje i gdje se ručno može nastaviti. Najprije osposobi za vožnju samo kratku dionicu i provjeri potrošnju na istom telefonu prije širenja.

Prihvatite dionicu kad je možete odvesti u oba smjera, kad kotači ostaju na kolniku kroz zavoj i kad karta prati vozilo i nakon kraja vođene vožnje. Na stvarnim krajevima modela stavite vidljive zapreke i provjerite da zaustavljaju oba vozila.

## 3. Usporedite isto mjesto iz istog kuta

Za svako važno pročelje, raskrižje ili ulaz otvorite Google Street View i Apple Look Around gdje su dostupni. Približite položaj, visinu i smjer kamere prema trima vidljivim orijentirima, recimo uglu kuće, rubniku i stupu. Spremite isti pogled u igri da ga možete otvoriti nakon svake izmjene. Zapišite datum koji izvor prikazuje. U Lepoglavi su Googleove panorame bile iz listopada 2025., a Appleov prikaz nije pokazao datum.

> Za [tri mjesta] pripremi usporedne kadrove iz igre, Google Street Viewa i Apple Look Arounda. Uskladi kut, širinu kadra i orijentire koliko izvori dopuštaju. Otvori suprotni pogled. U igri ponovi oba kadra po suncu i snijegu. Uz svako odstupanje navedi izvor i označi vidi li se detalj dovoljno dobro za ispravak. Zatraži moju fotografiju samo za novije promjene kojih još nema na panoramama. Predloži laganu izvedbu detalja vidljivih na mobitelu.

Kod Doma kulture nacrt i novija panorama pokazali su drukčiji raspored krakova stubišta. Broj stuba prema panorami ostao je procjena. Dva kuta otkrila su i preširok zid s platnom te kosi spoj prema uvučenoj dvorani. Takve razlike prvo provjerite po obrisima. U [tablici usporednih pogleda](biljeske.md#dvostruka-provjera-ulice) otvorite sva tri prikaza. Dijelite službene poveznice na panorame. Izvorne snimke držite izvan igre i repozitorija. Prije objave provjerite dopuštenja za svaki model, zvuk i sliku te navedite autore.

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

> Odvezi cijelu vođenu rutu i potvrdi da se auto zaustavlja prije [prijelaz ili cilj]. Ponovi je uz ručno preuzimanje, vožnju unatrag i nastavak iza kraja obilaska. Na [telefon] isprobaj dodirne kontrole s oba vozila, prvi ulazak, povratak iz druge aplikacije i ponovni pokušaj učitavanja nakon pogreške. Zabilježi odvojeno vršnu memoriju i trajanje kadrova pri pokretanju i vožnji. Provjeri pojavljuju li se ponovno učitavanje stranice, nestale teksture ili trzaji. Ako mjerenje nedostaje ili je neka granica prijeđena, zadrži oznaku „probni prikaz” i navedi što još treba provjeriti.

| Ljeto | Jesen | Zima |
| --- | --- | --- |
| ![Zeleno stablo](slike/ljeto.webp) | ![Isti kadar, žuto lišće](slike/jesen.webp) | ![Isti kadar, snijeg](slike/zima.webp) |

Kad provjeravate godišnje doba, ostavite kameru na istome mjestu. U prvoj su verziji različiti gumbi pokazivali istu sliku. U sljedećoj se promijenila i lokacija, pa se opet nije moglo izravno usporediti vremenske uvjete.

Na kraju pošaljite probnu poveznicu nekome tko poznaje mjesto. Zamolite tu osobu da bez vaših uputa pronađe most, okrene se i vrati na trg. Zapišite gdje je zastala i zašto. To je dobar početak sljedećeg popravka.
