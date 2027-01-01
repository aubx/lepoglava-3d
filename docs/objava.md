# Kako isprobati i objaviti svoju vožnju

[Početak](../README.md) · [Prva vožnja](vodic.md) · [Lokalne provjere](tehnika.md#lokalno-pokretanje-i-provjere)

**Na svojem računalu možete voziti bez hostinga.** Ako želite da drugi mogu igrati i kad ugasite računalo, trebate web hosting. To je usluga koja igru drži dostupnom na internetu. Kopija projekta na GitHubu sadrži datoteke za izradu vaše igre.

## Kako zatražiti probu

Ako agent radi na vašem računalu, može vam otvoriti igru u pregledniku. Ako radi u oblaku, zatražite privatni pregled. Adresa koja sadrži `localhost` ili `127.0.0.1` vodi na uređaj na kojem je otvarate. Zato tom adresom na mobitelu ne možete pokrenuti igru s računala.

> Pokreni moju kopiju igre i otvori je na ovom računalu. Ako radiš u oblaku, provjeri nudi li alat privatni pregled koji mogu otvoriti na mobitelu. Reci mi tko mu može pristupiti i do kada. Ako nema takvog pregleda, pokaži mi snimke i predloži kako mogu samostalno voziti. Nemoj ništa javno objaviti.

## Gdje smjestiti igru

**Ako već imate web stranicu**, prvo provjerite može li se igra smjestiti uz nju, primjerice na adresu `https://primjer.hr/voznja/`. Ovu poruku možete poslati onome tko održava stranicu.

> Možemo li na našem hostingu pokrenuti igru koja koristi PHP 8.5 i HTTPS? Treba nam zasebna mapa u kojoj se zahtjevi za igru, uključujući putanju `mobile/`, mogu usmjeriti na jednu PHP skriptu. Možemo li probnu verziju zaštititi prijavom i koliko bi to dodatno koštalo?

**Ako nemate hosting**, zamolite agenta da provjeri ponude prije nego što išta platite. Dovoljan je običan web hosting koji ispunjava gornje uvjete. Ne morate unajmiti vlastiti virtualni poslužitelj (VPS). Usluga [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) podržava samo statičke stranice, a ovoj igri treba PHP.

> Želim da se moja vožnja može otvoriti na mobitelu i kad mi je računalo ugašeno. Nemam hosting. Usporedi dvije prikladne ponude, provjeri podršku za ovu igru i navedi ukupnu cijenu za prvu godinu i cijenu obnove. Uključi trošak adrese ako se posebno plaća. Preporuči jednostavniju opciju. Nemoj ništa naručiti ni objaviti.

## Kako zatražiti objavu

Kad odaberete hosting, agentu ili održavatelju omogućite pristup samo svojem projektu preko odabrane usluge. Lozinke i ključeve ne šaljite u razgovoru i ne spremajte ih u repozitorij.

> Pripremi igru za [moj hosting] na adresi [željena adresa] prema uputama iz deployment/README.md. Prvo postavi probu dostupnu samo uz prijavu. Provjeri da se bez prijave ne može otvoriti. Isprobaj vožnju i pokaži mi rezultat. Reci što još treba provjeriti na mobitelu i kako možemo vratiti prethodnu verziju. Za javnu objavu pričekaj moje odobrenje.

[Tehničke upute za agenta](../deployment/README.md) opisuju pripremu igre, provjeru pristupa i povratak na prethodnu verziju. Prije dijeljenja provjerite i [uvjete korištenja materijala](../LICENSING.md).

## Prije javnog dijeljenja repozitorija

Ako uz poveznicu za igru želite podijeliti i izvorni kod, zamolite agenta da provjeri što sve ulazi u javnu kopiju projekta.

- Pregledajte sve grane, povijest, podatke autora, adrese e-pošte i binarne datoteke. Ponovite provjeru tajni i `npm audit`. Brisanje datoteke iz zadnje inačice ostavlja prijašnje zapise u povijesti.
- Razmotrite treba li javna kopija sadržavati postavke konkretnog poslužitelja. Za javni primjer dovoljne su zamjenske putanje. Zadržite stvarne postavke i pristupne podatke kod održavatelja.
- [Licenca koda](../LICENSE), [izvori pogona](../NOTICE) i [uvjeti za pojedine datoteke](../engine/public/credits.txt) imaju različit opseg. Provjerite smiju li se sirovi modeli, zvukovi, teksture i izvedeni geografski podaci dalje dijeliti. Provjerite uvjete za [OpenStreetMap](https://www.openstreetmap.org/copyright) i konkretni skup [DGU-a](https://dgu.gov.hr/otvoreni-podaci/6596).
- U dokumentaciji su snimke igre i poveznice na panorame. Za javno izdanje zabilježite kojim se dopuštenim podacima može potkrijepiti svaka mjera i izvedeni detalj. Posebno provjerite uvjete korištenih kartografskih usluga. Za sporne elemente pribavite neovisan izvor ili dopuštenje.
