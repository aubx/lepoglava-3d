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

**Kako cijeli grad stane na mobitel?** U Lepoglavi vozimo oko 288 metara. Puna karta [Pregrade](https://apps.pregrada.info/tour/) ima **153 km cesta i 3 244 obrisa građevina**. Za najmanje **690** od tih obrisa izradili smo zaseban model ili posebno razradili pročelje. Za mnoge druge kuće igra prema tlocrtu gradi zidove i krov te raspoređuje prozore prema zajedničkim pravilima. Udaljene zgrade prikazuje jednostavnije.

**Zašto štedimo memoriju?** Ako igra zauzme previše memorije, iPhone je može prisilno ugasiti bez upozorenja. Igra nestane s ekrana usred vožnje, a Safari ponovno učita stranicu ili prikaže poruku o pogrešci. U našem pokusu sustav je ugasio testnu stranicu kad je zauzela oko **1,6 GB na iPhoneu 14 Pro Max** i **2 GB na iPhoneu 15 Pro**. Zato za svaku novu ulicu treba provjeriti potrošnju pri učitavanju i u vožnji. [Kako smo mjerili granice i smanjili potrošnju u Pregradi](docs/tehnika.md#veće-karte-na-mobitelu).

**Fićo s lepoglavskom čipkom.** Uzorak na poklopcu, vratima i krovu nadahnut je lokalnom čipkom. Na pločici **LP 1399-AD** je godina [prvog pisanog spomena Lepoglave](https://www.lepoglava.hr/povijest-lepoglave/).

[![Čipka na krovu, vratima i poklopcu te pločica na prednjem braniku](docs/slike/fico.webp)](https://apps.pregrada.info/lepoglava/?pogled=foto-fico&vrijeme=sunce&sat=14:00&oblaci=10)

## Želite napraviti vožnju kroz svoje mjesto?

**Ne morate znati programirati ni čitati kod.** Vi opišete kamo želite voziti i po čemu prepoznajete ulicu. AI agent može preuzeti sav tehnički posao. Sam pronalazi trasu, izrađuje 3D modele, piše kod, pokreće igru i popravlja pogreške koje otkrije tijekom probne vožnje.

U [alatu koji agentu omogućuje rad na projektu](docs/plan.md#kako-odabrati-ai-model) možete početi ovom porukom. Promijenite samo ime mjesta i opis puta.

> Želim 3D vožnju kroz [ime mjesta], od škole do mosta pokraj starog mlina. Uzmi https://github.com/aubx/lepoglava-3d kao polazište. Radi u zasebnoj kopiji i slijedi upute iz AGENTS.md. Pronađi put na karti i pokaži mi što predlažeš za prvu vožnju. Kad odaberem dionicu, izradi je, isprobaj i popravi što ne radi. Pošalji mi poveznicu za probu i slike iz igre uz snimke stvarne ulice. Nemoj ništa javno objaviti.

Kad otvorite probnu vožnju, dovoljno je reći „Most je u stvarnosti uži, a odmah iza njega vidi se mlin.” Agent provjerava primjedbu, popravlja model i pokazuje isti pogled prije i poslije.

**[Od prve poruke do probne vožnje](docs/vodic.md)** · [Kako dodati ulicu](docs/ulice.md) · [Koji alat odabrati i koliko smo potrošili](docs/plan.md)

### Ako vas zanima kako igra radi

- [Prve skice, izvori i devet usporedbi sa stvarnom ulicom](docs/biljeske.md)
- [Kako agent pokreće igru, provjerava vožnju i mjeri potrošnju memorije](docs/tehnika.md)
- [Kako pripremiti igru za objavu](docs/objava.md)

**Igra je još u razvoju.** Za neke zgrade i prilaze imali smo samo djelomične snimke pa smo dio detalja procijenili. Još treba provjeriti potrošnju memorije i glatkoću vožnje na slabijem mobitelu.

Podaci o karti © [suradnici OpenStreetMapa](https://www.openstreetmap.org/copyright). Visine prema podacima [DGU-a](https://geoportal.dgu.hr/). [Autori i izvori](NOTICE) · [Licence](LICENSING.md)
