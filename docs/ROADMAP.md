# Plan pracy w segmentach

Każdy segment da się zrobić w osobnej sesji Claude Code. Zasady banku, jakości i budowania: `CLAUDE.md`.
Po skończeniu segmentu: testy, commit, push na `main`, odhacz segment tutaj (z datą i liczbami).

Stan na 2026-12-04. Liczby par w kategoriach: `node tools/meta.js` (linie `theme`).

## A. Kategorie do 3000 par (każda osobno)

Cel każdego segmentu: kategoria ma co najmniej 3000 par z hasłami o temacie, a `node tools/theme_fill.js ID 6`
układa wszystkie plansze S, M i L (6/6) i większość drabinki Razem. Najpierw krótkie odpowiedzi (1–4 litery:
skróty, kody, symbole, uzupełnianki z `_`), bo bez nich plansza z samej kategorii się nie ułoży.

Przy okazji: przejrzyj obecną listę par w pliku kategorii i usuń te, które nie dotyczą tematu (stary
automatyczny przydział wrzucał np. krokusy do motoryzacji). Para w kategorii musi mieć hasło o temacie.

| Segment | Kategoria (plik) | Teraz | Uwagi |
|---|---|---|---|
| A1 ✓ | Motorsport (`03_motorsport.txt`) | 3006 | zrobione 2026-12-04: S, M, L 4/4; 2× Duża i większe jeszcze nie (za mało 1–2-literowych), poziomy 8–10 Razem wyłączone |
| A2 ✓ | Motoryzacja (`13_motoryzacja.txt`) | 3282 | zrobione 2026-12-04: S, M, L 4/4; X2–X4 2–3/4 (7–11 s na planszę, patrz D2) |
| A3 ✓ | Informatyka i AI (`14_ai.txt`) | 3110 | zrobione 2026-12-04: S, M, L tak; 2× Duża i większe jeszcze nie (za mało 2–3-literowych), poziomy 8–10 Razem wyłączone |
| A4 ✓ | Kino i seriale (`01_kino.txt`) | 3079 | zrobione 2026-12-04: S, M, L 6/6; 2× Duża i większe jeszcze nie, poziomy 8–10 Razem wyłączone |
| A5 | Gry i internet (`02_gry.txt`) | 247 | |
| A6 ✓ | Psychologia i filozofia (`04_psyche.txt`) | 3304 | zrobione 2026-12-04: S 6/6, M 5/6, L 3/6; 2× Duża i większe jeszcze nie, poziomy 8–10 Razem wyłączone |
| A7 | Nauka i kosmos (`05_nauka.txt`) | 388 | symbole pierwiastków i jednostek to dobre krótkie odpowiedzi |
| A8 | Historia i mity (`06_historia.txt`) | 344 | |
| A9 | Książki, sztuka, muzyka (`07_kultura.txt`) | 529 | |
| A10 | Sport (`08_sport.txt`) | 198 | kody krajów i klubów, skróty federacji |
| A11 | Kuchnia (`09_kuchnia.txt`) | 394 | |
| A12 | Przyroda (`10_przyroda.txt`) | 586 | |
| A13 | Świat i podróże (`11_swiat.txt`) | 598 | kody lotnisk, walut, krajów |

Duża kategoria to kilka sesji: dopisuj partiami po 300–500 par (nowy plik banku albo koniec ostatniego),
każdą partię sprawdź `new_pairs_check.py` i ręcznie (fakty!), potem `meta.js`, build, testy, commit.

## B. Przegląd wszystkich par

Cel: w grze nie ma złych par. Każdy segment to część banku; złe pary idą do `src/retired.txt`, poprawki na koniec banku.
Sprawdzaj: nazwy liter i zapisy fonetyczne, fragmenty bez kontekstu, hasła bez sensu, błędy faktów i dat,
nieaktualne fakty ("obecny...", "najnowszy..."), hasło niepasujące do formy odpowiedzi, przecieki odpowiedzi, literówki,
powtórzone pary, obraźliwe treści.

