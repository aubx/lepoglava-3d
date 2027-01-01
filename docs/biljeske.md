# Izvori i bilješke s provjere ulice

[Početak](../README.md) · [Nova ulica](ulice.md) · [Tehnička izvedba](tehnika.md)

**Želite li provjeriti jednu zgradu?** Recite agentu koja vas zanima. On može pronaći izvore u ovoj bilješci, namjestiti kameru i ponoviti usporedbu. Za pregled su vam dovoljne slike i kratko objašnjenje.

> Usporedi Dom kulture u igri i na dostupnim snimkama ulice iz oba smjera. Posebno provjeri širinu bočnog zida sa zelenim platnom i prolaz uz paketomat. Pokaži mi što se podudara, što treba popraviti i što se sa snimaka ne može zaključiti.

## Kako je nastala ulica

Prvo smo izradili 24 metra ceste ispred Doma kulture. Na lijevoj slici kuće su jednostavni blokovi. Tako smo iz auta mogli procijeniti širinu ceste i udaljenost zgrada od nogostupa. Desno se već vidi kako se s ulice stubama dolazi do glavnog ulaza, a ispod terase ulazi u galeriju.

| Prva proba položaja ceste | Prvi model Doma kulture |
| --- | --- |
| ![Jednostavni oblici zgrada uz cestu](slike/model.webp) | ![Prva izvedba pročelja i stuba s privremenim vozilom](slike/prva.webp) |

