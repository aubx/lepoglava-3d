# Tko radi što i koliko to košta

[Početak](../README.md) · [Upute za AI](vodic.md) · [Dodavanje ulice](ulice.md)

## Kako odabrati AI model

**Za početak je dovoljan jedan model, primjerice Claude ili GPT.** Za usporedbu igre sa stvarnom ulicom odaberite model koji može pregledati slike. Za izradu igre provjerite može li u vašem alatu otvoriti projekt, uređivati datoteke i pokrenuti provjere.

Prije nego što platite dodatnu pretplatu, isprobajte model koji već imate. Dajte mu snimku igre i fotografiju istog ulaza iz sličnog kuta.

> Usporedi put od nogostupa do vrata na ove dvije slike. Pokaži gdje počinje prva stuba, gdje završava ograda i može li se proći pokraj nje. Odvoji vidljive razlike od onoga što se iz ovog kuta ne može zaključiti. Zasad ništa ne mijenjaj.

Ako živica skriva donju stubu, koristan odgovor predlaže pogled s druge strane. Broj skrivenih stuba ostaje nepoznat. Za usporedbu modela upotrijebite iste slike i zadatak pa usporedite točnost nalaza, vrijeme i trošak.

Najprije zatražite plan, zatim izradu kratke dionice. Za pregled otvorite novi razgovor i priložite izvorne snimke i rezultat bez zaključaka iz prvog razgovora. Ako imate više modela, povoljnijem možete prepustiti ponavljajuće izmjene.

## Kako procijeniti opseg posla

Za prvu probu odaberite jednu prepoznatljivu zgradu, zavoj i prilaz. Usporedite dvije moguće lokacije po dostupnosti novijih snimaka, složenosti raskrižja i onome što igrač vidi iz auta. U Lepoglavi je na samo 24 m uz Dom kulture trebalo uskladiti visinu galerije, dva stubišta, ogradu i paketomat. Kilometraža sama malo govori o cijeni.

**Prvo tražite procjenu.**

> Na ruti od [polazište] do [cilj] pronađi dvije moguće dionice za prvu probu. Za svaku navedi koliko ima posebnih zgrada, raskrižja i ulaza, što preuzimamo iz igre, što ne vidiš na snimkama i koliko će koštati jedna proba s dva pregleda. Razdvoji ljudske sate, AI, vanjske usluge i hosting. Ne troši iznad [iznos] bez odobrenja. Prije izrade pokaži preporuku.

## Kako smo podijelili posao u Lepoglavi

| Posao | Tko ga preuzima | Što mora vratiti |
| --- | --- | --- |
| Trasa, nejasni izvori, izgled crkve i odluke o kvaliteti | GPT Astra, u načinu Persistent kad je dostupan | Plan, usporedive kadrove, poznate mjere i odvojene procjene |
| Ponavljajući zahvati i pisanje uputa | GPT Sol uz uzak zadatak | Popis promijenjenih datoteka, naredbu za provjeru i rezultat |
| Neovisan pregled | Dva odvojena zadatka za Sol | Prvi prati put pješaka. Drugi vozi, provjerava kartu i traži pogreške na mobitelu. |
| Završna odluka | Astra i osoba koja poznaje ulicu | Provjereni popravci, preostale razlike, mjerenja i odluka o objavi |

U radu 1. siječnja 2027. koristili smo `gpt-6.3-astra` i `gpt-6.2-sol`. U alatu provjerite aktualne inačice, cijene i dostupnost. U trajnoj sesiji zadržite odluke o mjerilu, kameri i potrošnji. U repozitorij spremite i sažetak kako bi posao mogao preuzeti netko tko nema pristup razgovoru.

## Koliko je potrošeno na prvi prototip Lepoglave

Prema procjeni autora, za prvi prototip Lepoglave (PoC) iskorišteno je **oko 15 % tjedne kvote u sklopu pretplate ChatGPT Pro**. Procjena ne uključuje kasnije dorade i proširenja. Iz tog se postotka ne može izračunati trošak u eurima.

**Potrošnja AI kvote uvelike ovisi o složenosti objekata i razini detalja koje igrač vidi izbliza.** Modeliranje jedne crkve sa zvonikom, lučnim prozorima i ukrašenim pročeljem može potrošiti više kvote od izrade cijele ulice sličnih kuća za koje već imate modele. Svaki dodatni krug usporedbe sa snimkama i ispravljanja detalja povećava potrošnju. Zato za svoje mjesto procijenite koliko objekata treba izraditi od početka, a koliko ih možete prilagoditi iz postojeće igre.

## Primjer proračuna za jednu probu

Za svoju probu zapišite stanje kvote prije i poslije rada, uključujući rad pomoćnih agenata. Posebno pratite stvarne izdatke i vrijeme. Iznosi u tablici služe samo kao primjer.

| Što pratite | Primjer izračuna | Kako tumačiti rezultat |
| --- | --- | --- |
| Dodatno plaćanje | Nema nadoplate ni plaćenih izvora | 0 € dodatnog troška |
| Vrijeme za provjeru i dorade | 2 sata × 20 € po satu | 40 € vrijednosti rada |

Pretplatu zabilježite kao zaseban mjesečni trošak. Ako suradnika plaćate po satu, u izdatke uključite njegov račun. Ako sami provjeravate igru, zabilježite vrijeme zasebno.

<details>
<summary>Ako se AI plaća prema potrošnji</summary>

Za obračun prema tokenima za svaki model posebno pomnožite broj ulaznih i izlaznih tokena s njihovim cijenama za milijun i podijelite s milijun. Predmemorirani ulaz obračunajte po njegovoj tarifi samo jednom. Dodajte naplaćene alate. Mjesečni hosting vodite zasebno. Nakon prve probe zabilježite stvarni trošak po zgradi i po krugu popravaka, pa tek tada planirajte ostatak ulice.

</details>

## Što predati sljedećoj osobi

> Predaj poveznicu na privatni projekt, provjeri pristup novog suradnika i priloži oznaku verzije, poveznicu na probu, početnu i završnu točku, izvore s datumima, snimke prije i poslije iz istog kuta, rezultate na istom telefonu i stvarni trošak. Navedi gdje se procjene razlikuju od izvora. Za svaki otvoreni problem napiši kako ga mogu ponoviti i po čemu ću znati da je riješen.

Primjer dobre prijave glasi „U pogledu `rub-trijem-1` pogledaj donju stubu. Trava se vidi između betona i stube. Snimi isti kut poslije popravka i provjeri najvišu plohu duž cijelog ruba.”
