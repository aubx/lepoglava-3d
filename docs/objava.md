# Od lokalne probe do objave

[Početak](../README.md) · [Lokalne provjere](tehnika.md#lokalno-pokretanje-i-provjere)

[Javnu vožnju](https://apps.pregrada.info/lepoglava/) možete isprobati odmah. Za svoju verziju agent radi u kopiji [javnog projekta](https://github.com/aubx/lepoglava-3d). Vi birate želite li pokazati probnu vožnju nekolicini ljudi ili je objaviti svima.

## Kako zatražiti probu

> Pripremi privatni pregled igre i provjeri mogu li ga otvoriti na mobitelu. Reci mi tko ima pristup i koliko dugo poveznica vrijedi. Ako alat ne podržava takav pregled, pošalji mi snimke. Provjeri što još nedostaje za objavu, uključujući mjerenja na stvarnom telefonu i dopuštenja za materijale. Zasad ništa ne objavljuj.

Za javnu objavu agent može pripremiti datoteke, provjeriti postavke i opisati kako vratiti prethodnu verziju. Za samu objavu treba imati odobrenje i pristup odabranom poslužitelju. Lozinke i ključevi ostaju izvan razgovora i projekta. [Što provjeriti prije dijeljenja](../LICENSING.md)

## Tehničke upute za agenta i održavatelja

**Prije rada usporedite dvije oznake.** `git rev-parse HEAD` pokazuje lokalni commit. [Oznaka javne probe](https://apps.pregrada.info/lepoglava/deployment.json) pokazuje što igrači dobivaju. Slanje na GitHub samo po sebi ne objavljuje igru. Grana `main` može sadržavati izmjene koje čekaju provjeru na telefonu.

1. Napravite granu, primjerice `git switch -c ulica/belostenca`. Zapišite polazišni commit, uređaj i izmjerene vrijednosti. Prije zahvata spremite kadrove koje ćete ponoviti.
2. Priložite promjene izvornog koda, izvore i rezultate [provjera](tehnika.md). Radne snimke držite izvan Gita. Za dokumentaciju odaberite samo vlastite snimke igre, bez privatnih podataka i metapodataka.
3. Pregledajte `git diff --staged` i `git diff --staged --check`. Predajte granu na pregled. Za stabilno izdanje potrebna je i [provjera na telefonu](biljeske.md#pravilo-za-stabilno-izdanje).

## Za održavatelja poslužitelja

**Skripta za objavu odmah mijenja javnu probu.** Koristi trenutačni commit iz bilo koje grane. Zabilježite javnu oznaku i provjerite granu, commit, lokalne izmjene i razliku prema javnoj inačici. Ako mijenjate samo slike dok ostatak koda čeka provjeru, krenite od javnog commita i usporedite obje izgrađene mape. Razlikovati se smiju samo dogovorene slike. Istu izmjenu sačuvajte na `main`.

Samo `dist/` sadrži gotovu igru. Poslužite je pod `/lepoglava/` preko PHP usmjerivača [router.php](../src/router.php). Na drugom poslužitelju prvo prilagodite putanje, adresu za dijeljenje i pravila usmjeravanja. Razvojni `npm start` služi lokalnom pregledu.

Za postojeći poslužitelj ovlašteni održavatelj iz čistog, provjerenog commita pokreće `bash deployment/deploy.sh`. Privatna konfiguracija izvan Gita daje SSH profil `LEPOGLAVA_SSH_HOST` i punu putanju zajedničke datoteke za zaključavanje `LEPOGLAVA_RELEASE_LOCK`. Host i ključ moraju već biti provjereni. Skripta je prilagođena postojećem Apacheovu poslužitelju i zahtijeva administratorske ovlasti na njemu. Svaku promjenu skripti pregledajte prije pokretanja. Suradnicima za lokalni rad ne trebaju ti podaci.

[Postupak objave](../deployment/receive.sh) priprema novu inačicu, prebacuje aktivnu oznaku i provjerava stranicu, datoteke za mobitel, pomoć i vremenske podatke. Ako provjera nakon prebacivanja ne uspije, vraća prethodnu oznaku. Pri svakoj sljedećoj objavi skripta uspoređuje pravila Apachea i obje ulazne PHP datoteke s instaliranima. Ako se razlikuju, objava se prekida. Održavatelj mora zasebno pregledati i uskladiti instalirane datoteke s predlošcima te provjeriti konfiguraciju Apachea. Čuvaju se tekuća i jedna prethodna inačica. Za naknadni povratak ponovno objavite provjereni prethodni commit iz čiste kopije s odgovarajućim ovisnostima. Usporedite [oznaku izdanja](https://apps.pregrada.info/lepoglava/deployment.json) s `git rev-parse HEAD`. Isprobajte vožnju s javne adrese. Promjena samih uputa ne zahtijeva novu objavu igre.

Izvor vremena `LEPOGLAVA_WEATHER_SOURCE` zadano je isključen. Uključite samo provjeren javni izvor. Nakon provjere strukture i vremena [usluga](../src/vrijeme.php) izdvaja samo dopuštena mjerna polja. Nazivi `station`, `centar` i `klet` potječu iz formata Pregrade. Podatke i kalibraciju treba prilagoditi lokalnim mjerenjima. Nemojte joj dati privatni zapis mjerenja.

## Prije javnog dijeljenja repozitorija

- Pregledajte sve grane, povijest, podatke autora, adrese e-pošte i binarne datoteke. Ponovite provjeru tajni i `npm audit`. Brisanje datoteke iz zadnje inačice ostavlja prijašnje zapise u povijesti.
- Razmotrite treba li javna kopija sadržavati postavke konkretnog poslužitelja. Za javni primjer dovoljne su zamjenske putanje. Zadržite stvarne postavke i pristupne podatke kod održavatelja.
- [Licenca koda](../LICENSE), [izvori pogona](../NOTICE) i [uvjeti za pojedine datoteke](../engine/public/credits.txt) imaju različit opseg. Provjerite smiju li se sirovi modeli, zvukovi, teksture i izvedeni geografski podaci dalje dijeliti. Provjerite uvjete za [OpenStreetMap](https://www.openstreetmap.org/copyright) i konkretni skup [DGU-a](https://dgu.gov.hr/otvoreni-podaci/6596).
- U dokumentaciji su snimke igre i poveznice na panorame. Za javno izdanje zabilježite kojim se dopuštenim podacima može potkrijepiti svaka mjera i izvedeni detalj. Posebno provjerite uvjete korištenih kartografskih usluga. Za sporne elemente pribavite neovisan izvor ili dopuštenje.