Iz [vožnje Pregradom](https://apps.pregrada.info/tour/) preuzeli smo vozila, komande, kamere, zvuk, raslinje i prilagodbe za mobitele. Cestu do crkve izgradili smo prema karti i visinskim podacima, a pročelja prema nacrtima i fotografijama.

Jedan se propust vidio tek izbliza. Pred dvama trijemovima staza je postojala u modelu, ali je trava bila viša, pa je izgledalo kao da staza završava prije stuba. Zato [provjera prilaza](../tests/route.test.mjs) danas uspoređuje visine površina na 96 mjesta.

## Izvori dionice

- Polazište je uz spoj pješačkog prilaza s ulicom (46.2077217° N, 16.0431252° E), a prijelaz je nasuprot crkvi (46.2088423° N, 16.0400268° E). Do sredine prijelaza ima 288,2 m. Vođena vožnja završava 4,6 m ranije, oko 283,6 m od polazišta. Položaj ulice i obrisi zgrada temelje se na [OpenStreetMapu](https://www.openstreetmap.org/?mlat=46.2077217&mlon=16.0431252#map=19/46.2077217/16.0431252). © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).
- Adresa, stubište, povišeni ulaz, ograda, ružičasto podnožje i crveni krov potvrđeni su u [strategiji TKIC-a, str. 8](https://www.tkic.hr/wp-content/uploads/2025/07/Strategija-razvoja-TKIC-d.o.o.-Lepoglava-za-razdoblje-2022.-%E2%80%93-2026.pdf#page=8). Gradska [tehnička dokumentacija, str. 21–23](https://www.lepoglava.hr/uploads/dokumenti_2023/Prilog%207.%20Tehnicka%20dokumentacija%20%20-%20Adaptacija_TKIC.pdf#page=22) daje tlocrt terase i stubište s dva kraka od osam uspona po 17 cm i podestom od 1,55 m. [Fotografija s otvorenja galerije](https://www.lepoglava.hr/wp-content/uploads/2023/12/otovorenje_galerije_cipke_01.jpg) pokazuje izvedenu donju ogradu, nadstrešnicu i otvore. [Izvješće za 2024.](https://www.lepoglava.hr/wp-content/uploads/2025/07/Izvjestaj-o-radu-TKIC-a-d.o.o.-za-2024.-godinu.pdf#page=23) bilježi naknadne radove na stubištu i pristupačnosti. Današnje stanje treba potvrditi.
- Visine duž trase i na zemljištu uz crkvu interpolirane su iz DGU rastera RH_ELEV_106. Kod Doma kulture os je oko 240,26 m, a kod prijelaza nasuprot crkvi oko 232,05 m. Na početku je nagib približno 4,5%. Širine, presjeci nogostupa, visine kuća, sadnja i pojedinosti prometnih oznaka procijenjeni su iz uličnih snimki. [DGU Geoportal](https://geoportal.dgu.hr/cms/podaci-i-servisi/)

### Dvostruka provjera ulice

U svakom retku su poveznice na isto mjesto. Možete ih otvoriti iz znatiželje ili cijelu tablicu prepustiti agentu. Upute o položaju kamere i mjerenjima u nastavku služe mu za ponavljanje provjere.

Pregled 1. siječnja 2027. Googleove panorame snimljene su u listopadu 2025. Appleov mrežni prikaz nije pokazao datum snimanja. Appleove točke i smjerovi približni su i ponegdje prikazuju drugi dio istog pročelja. Prije usporedbe poravnajte uglove zgrade, rub nogostupa i najbliži stup. Ako se karte razlikuju, zabilježite vidljivu promjenu i provjerite još jedan kut. Otvorite i povratni pogled. Za snijeg u poveznici igre zamijenite `vrijeme=sunce` s `vrijeme=snijeg`.

| Što pregledati | Igra | Google Street View | Apple Look Around |
| --- | --- | --- | --- |
| Dom kulture | [sv-prilaz](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-prilaz) | [119°](https://www.google.com/maps/@?api=1&map_action=pano&pano=5DI_xvRw3tLXIaKG1zx8xA&heading=119&pitch=-2&fov=90) | [Pogled](https://maps.apple.com/look-around?z=18&address=Ulica+Hrvatskih+Pavlina+7%2C+42250+Lepoglava%2C+Croatia&coordinate=46.207853%2C16.043373&name=Ulica+Hrvatskih+Pavlina+7&_mvs=CiQJqQBU85waR0ARONP4NP4KMEAZAMCq4HURckAhWkoFT%2FgtYUA%3D) |
| Dom kulture uz park | [sv-povratak](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-povratak) | [316°](https://www.google.com/maps/@?api=1&map_action=pano&pano=AIqkJ_W4BkydDFXFwSRGBQ&heading=316&pitch=-2&fov=90) | Nema spremljenog kadra |
| Prijelaz uz trgovine | [sv-prijelaz](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-prijelaz) | [139°](https://www.google.com/maps/@?api=1&map_action=pano&pano=ouTlhGov-AN2mmgzGuPRfg&heading=139&pitch=-6&fov=90) | Nema spremljenog kadra |
| Zabati i trijemovi | [sv-trijem](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-trijem) | [218°](https://www.google.com/maps/@?api=1&map_action=pano&pano=ouTlhGov-AN2mmgzGuPRfg&heading=218&pitch=-4&fov=90) | [Pogled](https://maps.apple.com/look-around?z=18&address=Ulica+Hrvatskih+Pavlina+3%2C+42250+Lepoglava%2C+Croatia&coordinate=46.208749%2C16.041934&name=Ulica+Hrvatskih+Pavlina+3&_mvs=CiQJzjCZfrQaR0AR%2FNPetrcKMEAZAEAS0lO%2FcUAhMAYrwhwdbkA%3D) |
| Izlozi i paketomat | [sv-izlozi](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-izlozi) | [45°](https://www.google.com/maps/@?api=1&map_action=pano&pano=6QiZK7Cd_Gyt2BHmU05Y1w&heading=45&pitch=2&fov=90) | [Pogled](https://maps.apple.com/look-around?z=18&address=Ulica+Hrvatskih+Pavlina+3%2C+42250+Lepoglava%2C+Croatia&coordinate=46.208749%2C16.041934&name=Ulica+Hrvatskih+Pavlina+3&_mvs=CiQJzjCZfrQaR0AR%2FNPetrcKMEAZAEAS0lO%2FcUAhLo17us%2BpdUA%3D) |
| Zavoj prema crkvi | [sv-north](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-north) | [293°](https://www.google.com/maps/@?api=1&map_action=pano&pano=FMNyvM8sc5K5mm_n0tBIRw&heading=293&pitch=-2&fov=90) | [Pogled](https://maps.apple.com/look-around?z=18&address=Ulica+Hrvatskih+Pavlina+3%2C+42250+Lepoglava%2C+Croatia&coordinate=46.208749%2C16.041934&name=Ulica+Hrvatskih+Pavlina+3&_mvs=CiQJzjCZfrQaR0AR%2FNPetrcKMEAZAEAS0lO%2FcUAhIhIJHrazcUA%3D) |
| Kolni prilaz samostanu | [sv-samostan](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-samostan) | [285°](https://www.google.com/maps/@?api=1&map_action=pano&pano=zAZTTf6iTFspYrAgMAoEKw&heading=285&pitch=-4&fov=90) | Nema spremljenog kadra |
| Južna kapela | [sv-crkva-2025](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-crkva-2025) | [352°](https://www.google.com/maps/@?api=1&map_action=pano&pano=UgjR-Jd0Y0ZV1rNFRogkew&heading=352&pitch=27&fov=108) | [Pogled](https://maps.apple.com/look-around?z=18&address=Trg+Prvog+Hrvatskog+Sveu%C4%8Dili%C5%A1ta+8%2C+42250+Lepoglava%2C+Croatia&coordinate=46.209263%2C16.039881&name=Trg+Prvog+Hrvatskog+Sveu%C4%8Dili%C5%A1ta+8&_mvs=CiQJSFzh1rsaR0ARuIlxYkAKMEAZAMAR1EagcUAhfTGShpgQdkA%3D) |
| Povratak uz parkiralište | [sv-istok](https://apps.pregrada.info/lepoglava/?vrijeme=sunce&pogled=sv-istok) | [98°](https://www.google.com/maps/@?api=1&map_action=pano&pano=UgjR-Jd0Y0ZV1rNFRogkew&heading=98&pitch=-5&fov=90) | [Pogled](https://maps.apple.com/look-around?z=18&address=Trg+Prvog+Hrvatskog+Sveu%C4%8Dili%C5%A1ta+8%2C+42250+Lepoglava%2C+Croatia&coordinate=46.209263%2C16.039881&name=Trg+Prvog+Hrvatskog+Sveu%C4%8Dili%C5%A1ta+8&_mvs=CiQJSFzh1rsaR0ARuIlxYkAKMEAZAMAR1EagcUAhmkQIG6%2FGV0A%3D) |

Za svih devet usporedbi odaberite sunce i prozor od 1024 × 640 piksela. Ulične snimke i igra imaju različite objektive. U igri su zasebno podešeni položaj, visina, nagib i vidni kut svakog kadra. Pri ponovnom pregledu zadržite iste postavke i označite preostale razlike. Sakrijte karticu adrese i tražilicu, a ostavite izvor i datum panorame.

## Što još treba potvrditi

**Dom kulture.** Usporedite [prilaz s ulice](https://www.google.com/maps/@?api=1&map_action=pano&pano=5DI_xvRw3tLXIaKG1zx8xA&heading=119&pitch=-2&fov=90) i [pogled prema parkiralištu](https://www.google.com/maps/@?api=1&map_action=pano&pano=5DI_xvRw3tLXIaKG1zx8xA&heading=86&pitch=-5&fov=90). Donji krak na panorami izgleda dulji nego u nacrtu. U modelu ima 12 uspona do podesta i još šest do ulaza. Stvarni broj treba prebrojiti na terenu.

U oba pogleda s iste točke provjerite prednji kut zgrade, odvodnu cijev na kraju zida sa zelenim platnom i istaknuti kut dvorane iza njega. Zid završava odmah iza platna, a prema dvorani vodi kosi spoj. Usporedite i [fotografiju TKIC-a](https://www.tkic.hr/wp-content/uploads/2024/02/ilustracija-tkic-2.jpg). Na [tlocrtu OpenStreetMapa](https://www.openstreetmap.org/way/1498761283) prvi je bočni brid dug oko 6,2 m. Za vidljivi dio zida na katu procijenili smo 5,08 m prema projekciji na obje snimke. Stara inačica imala je 7,35 m. Točnu mjeru, spoj krovova i detalje stražnjeg krila tek treba potvrditi na terenu.

U modelu donji krak zauzima 3,93 m od ukupnih 4,80 m. Ostatak zauzima žardinjera uz ružičasti zid. To su procjene prema fotografijama. Od parkirališta do prve stube mora ostati otvoren prolaz uz paketomat. Pogledajte odozgo je li stup izvan prve stube i dodiruje li popločenje cijelu njezinu širinu. S podesta se mora moći skrenuti na bočni prilaz uz rampu.

Na [drugom kraju terase](https://www.google.com/maps/@?api=1&map_action=pano&pano=60a1BH8LyAX0_ZQCeywomQ&heading=49&pitch=-6&fov=90) trava dopire do kosog betonskog ruba, a živica do gornjih stuba. Visoki trokutasti zid na tom mjestu bio je pogreška u modelu.

**Trgovine i trijemovi.** Na izlozima usporedite zajedničke stube i plavo-bijeli paketomat. Kod trijemova pogledajte bočni zid, dva reda manjih prozora u sredini i rešetku na donjem lijevom prozoru. Iza živice se ne vidi cijeli put do stuba pa je položaj staze procjena. Izlozi se iz kamere igre vide iz bližeg položaja.

**Crkva i samostan.** Na povratku od crkve provjerite red grmova, svjetiljke i parkirna mjesta uz kameni zid. Na snimkama se razlikuju vozila i godišnje doba. Raspored parkiranih automobila, širina prilaza uz samostan, njegova skrivena završnica, boje i visine raslinja ostaju procjene.

## Provjera iz tri udaljenosti

U [izvornoj Pregradi](https://apps.pregrada.info/tour/?pogled=square&vrijeme=sunce) pogledajte kako se pri kretanju vide sjene, tekstura kolnika i raslinje. Za položaj, oblik i boju zgrada koristite snimke mjesta koje gradite.

| Odakle gledati | Što usporediti sa snimkom ulice | Zbog čega vratiti na doradu |
| --- | --- | --- |
| Iz prilaza, prije zavoja | Nagib, obris krova, položaj zvonika i kuće iza prvog reda | Zgrada zaklanja orijentir koji bi trebao biti vidljiv ili se cijela pojavi tek u zavoju |
| Iz auta pred zgradom | Širinu pročelja prema susjednim vratima, broj i raspored prozora, položaj prijelaza i rubnjaka | Pogrešan broj otvora, preširok zid, trag guma prelazi s kolnika na rubnik bez skretanja |
| Od nogostupa do vrata | Oba ruba staze, spoj cijele donje stube s opločenjem, podest, rukohvat i prolaz uz grmlje | Trava presijeca stazu, podest lebdi, prolaz završava u ogradi ili ga zatvara paketomat |

Za oba smjera snimite igru pri 1024 × 640 po suncu i snijegu. Najprije poravnajte tri orijentira izvan detalja koji provjeravate. Ako se ne mogu poravnati, označite kadar kao neusporediv. Za svaki nalaz navedite pogled, vidljivu razliku, izvor i ishod **potvrđeno**, **za doradu** ili **ne vidi se**. Nakon popravka ponovite isti kadar i prođite dionicu u pokretu. Sjena koja se pojavi tek pri kretanju traži doradu.

## Pravilo za stabilno izdanje

Razriješite sve nalaze za doradu. Nevidljive dijelove označite kao procjene. Provjerite oba grafička prikaza, Fiću i Fergusona, preuzimanje upravljanja, promjenu kamere, dodirne komande i oporavak nakon prekida. Primijenite [granice za fizički telefon](tehnika.md#protokol-za-stvarni-telefon). Bez tih mjerenja vožnja ostaje probna.

## Kako snimiti Fiću i usporediti pet mjesta

> Prema uputama iz docs/biljeske.md snimi Fiću i pet pogleda iz igre. Za svaki pogled pronađi dostupnu panoramu. Pokaži mi usporedbe jednu uz drugu i upozori me ako se položaji kamera razlikuju.

Agent pri snimanju koristi sljedeće postavke.

1. Na računalu otvorite [Fiću izbliza](https://apps.pregrada.info/lepoglava/?pogled=foto-fico&vrijeme=sunce&sat=14:00&oblaci=10). Za prikaz cijelog vozila upotrijebite vodoravni prozor omjera 3 ∶ 2. Tipkom **H** sakrijte kontrole. Ponovnim pritiskom vraćate ih na zaslon.
2. Za usporedbu s panoramama iz listopada 2025. koristite vodoravni prozor omjera 16 ∶ 10. Redom otvorite [Dom kulture](https://apps.pregrada.info/lepoglava/?pogled=foto-dom&vrijeme=jesen&sat=12:40&oblaci=10), [kuću s dva zabata](https://apps.pregrada.info/lepoglava/?pogled=foto-trijemovi&vrijeme=jesen&sat=12:40&oblaci=10), [zavoj](https://apps.pregrada.info/lepoglava/?pogled=foto-zavoj&vrijeme=jesen&sat=12:40&oblaci=10), [crkvu](https://apps.pregrada.info/lepoglava/?pogled=foto-crkva&vrijeme=jesen&sat=12:40&oblaci=10) i [pogled od samostana](https://apps.pregrada.info/lepoglava/?pogled=foto-povratak&vrijeme=jesen&sat=12:40&oblaci=10). Svaka poveznica postavlja auto i kameru u samoj igri. Za ponavljanje snimaka na računalu odabrana je postojeća rezolucija **Maks.** pri 2048 × 1280, a za krupni plan 2940 × 1960. Na mobitelu ostavite automatsku postavku.
3. Usporedite najprije vrhove krovova, zatim rubnike i položaj ulaza. Uz svaku usporedbu navedite datum panorame i označite snimku igre. Kutovi su približni. Za provjeru dijelova koje zaklanja vozilo otvorite izvorne kadrove iz tablice pri vrhu stranice. Fotografije ulice čuvajte izvan igre i repozitorija.

Na krovu, vratima i poklopcu prtljažnika Fiće vidi se autorski uzorak nadahnut [lepoglavskom čipkom](https://lepoglava-info.hr/posjetite/lepoglavska-cipka/). Na prednjoj i stražnjoj pločici stoji zamišljena oznaka **LP 1399-AD**. Godina se odnosi na [prvi pisani spomen Lepoglave](https://www.lepoglava.hr/povijest-lepoglave/).
