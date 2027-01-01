# Krzyżak: instrukcje dla Claude Code

Krzyżak to polska skandynawka na kafelkach dla dwojga (gra na żywo w przeglądarce telefonu), którą Filip gra ze znajomymi.
Strona: https://walczaq.github.io/Krzyzak/ (GitHub Pages z gałęzi `main`, plik `index.html`). Opis gry: `README.md`.
Plan pracy w segmentach: `docs/ROADMAP.md`. Przed pracą przeczytaj swój segment i odhacz go po skończeniu.

## Zasady współpracy z Filipem

- Odpowiadaj po polsku, krótko (czyta na telefonie), najpierw wynik, potem szczegóły.
- Przy twierdzeniach dodawaj pewność: [Certain] / [Likely] / [Guessing]. Skróty rozwijaj przy pierwszym użyciu.
- Fakty (sport, nauka, historia) sprawdzaj w źródłach, gdy nie masz pewności. Lepiej pominąć hasło niż wpisać błędne.
- Commity po polsku; na końcu wiadomości commita dwie linie atrybucji, jakie podaje sesja (Co-Authored-By i Claude-Session).
- Wypychaj na `main` (strona aktualizuje się sama po ok. minucie). Nigdy nie wypychaj do `walczaq/guideapp`.

## Budowanie i testy

```
python3 build.py                     # src/ -> index.html (cała gra w jednym pliku; obok sw.js do powiadomień) i krzyzak-offline.html
node tools/make_pack.js              # zeszyt offline: 50 krzyżówek bez powtórzeń -> src/zeszyt.json (potem build.py)
node tools/meta.js                   # poziomy i kategorie: liczności, ostrzeżenia (musi być bez UWAGA)
python3 tools/check_bank.py          # kontrola całego banku
python3 -I tools/new_pairs_check.py KATALOG   # nowe pary przed dopisaniem do banku
python3 -I tools/import_pairs.py LISTY       # zwarte listy (`3KOT|hasło;hasło`): kontrola; `--write NN_nazwa "Nagłówek"` zapisuje plik banku i poziomy
node test/engine_test.js             # generator, zasady, kody gier (rtFail: 0, fails: 0)
# testy w przeglądarce: najpierw serwery
python3 -m http.server 8765 --bind 127.0.0.1 &  python3 test/mock_ntfy.py &
python3 test/live_test.py; python3 test/clock_test.py; python3 test/coop_test.py; python3 test/ladder_test.py
python3 test/decoy_test.py; python3 test/hist_test.py; python3 test/restart_test.py; python3 test/motto_test.py; python3 test/update_test.py; python3 test/sync_test.py; python3 test/race_test.py; python3 test/rtc_test.py; python3 test/pack_test.py; python3 test/adult_test.py; python3 test/own_test.py; python3 test/group_test.py
node test/many_engine_test.js        # gry 3–6 osób: całe partie we wszystkich trybach, kafelki, wychodzenie, kod gry
node test/own_engine_test.js [S,M,L]  # własne hasła: ile wchodzi na planszę, czas układania, kod gry
```

Testy w przeglądarce używają Playwright z `/usr/bin/google-chrome` (`rtc_test.py` z flagą `--disable-features=WebRtcHideLocalIpsWithMdns`, żeby dwa konteksty połączyły się bezpośrednio). Błędy ładowania fontów Google (ERR_TUNNEL) są normalne w piaskownicy.

## Bank haseł: zasady, które chronią trwające gry

- `src/bank/NN_nazwa.txt`, linie `ODPOWIEDŹ|hasło`. Linia `# Nagłówek` zaczyna sekcję (nagłówek = nazwa sekcji używana przez kategorie). Każdy `#` zaczyna nową sekcję, więc w środku pliku nie pisz innych komentarzy.
- Kolejność wszystkich linii jest częścią kodu gry. **Dopisuj tylko na końcu ostatniego pliku albo w nowym pliku o wyższym numerze.** Nie zmieniaj i nie usuwaj istniejących linii.
- Złe hasło wycofujesz: przepisz linię bez zmian do `src/retired.txt` (generator przestaje jej używać), a poprawioną wersję dopisz na końcu banku. Strona dostaje wycofane hasła jako poziom 0 w `META.lv`, bez osobnej listy.
- Odpowiedź: tylko wielkie litery polskiego alfabetu (A–Z i ĄĆĘŁŃÓŚŹŻ), bez cyfr, spacji i myślników. Odpowiedzi do 9 liter pasują na każdą planszę, 10–12 liter tylko na olbrzymie (13 × 14 i 13 × 28). Dłuższych niż 12 parser nie czyta (nie dopisuj ich: zmieniłoby to numerację starych linii).
- Hasło: do 24 znaków (wyjątek: hasło zaczynające się od `_`). `_` w środku hasła oznacza brakujący fragment (uzupełnianka).