| Segment | Pliki |
|---|---|
| B1 ✓ | `01_krotkie` – `05_szesc` (zrobione 2026-12-26) |
| B2 ✓ | `06_siedem` – `10_smieszne` (zrobione 2026-12-26) |
| B3 ✓ | `11_podtekst` – `16_swiat` (zrobione 2026-12-26) |
| B4 ✓ | `17_sport_szkola` – `21_podtekst2` (zrobione 2026-12-26) |
| B5 ✓ | `22_poprawki` – `25_wiecej` (zrobione 2026-12-27) |
| B6 | `26_moto` i nowsze (nowe kategorie) |

## C. Wersja angielska (pełne angielskie krzyżówki)

| Segment | Zakres |
|---|---|
| C1 | Infrastruktura: przełącznik języka PL/EN w lobby, teksty interfejsu w słowniku, osobny bank `src/bank_en/`, osobne poziomy i kategorie, kod gry z oznaczeniem języka (podpis banku i tak się różni), pamięć haseł osobno dla języka |
| C2 | Bank EN: krótkie słowa 1–3 litery z hasłami (ok. 1500 par) |
| C3 | Bank EN: słowa 4–6 liter (ok. 4000 par) |
| C4 | Bank EN: słowa 7–9 liter (ok. 3000 par) |
| C5 | Poziomy trudności EN (łatwy...ultra) i testy generatora na samym banku EN |
| C6 | Kategorie EN (najpierw kilka, każda do 3000 par) |

Odpowiedzi EN: litery A–Z, do 9 liter na planszę. Hasła krótkie (do 24 znaków), w stylu skandynawki.

## D. Inne

| Segment | Zakres |
|---|---|
| D1 ✓ | (zrobione 2026-12-26: `manifest.webmanifest`, ikony `icons/`, `tools/make_icons.py`) iPhone: manifest strony, żeby po dodaniu do ekranu początkowego działały powiadomienia (iOS 16.4+) |
| D2 | Duże plansze Razem: generator w Web Workerze (telefon nie przycina się przy 4× Dużej) |
| D3 | Pomysł A z końcówki gry przeciwko sobie: premia za hasło dzielona według liter (czeka na decyzję Filipa) |
| D4 | Motorsport, AI, Psychologia i Kino do 2× Duża i wyżej: więcej 1–3-literowych odpowiedzi z tematu (AI ma 105 różnych 2-literowych, Motoryzacja 218), potem `node tools/theme_caps.js --write` |

## Zrobione

- 2026-12-03: kategorie tylko z hasłami tematu (próg 3000), Motorsport + Motoryzacja + AI jako osobne kategorie,
  1504 pary wyścigów i motoryzacji, Razem jednocześnie z drabinką 3×3 → 4× Duża, zmyłki, powiadomienia o ruchu,
  „Rozwiązywanie solo”, działa na starszych iPhone'ach.
- 2026-12-04: A2 Motoryzacja 3282 pary (tablice rejestracyjne powiatów i państw, indeksy opon, skróty systemów,
  modele i marki), kategoria do wyboru; test zmyłek odporny na planszę skończoną przed zmyłkami.
- 2026-12-04: A1 Motorsport 3006 par (kierowcy F1, MotoGP, WSBK, żużel, rajdy, Dakar, Le Mans, IndyCar, NASCAR,
  tory i zakręty, skróty, zespoły, sponsorzy), kategoria do wyboru. Kategorie mają limit poziomu Razem
  (`src/rozmiary_kategorii.txt`, `tools/theme_caps.js`); zbyt duże plansze są w lobby wyłączone z opisem.
- 2026-12-04: A3 AI 3110 par (uczenie maszynowe i statystyka, programowanie i Unix, historia komputerów,
  polskie superkomputery, ludzie SI, firmy i modele, roboty, SF: książki, filmy, aktorzy, gry). Niepełne kategorie
  (poniżej 3000 par) są w lobby ukryte. Pamięć haseł przesyłana drugiemu graczowi jako krótka lista (pole `hs`),
  bo bitmapa przestała się mieścić w wiadomości przekaźnika przy banku powyżej ok. 19 200 haseł.
