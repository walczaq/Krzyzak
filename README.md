# Krzyżak

Skandynawka na kafelkach dla dwojga, na żywo w przeglądarce telefonu. Bez kont i instalacji.

**Zagraj:** https://walczaq.github.io/Krzyzak/

## Jak grać

- Hasła stoją w niebieskich polach, strzałka pokazuje, gdzie wpisać odpowiedź. Hasła są krótkie: synonimy, skróty, symbole, uzupełnianki (`_` to brakujący kawałek, np. `_ALOG` → DI), frazeologizmy i obrazki. Dotknij hasła, a całe pojawi się nad planszą (długie hasła nie zawsze mieszczą się w polu).
- Każdy ma 5 kafelków z brakującymi literami. Przeciągasz je na pola (albo dotykasz pola, a potem kafelka) i zatwierdzasz.
- +1 za dobry kafelek, −1 za zły, premia za uzupełnione hasło (tyle punktów, ile liter), +10 za komplet: wszystkie 5 kafelków dobrze w jednym ruchu.
- Wymiana kafelków, podpowiedź za 2 punkty, pas. Koniec, gdy plansza jest pełna albo przez 6 tur nikt nie położy kafelka.
- **Połączenie**: telefony łączą się bezpośrednio (WebRTC, kanał danych; serwery STUN Google i Cloudflare), ruch dochodzi w kilkadziesiąt ms. Serwer ntfy.sh tylko je przedstawia (wiadomości rq/of/an z pełnym SDP, bez dosyłania kandydatów) i co najwyżej raz na minutę dostaje migawkę gry („st”), żeby przeładowany telefon albo telefon bez połączenia bezpośredniego mógł nadrobić. Bez połączenia bezpośredniego (np. ścisła sieć komórkowa) gra działa jak dawniej przez serwer. W nagłówku: „Połączono bezpośrednio”.
- **Tryby** (od 11.12.2026): *Tempo* — **Turowe** (na zmianę) albo **Na żywo** (jednocześnie, wspólny zegar całej gry); *Gra* — **Razem** (wspólny wynik) albo **Przeciwko sobie**. Na żywo + Razem = dawne Razem (wspólny stojak, drabinka poziomów, formaty 7/8/12–15). Na żywo + Przeciwko sobie = wyścig: każdy ma swoje 5 kafelków, worek i plansza wspólne, kto pierwszy zajmie pole, ten ma punkty (format 16 z bajtem flag: 1 zegar, 2 motto, 4 wykładanie liter motta, 8 wyścig). Turowe + Razem = gra na zmianę z jednym wynikiem drużyny (format 11, flaga 32). Turowe + Przeciwko sobie = dawna gra przeciwko sobie.
- **Plansze**: Mała, Średnia, Duża, Olbrzymia (13 × 14) i 2× Olbrzymia (13 × 28, dwa pasy jak 2×–4× Duża), obie olbrzymie z długimi odpowiedziami do 12 liter i przybliżaniem dwoma palcami albo przyciskiem ⊕. Tylko w kategorii Ogólna; w Razem to poziomy 11 i 12 (11 otwarty dla każdego, kto doszedł do 4× Duża).
- **Motto** (nad nim jednym słowem rodzaj: przysłowie, frazeologizm, sentencja, filozofia, literatura, Biblia...; Duża i Olbrzymia; w Razem także 2×–4× Duża, zgadywać można w każdej chwili, format 12/13 = 7/8 z numerem motta, ruch zgadywania z bitem 3): pola z cyferkami składają się w przysłowie, sentencję albo frazeologizm z `src/motta.txt`, pokazane pod planszą. Kafelek w polu z cyferką liczy się podwójnie. W swojej turze można zgadnąć całe motto: trafione +2 za każdą brakującą jeszcze literę i te litery od razu wskakują na planszę (ich kafelki znikają z worka albo ze stojaka; flaga 16 / format 14–15), pudło −2, zgadywanie kończy turę. W kodzie gry (format 11) flaga 8 i numer motta; ruch zgadywania ma bajt z ustawionym bitem 7 (bit 0: trafione).

## Gra na żywo

1. Wpisz imię i wybierz **Zagraj z kimś na żywo**.
2. Wyślij link do pokoju (raz, np. na Instagramie). Druga osoba otwiera go w przeglądarce i dołącza.
3. Ruchy pojawiają się u drugiej osoby od razu. W jednym pokoju można grać dowolnie wiele gier.