## Jakość haseł (stare błędy, których nie powtarzamy)

- Żadnych nazw liter i ich zapisów fonetycznych jako odpowiedzi (EM, EL, KA, IKS, ES...) ani odwrotnie.
- Żadnych fragmentów słów bez kontekstu i haseł bez sensu ("? Nie", luźne końcówki). Jeśli hasło jest uzupełnianką, musi mieć `_` i jednoznaczny kontekst.
- Odpowiedź (ani jej rdzeń) nie może występować w haśle (`new_pairs_check.py` zgłasza LEAK).
- Fakty muszą się zgadzać i być aktualne na dziś; daty i liczby tylko te pewne. Nic, co się szybko zmienia (np. "aktualny mistrz"), bez roku.
- Hasło ma pasować do odpowiedzi w mianowniku liczby pojedynczej, chyba że wyraźnie wskazuje inaczej ("(pot.)", "_", liczba mnoga).
- Nie powtarzaj par z banku ani z `retired.txt`. Ta sama odpowiedź może mieć wiele różnych haseł, to dobrze.

## Motta

- `src/motta.txt`: linie `tekst|źródło`. Numer motta w kodzie gry to kolejność linii bez `#`, więc **dopisuj tylko na końcu**, nie zmieniaj i nie usuwaj.
- Motto losuje się na Dużej i Olbrzymiej planszy (w Razem także na 2×–4× Duża), gdy każda jego litera ma osobne pole na planszy. Krótkie motta z częstymi literami pasują najczęściej.
- Słabe motto wycofujesz linią `#- tekst` (dokładnie jak w liście) na końcu pliku: nowe gry go nie losują, stare grają dalej.
- Tylko prawdziwe, utarte przysłowia, frazeologizmy i stare sentencje (nie luźne porównania ani wymyślone warianty) (bez współczesnych cytatów chronionych prawem autorskim); źródło tylko pewne.

## Kategorie

- Pliki `src/tematy/NN_id.txt`: `@ Nazwa`, potem `ODPOWIEDŹ|hasło` (para z banku), `= Nagłówek` (cała sekcja banku) albo `=! Nagłówek` (sekcja tylko dla tej kategorii: jej hasła nie trafiają do gry ogólnej, poziom 5).
- W grze z kategorią **cała plansza składa się wyłącznie z haseł tej kategorii** (`generate` w `src/core.js`). Hasło w kategorii musi dotyczyć tematu, ogólne łączniki się nie liczą.
- Kategoria pojawia się w lobby dopiero, gdy ma co najmniej 3000 par (`THEME_MIN` w `src/index.src.html`); niepełnej nie widać wcale.
- **Kategoria mieszana** (linia `~` w pliku kategorii, na razie tylko `15_mlodziez.txt`): bez progu 3000 par. Jej hasła wchodzą pierwsze (`opts.lead` w `generate`), resztę planszy wypełniają zwykłe hasła do poziomu 2. To wyjątek od reguły „cała plansza z kategorii”: tylu prawdziwych słów ze slangu nie ma. Udział tematu: ok. 1/3 słów od 3 liter; rośnie z liczbą haseł. Kontrola: `node test/mix_engine_test.js`, `python3 test/mix_test.py`.
- Do zapełnienia plansz kategoria potrzebuje dużo krótkich odpowiedzi (1–4 litery) z hasłami z tematu: skróty, symbole, uzupełnianki, kody.
- Nowe hasła kategorii dopisuj w nowym pliku banku (np. `src/bank/27_kuchnia.txt` z nagłówkiem `# Kuchnia`) i dodaj `=! Kuchnia` do pliku kategorii.
- Sprawdzenie zapełniania: `node tools/theme_fill.js ID` (ile plansz S/M/L i drabinki da się ułożyć z samej kategorii).
- Po dopisaniu haseł do kategorii (od 3000 par): `node tools/theme_caps.js --write` zapisuje `src/rozmiary_kategorii.txt`, czyli największy poziom Razem, jaki kategoria układa sama. Wyższe poziomy są w lobby wyłączone z opisem. Potem `python3 build.py`.

## Hasła dla dorosłych

