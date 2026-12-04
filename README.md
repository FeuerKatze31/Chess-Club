# Chess Club

Online chess with server codes, a public server list, a bot, and a board editor.
No dependencies: you only need Node.js 16 or newer.

## Run it

    node server.js        # then open http://localhost:3000

Set a different port with `PORT=8080 node server.js`.

## Put it on the internet

Upload this folder to any Node host (Render, Railway, Fly.io, a VPS) and use
`node server.js` as the start command. The host provides the PORT variable.
Games are kept in memory, so they reset when the server restarts.

## Files

- `server.js`   game server: rooms, codes, clocks, move validation
- `engine.js`   chess rules, shared by the server and the browser
- `index.html`  the whole website