- 2026-12-04: A6 Psychologia i filozofia 3304 pary (emocje, mechanizmy obronne, błędy poznawcze i efekty, terapie,
  testy i skróty, psycholodzy i filozofowie, dzieła i cytaty, łacina i greka, filozofia Wschodu, logika, statystyka);
  z kategorii usunięte hasła spoza tematu (np. Tesla, Hawking, Harry Potter).
- 2026-12-04: A4 Kino i seriale 3079 par (Gwiezdne wojny, Władca, Potter, Marvel i DC, Disney, Pixar, DreamWorks,
  bajki i anime, kino polskie i seriale TVP/TVN/Polsat, seriale HBO i Netflix, klasyka Hollywood i Europy, Bond,
  horrory, gatunki, żargon planu, festiwale i studia); z kategorii usunięte hasła spoza tematu (np. Japonia, telewizory).
- 2026-12-04: kategoria AI przemianowana na „Informatyka i AI” (ma też hasła o programowaniu, sprzęcie i sieci, np. e-mail, HTML); identyfikator `ai` bez zmian, więc stare gry i pokoje działają.
- 2026-12-05: kategorie oznaczone jako poziom ultra (lobby, podpis gry, Zasady); pasek z pełnym hasłem nad planszą po dotknięciu
  hasła, ciaśniejsze dopasowanie tekstu w polach z dwoma hasłami (na Dużej obcinało ok. 6% haseł kategorii, teraz prawie nic).
- 2026-12-06: powtórki w kategoriach: generator miał za mało prób i od 2. gry brał hasła bez patrzenia na historię; nowe stopnie
  (krótkie odpowiedzi wolne, dłuższe tylko nowe / nie z 5 ostatnich gier) i wybór planszy z najmniejszą liczbą powtórek.
  Długie odpowiedzi prawie się nie powtarzają; krótkie (1–2 litery) wciąż tak, bo kategoria ma ich mało: do zrobienia
  więcej haseł do krótkich odpowiedzi w kategoriach. Wycofane AMUR|bożek miłości z łukiem (po polsku Amor).
- 2026-12-06: prawie bez haseł jednoliterowych: jednoliterowe hasło znika, gdy jego kratkę przecina dłuższe słowo,
  a pole na hasło zostaje puste (szare). Było ok. 3–4,5 na planszę, teraz ok. 0–0,3.
- 2026-12-07: środek między skrajnościami: ok. 1 hasło jednoliterowe i ok. 2 puste pola na planszę (zostaje do R·C/28 jednoliterowych);
  puste pola w kolorze pól z hasłami, zakreskowane, zamiast szarych. Ten sam tekst hasła nie trafia dwa razy na jedną planszę
  (było „żeby” dwa razy). W polu z dwoma hasłami dłuższe dostaje więcej miejsca; długie słowa łamią się z dywizem (KLASYFIKA-CJA),
  a gdy dalej się nie mieszczą, skracają się (skrót → skr., krótkotrwała → krótko.).
- 2026-12-07 (2): Filip woli hasła jednoliterowe niż puste pola: z powrotem bez pustych pól (jednoliterowe znika tylko,
  gdy jego pole ma drugie hasło). Silniej wybierana plansza z mniejszą liczbą jednoliterowych (kara 8 zamiast 2):
  Ogólna ok. 1 / 2,5 / 3,3 na S/M/L (było 2 / 2,9 / 3,5). Kategorie bez zmian (ok. 2,5 / 4 / 4,5): mają za mało krótkich
  odpowiedzi, sztywny limit psuje układanie (psychologia M/L 0 z 8). Do zrobienia: więcej haseł 2–3-literowych w kategoriach.
  Sprawdzone i odrzucone: zakaz pól z hasłami w 2. kolumnie/wierszu (Ogólna 1 na planszę, ale kategorie się nie układają),
  pomijanie haseł do jednej litery w trakcie układania (więcej jednoliterowych).
- 2026-12-08: Psychologia: +138 par (`32_psyche2.txt`, sekcja „Psychologia i filozofia 2”) i 31 odwołań do par z banku,
  w tym 39 odpowiedzi 2–3-literowych (DE, WU, MO, ES, DA, TE, SUI, HOC, MAS, JEŻ, EST, GEN, VIA, SUB...). Jednoliterowych
  na planszę prawie bez zmian (S 2,3, M 4,1, L 5,0): potrzeba kilkuset krótkich par, nie kilkudziesięciu.
  Wycofane: KLAMKA|wywieszka na _ (do „na _” pasuje klamce/klamkę).
