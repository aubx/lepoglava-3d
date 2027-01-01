# Vožnja Lepoglavom

[![Zaigrajte u pregledniku](docs/oznake/zaigraj.svg)](https://apps.pregrada.info/lepoglava/)
[![Three.js](docs/oznake/three.svg)](https://threejs.org/)
[![WebGL 2](docs/oznake/webgl.svg)](docs/tehnika.md#lokalno-pokretanje-i-provjere)

**[Sjednite za volan zelenog Fiće](https://apps.pregrada.info/lepoglava/)** i provozajte se od Doma kulture do crkve u Lepoglavi. Ova kratka 3D igra radi u pregledniku na računalu i mobitelu, bez instalacije.

![Zeleni Fićo pred Domom kulture, s motivima lepoglavske čipke na prednjem poklopcu, vratima i krovu](docs/slike/dom.webp)

Za vožnju koristite strelice na tipkovnici ili tipke na zaslonu mobitela. Odaberite **Razgledavanje** ako želite da Fićo vozi sam. U postavkama ga možete zamijeniti traktorom Ferguson.

## Kako je nastala 3D Lepoglava

Krenuli smo od [izvorne vožnje Pregradom](https://apps.pregrada.info/tour/). Već smo imali vozila, kamere i komande. Za Lepoglavu smo iznova izradili **288 metara Ulice hrvatskih pavlina**, od Doma kulture do pješačkog prijelaza kod crkve.

**Cesta i teren.** Na [OpenStreetMapu](https://www.openstreetmap.org/?mlat=46.2077217&mlon=16.0431252#map=19/46.2077217/16.0431252) pronašli smo zavoje, raskrižja i obrise zgrada. Satelitske snimke pomažu provjeriti raspored kuća i dvorišta. Iz [visinskih podataka Državne geodetske uprave](https://geoportal.dgu.hr/) izračunali smo nagib. Cesta se od Doma kulture do prijelaza kod crkve spušta oko osam metara.

**Od fotografija do 3D modela.** Uz pomoć umjetne inteligencije usporedili smo fotografije, nacrte i poglede s ulice. Za izradu i prikaz 3D modela koristili smo biblioteku [Three.js](https://threejs.org/). Prvo smo odredili veličinu zgrada i oblik krovova, zatim dodali prozore, stubišta, ograde i natpise koje vozač vidi iz auta.

| Početak leta kod crkve | Za volanom kod Doma kulture |
| --- | --- |
| ![Zvonik i krov crkve iz zraka](docs/slike/pocetak.webp) | ![Pogled iza Fiće na početku vožnje](docs/slike/voznja.webp) |

**Usporedba sa stvarnom ulicom.** Kameru u igri postavili smo što bliže položaju s kojeg je snimljena ulica. [Usporedba s Google Street Viewom i Apple Look Aroundom](docs/biljeske.md#dvostruka-provjera-ulice) otkrila je, primjerice, da je bočni zid Doma kulture sa zelenim platnom preširok. Suzili smo ga, doradili stubište i ponovno snimili prilaz iz oba smjera.

**Probne vožnje i dorade.** Fićom i Fergusonom isprobali smo skretanja i zaustavljanje pred zaprekama. Kad smo uočili da trava prekriva stazu do stuba, popravili smo prilaz i dodali [automatsku provjeru](docs/tehnika.md#kako-provjeriti-ono-što-se-vidi) koja će upozoriti ako se problem ponovi.

**Fićo s lepoglavskom čipkom.** Uzorak na poklopcu, vratima i krovu nadahnut je lokalnom čipkom. Na pločici **LP 1399-AD** je godina [prvog pisanog spomena Lepoglave](https://www.lepoglava.hr/povijest-lepoglave/).

[![Čipka na krovu, vratima i poklopcu te pločica na prednjem braniku](docs/slike/fico.webp)](https://apps.pregrada.info/lepoglava/?pogled=foto-fico&vrijeme=sunce&sat=14:00&oblaci=10)

## Želite napraviti vožnju kroz svoje mjesto?

Za početak je dovoljno opisati put, primjerice „Od škole do mosta, pokraj starog mlina.” U [vodiču za početnike](docs/vodic.md) pronaći ćete gotove upute za AI koji može pronaći trasu, izraditi ulicu i pokrenuti probnu vožnju.

| Želim… | Krenite odavde |
| --- | --- |
| Vidjeti prve modele ulice | [Od prve skice do prepoznatljive ulice](docs/biljeske.md#kako-je-nastala-ulica) |
| Odabrati modele, procijeniti trošak i podijeliti posao | [Plan rada i potrošnja za prvi prototip](docs/plan.md) |
| Dodati ulicu ili produljiti postojeću | [Primjer Ulice Ivana Belostenca](docs/ulice.md) |
| Usporediti igru sa stvarnim mjestom | [Devet pogleda, izvori i otvorena pitanja](docs/biljeske.md) |
| Pokrenuti projekt, razumjeti kod i mjeriti memoriju | [Tehnička izvedba i provjere](docs/tehnika.md) |
| Provjeriti promjenu i razumjeti što testovi propuštaju | [Koju provjeru pokrenuti](docs/tehnika.md#koju-provjeru-pokrenuti) |
| Objaviti izmjenu ili podijeliti izvorni kod | [Objava, dozvole i sigurnost](docs/objava.md) |

**Igra je još u razvoju.** Za neke zgrade i prilaze imali smo samo djelomične snimke pa smo dio detalja procijenili. Još treba provjeriti potrošnju memorije i glatkoću vožnje na slabijem mobitelu.

Podaci o karti © [suradnici OpenStreetMapa](https://www.openstreetmap.org/copyright). Visine prema podacima [DGU-a](https://geoportal.dgu.hr/). [Autori i izvori](NOTICE) · [Licence](LICENSING.md)