Ruchy przesyła darmowy, publiczny serwer [ntfy.sh](https://ntfy.sh): każdy pokój to losowy temat `krzyzak-…`. Kto zna link, widzi grę. ntfy.sh trzyma wiadomości około 12 godzin, a darmowy limit to około 250 wiadomości dziennie na adres IP (jeden ruch to jedna wiadomość). Telefony pamiętają stan gry, więc po dłuższej przerwie wystarczy otworzyć grę: telefon wyśle stan ponownie.

Inny serwer ntfy można podać w adresie: `?serwer=https://moj-ntfy.example`.

## Kategorie, poziomy, czas

- **Kategoria**: „Ogólna” albo temat (Kino i seriale, Motorsport, Motoryzacja, Psychologia i filozofia, Informatyka i AI…). W kategorii **cała plansza składa się wyłącznie z haseł tej kategorii**, dlatego kategoria pojawia się w lobby dopiero od 3000 par (niepełnej nie widać). Kategorie są zawsze na poziomie ultra (hasła dla znawców tematu), łatwiejsze poziomy są w ogólnej. Tematy to pliki `src/tematy/NN_id.txt`: pierwsza linia `@ Nazwa`, potem pary `ODPOWIEDŹ|hasło` z banku, `= nagłówek` (cała sekcja banku) albo `=! nagłówek` (sekcja tylko dla tej kategorii, nie trafia do gry ogólnej). Plan dopisywania haseł: `docs/ROADMAP.md`.
- **Młodzieżowe słowa i memy**: kategoria mieszana, ok. 940 haseł. Slang i memy wchodzą na planszę pierwsze (ok. 1/3 słów od 3 liter), resztę wypełniają zwykłe hasła.
- **Poziom** (tylko w kategorii ogólnej): `src/poziomy.txt`, wiersze `POZIOM|ODPOWIEDŹ|hasło`, 1 = zna 12-latek, 2 = do 18 lat, 3 = do 30, 4 = do 50. Plansza bierze hasła do wybranego poziomu i woli te z dokładnie tym poziomem. Hasło bez wpisu liczy się jako 3.
- **Hasła dla dorosłych (18+)**: przełącznik w kategorii Ogólna, domyślnie wyłączony. Lista w `src/dorosli.txt` (całe sekcje banku i pojedyncze pary). Wyłączony: żadne z tych haseł nie trafia na planszę. Włączony: mają pierwszeństwo, zwykle to 40–65% planszy, reszta to zwykłe hasła. Gość widzi oznaczenie 18+ przed dołączeniem.
- **3 do 6 osób** (grupa): jeden link `#grupa-…` dla wszystkich, poczekalnia z listą osób, grę zaczyna założyciel, kolejne gry ktokolwiek z grających. Te same cztery tryby co we dwoje. Kto dołączy w trakcie, ogląda i gra od następnej gry. W menu ⋯ „Ludzie w grupie”: pominięcie ruchu, usunięcie z gry (punkty zostają, kafelki wracają do worka), wyjście. W grze z zegarem komu skończy się czas, ten odpada, reszta gra dalej. Wspólny stojak na żywo: 8 kafelków (3–4 osoby), 10 (5–6). Najmniejsza plansza: Średnia dla 3–4, Duża dla 5–6.
- **Własne hasła**: lista na telefonie (`krzk3:own`, do 300), dodawana w lobby albo w menu ⋯. Trafiają na nowe plansze z kategorii Ogólna, na złote pola, zwykle 1–4 na planszę. Nie są w banku: jadą w kodzie gry (format 17), więc druga osoba nie musi ich mieć.
- **Celebracja**: uzupełnione hasło (litery podskakują, punkty, konfetti, dźwięk) i odgadnięte motto (baner), na obu telefonach. Wyłączenie animacji w systemie zostawia samo podświetlenie i punkty.
- `node tools/meta.js` sprawdza oba pliki (każda para musi być w banku), `build.py` wkłada je do strony w skróconej postaci.
- **Czas** w grze na żywo: zegar szachowy, 29 / 13 / 7 / 5 minut na gracza. Gra na czas ma kod w formacie 4 (czas na gracza, chwila utworzenia, przy każdym ruchu sekundy od poprzedniego); ruch typu 3 oznacza koniec czasu i przegraną gracza, który był na ruchu. Pierwszy ruch każdego gracza nie zabiera czasu. Gry bez czasu mają dalej format 3.

## Hasła się nie powtarzają

Telefon zapamiętuje każde hasło, które pokazał (`localStorage`, klucz `krzk3:hist`: numer gry, w której hasło było ostatnio). W pokoju telefony wymieniają się tą pamięcią w wiadomości powitalnej (mapa bitów indeksów banku, ok. 2 KB), więc nowa plansza omija też to, co druga osoba widziała w treningu.

Generator (`generate(bank, size, seed, seen)` w `src/core.js`) próbuje po kolei: same nowe słowa od 3 liter; nowe słowa od 4 liter i trzyliterowe tylko z niewidzianą podpowiedzią; żadnej widzianej pary słowo + podpowiedź; pary niewidziane od 30 gier; od 10 gier; cokolwiek. Słowa 1–2-literowe (I, NA, AR…) to łączniki, których nie da się nie powtarzać: dla nich wybierana jest najdawniej widziana podpowiedź. Symulacja średniej planszy (`test/engine_test.js` sprawdza 30 gier): pierwsze powtórzone słowo od 3 liter około 60.–75. gry, od 4 liter około 110. gry, ta sama podpowiedź do słowa od 3 liter nie wraca przez co najmniej 150 gier.

## Budowanie

Gra to jeden plik `index.html`, sklejany z `src/`:

```
python3 build.py              # src/index.src.html + src/core.js + src/bank/*.txt -> index.html
node test/engine_test.js      # generator, zasady, kody gry
python3 tools/check_bank.py   # kontrola bazy haseł
```

Testy na żywo (`test/live_test.py`, `test/restart_test.py`, `test/hist_test.py`, `test/clock_test.py`, `test/coop_test.py`, `test/ladder_test.py`, `test/decoy_test.py`) używają Playwright i lokalnej atrapy ntfy (`test/mock_ntfy.py`).

**Baza haseł** (`src/bank/*.txt`, format `ODPOWIEDŹ|hasło`): nowe hasła dopisuj tylko na końcu ostatniego pliku albo w nowym pliku o dalszym numerze. Kolejność wpisów jest częścią kodu gry, więc zmiana lub usunięcie istniejącej linii psuje trwające gry (gra pokaże wtedy prośbę o odświeżenie strony).

**Poprawianie hasła**: nie zmieniaj starej linii. Przepisz ją bez zmian do `src/retired.txt` (generator przestanie jej używać, a stare gry dalej się otworzą) i dopisz poprawioną wersję na końcu banku (np. `src/bank/22_poprawki.txt`).
