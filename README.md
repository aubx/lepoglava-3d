# Vožnja Lepoglavom

[![Zaigrajte u pregledniku](docs/oznake/zaigraj.svg)](https://apps.pregrada.info/lepoglava/)
[![WebGL 2](docs/oznake/webgl.svg)](docs/tehnika.md#lokalno-pokretanje-i-provjere)
[![Node.js 24 ili noviji](docs/oznake/node.svg)](docs/tehnika.md#lokalno-pokretanje-i-provjere)
[![PHP 8.5](docs/oznake/php.svg)](docs/tehnika.md#lokalno-pokretanje-i-provjere)

[Kako dodati ulicu](docs/ulice.md) · [Kako napraviti svoje mjesto](docs/vodic.md)

Lepoglava je nastala na temelju [izvorne igre Pregrada Vožnja](https://apps.pregrada.info/tour/). Kamera vas vodi od crkve do zelenog Fiće kod Doma kulture. Za povratak do crkve odaberite **Razgledavanje** ili sami vozite strelicama na tipkovnici ili dodirnim komandama na mobitelu. U postavkama možete prijeći na Ferguson.

![Zeleni Fićo pred Domom kulture, s motivima lepoglavske čipke na prednjem poklopcu, vratima i krovu](docs/slike/dom.webp)

## Od 24 metra do crkve

U prvoj probi mogli smo voziti samo 24 metra uz Dom kulture. Već se tada vidjelo da je ulica previše prazna. Prepoznatljivost su donijeli detalji koje ljudi svakodnevno prolaze, od ograde uz stubište do živice preko puta.

| Prva proba položaja ceste | Prvi model Doma kulture |
| --- | --- |
| ![Jednostavni oblici zgrada uz cestu](docs/slike/model.webp) | ![Prva izvedba pročelja i stuba s privremenim vozilom](docs/slike/prva.webp) |

Iz Pregrade smo preuzeli vozila, način vožnje, kamere, izbornike, zvuk, raslinje i prilagodbe za mobitele. Za Lepoglavu smo prema karti i visinskim podacima izgradili ulicu, a prema tlocrtima i fotografijama pročelja. Od polazišta do prijelaza kod crkve ima oko **288 metara** i osam metara visinske razlike.

| Početak leta kod crkve | Za volanom kod Doma kulture |
| --- | --- |
| ![Zvonik i krov crkve iz zraka](docs/slike/pocetak.webp) | ![Pogled iza Fiće na početku vožnje](docs/slike/voznja.webp) |

Najkorisnije pitanje pri pregledu bilo je jednostavno. **Može li netko s parkirališta doći do prve stube?** Program je pred trijemom pronašao beton, ali igrač je ondje vidio travu. Bila je malo viša. Danas provjera na 96 mjesta uspoređuje visine površina ispred dvaju trijemova.

Fićo je dobio uzorak nadahnut lepoglavskom čipkom. Zamišljena pločica **LP 1399-AD** podsjeća na [prvi pisani spomen Lepoglave](https://www.lepoglava.hr/povijest-lepoglave/).

[![Čipka na krovu, vratima i poklopcu te pločica na prednjem braniku](docs/slike/fico.webp)](https://apps.pregrada.info/lepoglava/?pogled=foto-fico&vrijeme=sunce&sat=14:00&oblaci=10)

## Želite nastaviti rad?

| Želim… | Krenite odavde |
| --- | --- |
| Opisati svoj grad i pregledati rezultat bez programiranja | [Pet koraka i gotove upute za AI](docs/vodic.md) |
| Odabrati modele, procijeniti trošak i podijeliti posao | [Plan rada i potrošnja za prvi prototip](docs/plan.md) |
| Dodati ulicu ili produljiti postojeću | [Primjer Ulice Ivana Belostenca](docs/ulice.md) |
| Usporediti igru sa stvarnim mjestom | [Devet pogleda, izvori i otvorena pitanja](docs/biljeske.md) |
| Pokrenuti projekt, razumjeti kod i mjeriti memoriju | [Tehnička izvedba i provjere](docs/tehnika.md) |
| Provjeriti promjenu i razumjeti što testovi propuštaju | [Koju provjeru pokrenuti](docs/tehnika.md#koju-provjeru-pokrenuti) |
| Objaviti izmjenu ili podijeliti izvorni kod | [Objava, dozvole i sigurnost](docs/objava.md) |

**Ovo je probna vožnja.** Dio zgrada i prilaza modeliran je prema procjeni. Za stabilno izdanje treba potvrditi potrošnju memorije i glatkoću vožnje na stvarnom slabijem telefonu.

Podaci o karti © [suradnici OpenStreetMapa](https://www.openstreetmap.org/copyright). Visine prema podacima [DGU-a](https://geoportal.dgu.hr/). [Autori i izvori](NOTICE) · [Licence](LICENSING.md)