- `src/dorosli.txt`: `= Nagłówek` (cała sekcja banku), `ODPOWIEDŹ|hasło` (jedna para z innej sekcji), `- ODPOWIEDŹ|hasło` (wyjmuje parę z listy, zostaje w zwykłej grze). `tools/meta.js` składa z tego listę `ad`.
- Bez przełącznika „Hasła dla dorosłych” w lobby żadne z nich nie wchodzi na planszę ani do zeszytu offline. Z przełącznikiem mają pierwszeństwo.
- Nowe hasła z podtekstem dopisuj w nowym pliku banku i dodaj jego nagłówek do `src/dorosli.txt`. Do zwykłej gry takich haseł nie dopisuj.
- Jakość (Filip, 2026-12-27, o pierwszej wersji: „bardzo dziwne”). Dobre hasło to jedno z trzech: odpowiedź sama jest z tematu i ma zwykłą definicję (SPERMA|męskie nasienie), coś, co ludzie naprawdę mówią (zalany w _, skok w _), albo żart zrozumiały od razu (ALIBI|„byłem u kolegi”).
  Nie dopisuj: pociętych słów („ko_a pozycja”), pytań o litery, zwykłych słów z doczepionym „goły” albo „w łóżku” (KRAB, OSET, YETI), żartów do tłumaczenia. Krótka odpowiedź bez naturalnego hasła dla dorosłych zostaje ze zwykłym hasłem.
- Słowa, które nie mają zwykłego hasła (`adultWords` w `src/core.js`), generator wybiera chętniej niż zwykłe słowa z hasłem dla dorosłych.
- Bez wyjątków: żadnych osób niepełnoletnich, przemocy, braku zgody, prawdziwych osób w kontekście seksualnym. Bez opisów dosłownych i najmocniejszych wulgaryzmów.

## Kod gry (skrót)

`src/core.js`: bank, generator, zasady, kody gier (formaty 3–11, opis przy `encodeGame`). Formaty: 3/4 zwykła/z zegarem (stare), 5/6 Razem na zmianę (stare), 7/8 Razem jednocześnie, 11 z bajtem flag (zegar, nowa wymiana, zmyłki, motto, 16: odgadnięte motto wykłada litery), 12/13 = 7/8 z mottem, 14/15 = 12/13 z wykładaniem liter, 16 = na żywo przeciwko sobie (wyścig, własne stojaki; bajt flag), flaga 32 w 11 = turowe razem, 17 = gra z własnymi hasłami gracza (najpierw te hasła, potem zwykły kod z własnym bajtem formatu; w układzie mają numery od `OWN` i siedzą w `lay.cw`), 18 = gra dla 3–6 osób (`encodeMany`, wszystkie tryby w jednym bajcie flag; ruch 5 = ktoś wychodzi z gry). Zmiany zasad wprowadzaj tak, by stare kody grały po staremu (flaga albo nowy format).

## Serwer przekaźnika

- Gra na żywo idzie przez serwer z protokołem ntfy (`SRV` w `src/index.src.html`): strumień WebSocket (`/ws`), a gdy serwer go nie ma, SSE; do tego bezpośrednie połączenie telefonów (WebRTC).
- `relay/`: własny serwer (Cloudflare Workers + Durable Objects, darmowy plan), opis w `relay/README.md`. 2026-12-25 ntfy.sh zaczął odrzucać wiadomości ze stron (403), stąd własny serwer.
- `test/mock_ntfy.py` ma WebSocket; `--no-ws` udaje serwer tylko z SSE. Nowy test: `python3 test/empty_room_test.py`.

## Grupy (3–6 osób)

- Pokój z `r.gr`: `r.mem` = ludzie `[[id, imię], …]` (założyciel pierwszy), `r.pid` = id tego telefonu, `r.pl` = id według miejsc w trwającej grze. Wiadomości: `hi` (dołącza), `by` (wychodzi albo usunięty), `st` z `pl` i `mem`. Miejsca przydziela ten, kto zaczyna grę, więc nikt się o nie nie ściga.
- Bez WebRTC: wszystko przez przekaźnik, ruchy na żywo paczkami co 0,7 s, cała gra co najwyżej raz na minutę. Dwa ruchy o tym samym numerze rozstrzyga `grpFirst` (ruch przed pominięciem), na każdym telefonie tak samo.
- Grupa gra tylko na żywo (decyzja Filipa, 2027-01-01). Silnik dalej zna gry turowe dla 3–6 osób, żeby zaczęte wcześniej dały się dokończyć.
- Gdy w grupie są tylko dwie osoby, gra używa zwykłych formatów dla dwojga.

## Zeszyt offline

- `krzyzak-offline.html` = ta sama gra z `src/zeszyt.json` w środku: 50 gotowych krzyżówek (10 Małych, 10 Średnich, 15 Dużych z mottem, 15 Olbrzymich z mottem). Działa bez internetu, postęp każdej krzyżówki w `localStorage` (`krzk3:pk:N`).
- Bez powtórzeń w całym zeszycie: odpowiedzi od 4 liter i hasła odpowiedzi od 3 liter występują raz; 3-literowe odpowiedzi mogą wrócić z innym hasłem, 1–2-literowe biorą najrzadziej użyte hasło; każde motto raz.
- Zeszyt zapisuje numery linii banku, więc bank dalej tylko dopisujemy. Nowy zeszyt: `node tools/make_pack.js` (zmienia krzyżówki u osób, które mają stary plik, ale nie psuje ich postępu w innych plikach).
