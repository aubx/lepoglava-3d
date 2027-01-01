# Odabir modela i procjena troška prve dionice

[Početak](../README.md) · [Upute za AI](vodic.md) · [Dodavanje ulice](ulice.md)

## Kako odabrati AI model

Za početak je dovoljan **jedan agent**. Možete koristiti GPT ili Claude u alatu koji omogućuje rad na projektu. Model analizira slike i predlaže rješenja. Agent s pristupom datotekama i pregledniku može i primijeniti izmjene, pokrenuti igru te provjeriti rezultat. Ne morate znati programirati ni sami organizirati više agenata.

Prije nego što potrošite vrijeme na cijelu ulicu, iskušajte agenta na jednom ulazu.

> Otvori https://github.com/aubx/lepoglava-3d i pokreni igru u vlastitoj kopiji. Pronađi u projektnim bilješkama pogled na Dom kulture i odgovarajuću snimku ulice. Pokaži mi isti prizor iz igre i poveznicu na panoramu. Gdje počinje prva stuba i može li se proći uz paketomat? Reci što se iz tog kuta ne vidi. Ako nemaš pristup nekom izvoru, navedi kojem.

Ako živica skriva donju stubu, dobar odgovor predložit će pogled s druge strane. Ako model navede točan broj skrivenih stuba, pitajte ga na čemu temelji tu tvrdnju.

## Koliko je potrošeno na prvi prototip Lepoglave

Za izradu Lepoglave koristili smo **ChatGPT Pro po cijeni od 200 USD mjesečno**. Procjenjujemo da smo na prvi prototip potrošili **oko 15 % tjedne kvote**. Ta procjena ne uključuje kasnije dorade i proširenja.

Potrošnja ovisi o složenosti objekata i količini detalja vidljivih iz auta. Jedna crkva sa zvonikom, lučnim prozorima i ukrašenim pročeljem može zahtijevati više rada od cijele ulice sličnih kuća za koje već imate modele. U Lepoglavi smo na samo 24 m uz Dom kulture usklađivali dva stubišta, ogradu, ulaz u galeriju i paketomat.

## Kako procijeniti trošak za svoje mjesto

Prije izrade cijele ulice odaberite kratku dionicu s detaljima kakvih će biti i na ostatku trase.

> Na putu od [polazište] do [cilj] predloži dvije dionice za prvu probu. Za svaku navedi koje modele možemo preuzeti iz igre, što treba izraditi i za što nedostaju snimke. Preporuči jednu dionicu i objasni zašto. Navedi koje bi usluge trebalo dodatno platiti. Prije izrade pričekaj moj odabir.

Za stvarnu potrošnju mjerodavan je podatak na vašem računu. Ako ga agent ne vidi, možete usporediti preostalu kvotu prije i poslije prve dionice. Za procjenu sljedeće neka agent usporedi koliko će novih zgrada, ulaza i raskrižja morati izraditi.

## Kako smo podijelili posao u Lepoglavi

- **GPT Astra** (`gpt-6.3-astra`) koristili smo za planiranje trase, usporedbu izvora i modeliranje crkve. Ako je dostupan način **Persistent**, agent može nastaviti rad u istom razgovoru. Odluke o mjerilu, kameri i ograničenjima mobitela treba spremiti i u projekt.
- **GPT Sol** (`gpt-6.2-sol`) koristili smo za ponavljajuće izmjene, pisanje uputa i pregled pojedinih problema, primjerice može li pješak od parkirališta doći do vrata.

Ako alat podržava više agenata, glavni ih agent može sam organizirati. Za neovisnu provjeru možete mu poslati kratku poruku.

> Zaduži drugog agenta da usporedi igru sa stvarnom ulicom, a da mu prije toga ne kažeš koje si pogreške pronašao. Provjeri njegove primjedbe, ispravi potvrđene pogreške i pokaži mi iste kadrove nakon popravaka.

## Što predati sljedećoj osobi

> Pripremi kratku bilješku za nastavak rada. Navedi kako pokrenuti probu i dodaj poveznicu ako postoji. Uključi oznaku inačice, izvore s datumima, usporedne snimke i rezultate provjera na telefonu. Uz svaki otvoreni problem objasni gdje se vidi i kako ponoviti provjeru. Odvoji procjene od potvrđenih podataka.

Tako sljedeća osoba može agentu reći „Nastavi prema bilješkama i najprije popravi prilaz do prve stube.” [Kako pripremiti objavu](objava.md)
