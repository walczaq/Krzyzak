# Krzyżak relay

Własny serwer przekaźnika dla gry na żywo (zamiast publicznych serwerów ntfy). Cloudflare Workers + Durable Objects,
wystarcza darmowy plan. Mówi tą częścią protokołu ntfy, której używa gra: `POST /<temat>`, `GET /<temat>/json?poll=1&since=`,
`GET /<temat>/ws?since=` (WebSocket). Tematy tylko `krzyzak-…`. Pokój trzyma 400 ostatnich wiadomości przez 7 dni.

Wdrożenie jednym linkiem (zakłada kopię tego katalogu na koncie GitHub i wdraża):
https://deploy.workers.cloudflare.com/?url=https://github.com/walczaq/Krzyzak/tree/main/relay

Ręcznie: `npm install && npx wrangler deploy`. Lokalnie do testów: `npx wrangler dev --port 8766` (zamiast `test/mock_ntfy.py`).
Adres serwera wpisuje się w `SRV` w `src/index.src.html`.