- 2026-12-09: żadne hasło nie powtarza się na jednej planszy, także na wysokich (X3/X4 składanych z pasów: wcześniej
  pasy wykluczały tylko odpowiedzi od 3 liter, więc hasła do 1–2 liter powtarzały się, 7–15 na planszę X4) i przy
  podmianie na krótsze hasło w polu z dwoma hasłami (stąd np. dwa razy „Agent _ (MIB)”). Filip wybrał drogę 1:
  dalej dopisujemy krótkie hasła do kategorii.
- 2026-12-09: Olbrzymia plansza 13 × 14 (rozmiar G, otwarta jak X2, z przybliżaniem dwoma palcami i przyciskiem ⊕),
  na start jedna albo dwie długie odpowiedzi (10–12 liter) wpisane z ramki, reszta układa się wokół; tylko Ogólna
  (kategorie nie zapełniają jej: 0 z 3). +101 długich par (`33_dlugie.txt`, z poziomami). Motto z cyferek na Dużej
  i Olbrzymiej (`src/motta.txt`, 140 mott): litery w polach z cyferką ×2, zgadywanie całego motta +2 za brakującą
  literę / −2. Duża ma pasujące motto w ok. 2/3 plansz, więc gra próbuje do 4 plansz. Do zrobienia: więcej krótkich
  mott z częstymi literami, więcej długich odpowiedzi, motto w Razem (osobne kodowanie ruchów).
- 2026-12-10: Olbrzymia także w Razem: poziom 11 drabinki (po 4× Duża; kto doszedł do 4× Duża, ma go od razu).
  Kategorie mają ją wyłączoną (za mało haseł). Motto w Razem dalej do zrobienia.
- 2026-12-10 (2): motto w Razem (Duża, 2×–4× Duża, Olbrzymia): format 12/13 = 7/8 z numerem motta, ruch zgadywania
  (bit 3 w bajcie ruchu), zgadywać można w każdej chwili, drugi telefon widzi odgadnięte motto. Test: `test/motto_test.py`.
- 2026-12-10 (3): 2× Olbrzymia (G2, 13 × 28 z dwóch pasów olbrzymiej), w zwykłej grze i w Razem (poziom 12). Olbrzymie
  układają się ok. 5× szybciej (krótszy limit kroków na jedno wypełnienie, jedna długa odpowiedź na start zamiast dwóch:
  G ok. 0,1–1,2 s, G2 ok. 0,3–0,7 s w node). +90 par (`33_dlugie.txt`), +116 mott (razem 256).
