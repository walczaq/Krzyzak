# Krzyżak

Skandynawka na kafelkach dla dwojga, na żywo w przeglądarce telefonu. Bez kont i instalacji.

**Zagraj:** https://walczaq.github.io/Krzyzak/

## Jak grać

- Hasła stoją w niebieskich polach, strzałka pokazuje, gdzie wpisać odpowiedź. Hasła są krótkie: synonimy, skróty, symbole, uzupełnianki (`_` to brakujący kawałek, np. `_ALOG` → DI), frazeologizmy i obrazki.
- Każdy ma 5 kafelków z brakującymi literami. Przeciągasz je na pola (albo dotykasz pola, a potem kafelka) i zatwierdzasz.
- +1 za dobry kafelek, −1 za zły, premia za uzupełnione hasło (tyle punktów, ile liter), +10 za komplet: wszystkie 5 kafelków dobrze w jednym ruchu.
- Wymiana kafelków, podpowiedź za 2 punkty, pas. Koniec, gdy plansza jest pełna albo przez 6 tur nikt nie położy kafelka.

## Gra na żywo

1. Wpisz imię i wybierz **Zagraj z kimś na żywo**.
2. Wyślij link do pokoju (raz, np. na Instagramie). Druga osoba otwiera go w przeglądarce i dołącza.
3. Ruchy pojawiają się u drugiej osoby od razu. W jednym pokoju można grać dowolnie wiele gier.

Ruchy przesyła darmowy, publiczny serwer [ntfy.sh](https://ntfy.sh): każdy pokój to losowy temat `krzyzak-…`. Kto zna link, widzi grę. ntfy.sh trzyma wiadomości około 12 godzin, a darmowy limit to około 250 wiadomości dziennie na adres IP (jeden ruch to jedna wiadomość). Telefony pamiętają stan gry, więc po dłuższej przerwie wystarczy otworzyć grę: telefon wyśle stan ponownie.

Inny serwer ntfy można podać w adresie: `?serwer=https://moj-ntfy.example`.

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

Testy na żywo (`test/live_test.py`, `test/restart_test.py`, `test/hist_test.py`) używają Playwright i lokalnej atrapy ntfy (`test/mock_ntfy.py`).

**Baza haseł** (`src/bank/*.txt`, format `ODPOWIEDŹ|hasło`): nowe hasła dopisuj tylko na końcu ostatniego pliku albo w nowym pliku o dalszym numerze. Kolejność wpisów jest częścią kodu gry, więc zmiana lub usunięcie istniejącej linii psuje trwające gry (gra pokaże wtedy prośbę o odświeżenie strony).

**Poprawianie hasła**: nie zmieniaj starej linii. Przepisz ją bez zmian do `src/retired.txt` (generator przestanie jej używać, a stare gry dalej się otworzą) i dopisz poprawioną wersję na końcu banku (np. `src/bank/22_poprawki.txt`).
