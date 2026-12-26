# Krzyżak relay

Własny serwer przekaźnika dla gry na żywo (zamiast publicznych serwerów ntfy). Cloudflare Workers + Durable Objects,
wystarcza darmowy plan. Mówi tą częścią protokołu ntfy, której używa gra: `POST /<temat>`, `GET /<temat>/json?poll=1&since=`,
`GET /<temat>/ws?since=` (WebSocket). Tematy tylko `krzyzak-…`. Pokój trzyma 400 ostatnich wiadomości przez 7 dni.

Działa pod https://krzyzak-relay.walczynskifilip.workers.dev (konto Cloudflare Filipa, wdrożone 2026-12-26 przez API: skrypt `krzyzak-relay`).
Po zmianie `src/index.js` trzeba wdrożyć ponownie (`npx wrangler deploy` albo przez konektor Cloudflare).

Wdrożenie na innym koncie jednym linkiem (zakłada kopię tego katalogu na koncie GitHub i wdraża):
https://deploy.workers.cloudflare.com/?url=https://github.com/walczaq/Krzyzak/tree/main/relay

Ręcznie: `npm install && npx wrangler deploy`. Lokalnie do testów: `npx wrangler dev --port 8766` (zamiast `test/mock_ntfy.py`).
Adres serwera wpisuje się w `SRV` w `src/index.src.html`.