- 2026-12-10 (4): wycofywanie mott liniami `#- tekst` w `src/motta.txt`; wycofane: Ziarnko piasku na pustyni, Darmo nic nie ma, Nie ma rady na brak rady, Ranne wstawanie to zdrowie, Prawda zawsze wypłynie.
- 2026-12-10 (5): nad mottem jedno słowo podpowiedzi (przysłowie, frazeologizm, sentencja, filozofia, literatura, Biblia, hymn, dewiza), wyliczane ze źródła w `motta.txt`.
- 2026-12-10 (6): odgadnięte motto od razu wykłada brakujące litery na planszę (jako odsłonięte), a z gry znika po jednym kafelku tej litery (najpierw z worka, potem ze stojaka). Nowe gry: flaga 16 (format 11), formaty 14/15 (Razem); starsze gry z mottem grają po staremu.
- 2026-12-10 (7): rozjazd w grze na żywo, gdy jeden telefon miał otwartą starą wersję (nie czytał nowych kodów i po cichu je odrzucał). Teraz strona ma id wersji (`krz-build`), sprawdza co 5 min, po powrocie do karty i przy każdym nieczytelnym ruchu drugiej osoby, czy na serwerze jest nowsza, i pokazuje pasek „Odśwież”. Test: `test/update_test.py`.
- 2026-12-10 (8): ręczna synchronizacja: menu ⋯ → „Wyślij stan gry linkiem” (link #pokoj-ID~AT~KOD), drugi telefon łączy ruchy jak z serwera. Rozjazd Filip/Angie w Razem na 2× Olbrzymiej (pokój 58bjc2hemq, 486 vs 416 pkt) bez ustalonej przyczyny: serwer ma wszystkie ruchy obu stron (ok. 150 pakietów cm).
- 2026-12-10 (9): przyczyna rozjazdu Filip/Angie: od 22:40 serwer ntfy.sh nie przyjmował już ruchów (darmowy limit ok. 250 wiadomości dziennie z jednego adresu IP, wspólny dla telefonów w tym samym Wi-Fi). Na serwerze są ruchy tylko do 22:40, a telefon Filipa pokazywał „ruch czeka na wysłanie”. Teraz: komunikat przy błędzie 429 (przełącz telefon na dane komórkowe) i status w nagłówku; paczki ruchów Razem co 4 s zamiast 1,5 s (mniej wiadomości). Do rozważenia: drugi serwer albo połączenie bezpośrednie telefon–telefon.
- NA JUTRO (Filip, 2026-12-10): lepszy serwer do gry na żywo. Opcje: (a) własny serwer na darmowym Cloudflare Workers
  z Durable Objects (ok. 100 tys. zapytań dziennie, wymaga konta Cloudflare Filipa), (b) połączenie bezpośrednie
  telefon–telefon (WebRTC) z ntfy tylko do nawiązania połączenia, (c) zapasowe publiczne serwery ntfy. Zalecane (a),
  ewentualnie z (b) później.
- 2026-12-11: tryby rozdzielone na Tempo (Turowe / Na żywo) i Grę (Razem / Przeciwko sobie). Nowe: na żywo przeciwko sobie (wyścig, format 16) i turowe razem (format 11, flaga 32). Status połączenia w nagłówku: „Połączono” zamiast „Na żywo”. Test `test/race_test.py`.
- 2026-12-11 (2): połączenie bezpośrednie telefon–telefon (WebRTC) zamiast serwera dla ruchów: w teście 20–60 ms na ruch, po przeładowaniu łączy się ponownie w ok. 3 s. Serwer tylko przedstawia telefony i trzyma migawkę gry (co najwyżej raz na minutę i przy schowaniu strony). Brak serwera TURN: w części sieci komórkowych połączenie bezpośrednie się nie uda i gra wraca do serwera (paczki co 4 s). Test `test/rtc_test.py`.
- 2026-12-11 (3): zeszyt offline `krzyzak-offline.html` (link „Pobierz wersję offline” w lobby): 50 krzyżówek od Małej do Olbrzymiej, 2029 haseł, odpowiedzi od 4 liter i hasła od 3 liter bez powtórzeń, 23 odpowiedzi 3-literowe wracają z innym hasłem, 30 różnych mott. Generator `tools/make_pack.js`, test `test/pack_test.py`. Przy okazji: `exMin` w generate.
- 2026-12-26: przegląd banku B1–B4 (pliki 01–21, ok. 7500 par przeczytanych): 27 par wycofanych, 18 zamienników w `34_poprawki3.txt`.
  Wycofane m.in. błędy faktów (UFO|NLO, WIEPRZ|knur, KORD|szabla, NALEŚNIK|plinc, TRUFLA|droga bulwa, ALE|jasne piwo),
  nieścisłości (LICZBA|cyfra, OKRĄG|koło, SZYJA|kark, PLAC|skwer, ITP|itd.), sporne (IZRAEL|Jerozolima, RADOM|miasto na Mazowszu),
  uzupełnianki bez `_` (ŚMIAĆ|się, UCZYĆ|się, DIETA|cud) i przekręcone powiedzenie (KOŁEM|życie toczy się _).
  Zeszyt offline z 3 wycofanymi parami zastąpiony nowym 2026-12-27 (bez haseł dla dorosłych).
  Hasła z podtekstem (`11_podtekst`, `21_podtekst2`): decyzja Filipa z 2026-12-27, przełącznik „Hasła dla dorosłych” (niżej).
- 2026-12-26 (2): dużo nowych haseł do gry ogólnej: `35_wiecej2.txt`, 5358 par (z poziomami), czyli ok. +52% (było 10 281).
  Najwięcej do odpowiedzi 4–7-literowych, których gra ogólna nie miała wcale. Fakty z wiedzy ogólnej, przeczytane raz pod kątem
  błędów, bez sprawdzania w źródłach. Nowe narzędzie `tools/import_pairs.py`: zwarte listy haseł → plik banku i poziomy.
- 2026-12-26 (3): pomiar, czego brakuje najbardziej: na planszę wypada ok. 2,4 odpowiedzi 1-literowych, 6,7 dwuliterowych i 7,8 trzyliterowych,
  więc to krótkie odpowiedzi powtarzają się najszybciej (słowa 4+ starczają na setki gier). `37_krotkie3.txt`: 1478 haseł do odpowiedzi
  1–2-literowych (było ok. 1050), nowe odpowiedzi m.in. MŚ, PŚ, LM, TG, OR, IF, UP, AO, EO, OA. Uzupełnianki z kawałkiem słowa
  („_losze na deszcz”) tylko z jednoznacznym kontekstem: ok. 3,5 na planszę na średnim, 2 na trudnym.
  Wycofane przekręcone powiedzenia z części 2 (zgłoszone przez Filipa „tyk-tak” i 8 innych), poprawione w `36_wiecej3.txt`.
- 2026-12-26 (4): `38_trzy3.txt`: 1676 haseł trzyliterowych, w tym ok. 230 nowych odpowiedzi (REJ, KSW, VHS, TVN, RYB, KÓZ, MYJ, BTW...) i po kilka
  nowych haseł do odpowiedzi, które miały jedno albo dwa. Uzupełnianek z kawałkiem słowa jest teraz ok. 4,6 na planszę na średnim poziomie
  i 2 na trudnym; więcej ich na łatwych poziomach nie dodawać.
- 2026-12-26 (5): `39_cztery3.txt`: 1174 hasła do odpowiedzi czteroliterowych, które miały tylko jedno hasło.
  Pomiar (plansza Średnia, gra za grą z pamięcią telefonu): pierwsze powtórzone hasło (3+ litery) na poziomie średnim wracało
  w 81. grze, po częściach 2–4 dopiero w 182.; na trudnym w 119., teraz ani razu przez 200 gier.
- 2026-12-26 (6): `40_nowe4.txt`: 881 haseł, głównie nowe odpowiedzi 4–6-literowe (częste słowa: JEST, MNIE, GDZIE, ZROBIĆ…).
  Sprawdzanie słownikiem słów złożonych z hasła i odpowiedzi („dyskot_” + TEKA) znalazło 6 błędnych par (TEKA, PORT, MANIA, OSA, GŁÓG, BIES):
  wycofane i poprawione na końcu pliku 40. `tools/import_pairs.py` robi teraz to sprawdzenie przy każdej nowej liście.
  Po częściach 3–5 na łatwym poziomie co czwarte hasło było uzupełnianką z kawałkiem słowa (8 z 30, wcześniej 0). Teraz generator
  bierze ich najwyżej 3 na planszę Średnią (4 na łatwym poziomie, na innych planszach proporcjonalnie; kategorie bez limitu).
  Olbrzymia na łatwym poziomie nigdy się nie układała (za mało łatwych haseł na jedną całość): teraz powstaje z dwóch połówek.
- 2026-12-27: `41_nowe5.txt`: 2377 haseł do ok. 1750 nowych odpowiedzi 5–9-literowych (częste słowa, których gra nie miała wcale).
  Gra ogólna ma teraz 23 223 hasła i 13 237 odpowiedzi (przed 26 grudnia: 10 281 i 6651).
- 2026-12-27 (2): „Hasła dla dorosłych (18+)”: przełącznik w lobby i przy nowej grze w pokoju, domyślnie wyłączony, tylko kategoria Ogólna
  (`krzk3:ad`, pole `ad` w wyborze pokoju). `42_dorosli.txt`: 5201 nowych haseł, razem z dawnymi z podtekstem 5520 (`src/dorosli.txt`).
  Wyłączony: żadne z nich nie wchodzi na planszę. Włączony: 45–85% haseł na planszy (najwięcej na łatwym), 120 gier z rzędu bez spadku poniżej 45%.
  Gość widzi „18+” przed dołączeniem, a pod poziomami zamiast wieku stoi „18+”. Poza listą zostały: osoby niepełnoletnie, przemoc, brak zgody,
  prawdziwe osoby w kontekście seksualnym, najmocniejsze wulgaryzmy. Test `test/adult_test.py`, kontrola w `test/engine_test.js`.
  Przy okazji: Olbrzymia na średnim poziomie nie układała się w 3 z 4 prób (także w opublikowanej wersji); gdy całość się nie uda, powstaje z dwóch połówek.
  Drugie czytanie plików 35–40 (ok. 10 500 par): 19 par wycofanych i poprawionych na końcu pliku 40, m.in. błędne ÓW|s_ka mądra głowa,
  Ó|druga w słowie król (trzecia), IM|_ Memoriam (In memoriam), przekręcone cytaty (MIŚ, TRZA) i nieścisłości (TIR, WIJE, JURA, BRANDY, MARINE).
  Fakty nadal z wiedzy ogólnej, bez sprawdzania w źródłach po jednym.
- 2026-12-27 (3): hasła dla dorosłych od nowa po uwadze Filipa („bardzo dziwne”). Wycofane 2232: wszystkie pocięte słowa i pytania o litery (1646)
  oraz ok. 590 naciąganych żartów i zwykłych słów z doczepionym „goły” albo „w łóżku”. Zostało 3008 z pliku 42 i 282 z dawniejszych.
  Dopisane `43_dorosli2.txt`: 1125 haseł, głównie słowa, których gra nie miała wcale (SPERMA, BURDEL, DUPA, ONANIZM, SUTENER, ZALANY), i prawdziwe powiedzenia.
  Razem 4415. Udział na planszy spadł z 55–80% do 40–65% celowo: krótkie odpowiedzi bez naturalnego hasła mają zwykłe.
  Generator woli słowa, które same są z tematu (`adultWords`), i ma ten sam limit uzupełnianek z kawałkiem słowa co zwykła gra.
  Wycofane hasła idą na stronę jako poziom 0 w `META.lv` zamiast osobnej listy.
- 2026-12-27 (4): przegląd B5 (pliki 22–25, 3727 par): 51 wycofanych, 26 poprawek w `44_poprawki3.txt`. Błędy m.in. DLAŃ|wnętrze ręki (to dłoń), TEMA|motyw muzyczny,
  LUX, OHM i NEWTON jako jednostki (po polsku luks, om, niuton), nieaktualne DRS (w F1 do 2025) i klasa A+++, reszta to przecieki (CUDO|cudeńko, SŁÓJ|duży słoik).
- 2027-01-01: celebracja uzupełnionego hasła i odgadniętego motta (`celebrate` w `src/index.src.html`) oraz własne hasła gracza (`placeOwn`, `opts.own` i format 17 w `src/core.js`).
  Własne odpowiedzi generator kładzie na pustej planszy i układa resztę dookoła: 1–4 na planszę, na Dużej łatwej tylko mniej więcej co drugi raz (za mało łatwych haseł dookoła),
  na 3 × 3 prawie nigdy. Testy `test/own_test.py`, `test/own_engine_test.js`.
- 2027-01-01 (2): gra dla 3–6 osób (grupa): format 18, poczekalnia, pomijanie i usuwanie graczy. Testy `test/group_test.py`, `test/many_engine_test.js`.
  Możliwe dalej: bezpośrednie połączenia w grupie (teraz przekaźnik, opóźnienie do ok. 1 s na żywo).
- 2027-01-01 (3): kategoria mieszana „Młodzieżowe słowa i memy”: `45_mlodziez.txt`, 915 nowych haseł i 23 z banku. Zwycięzcy i finaliści Młodzieżowego Słowa Roku 2016–2026 sprawdzeni w sieci
  (2026: kukiriniarz, płakał, larpować), reszta slangu i memów z wiedzy ogólnej.
