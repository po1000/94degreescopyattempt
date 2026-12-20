# Hot Spot 📍🔥

A multiplayer "drop the pin" party game for 1–10 friends, each on their own phone or laptop.
Everyone sees the same picture (a map, a body, a set of teeth, a periodic table…) and has a few
seconds to tap where the answer is. Each pin shows how **hot** (close) or **cold** (far) it is.
The closer and the faster you are, the more points you get. There's a reveal and a leaderboard
after every question, and a podium at the end.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
```

```bash
npm start
```

Then:

- **Host** (the "big screen", e.g. a laptop on the TV): open `http://localhost:3000/host`
- **Players**: open the site on their phone/laptop, type the **Game PIN** shown on the host
  screen, and pick a name.

### Playing with friends

- **Same Wi-Fi:** run `npm start` on your laptop, find its local IP address
  (e.g. `192.168.1.23`), and have everyone open `http://192.168.1.23:3000`.
- **Over the internet:** deploy it to any Node host that supports WebSockets (Render, Railway,
  Fly.io, a small VPS…). Build command `npm install`, start command `npm start`. The server reads
  the `PORT` environment variable.

## How a game works

1. The host opens `/host` and gets a 6-digit PIN. Players join with the PIN and a name.
   Names must be unique; at most 10 players.
2. The host can remove anyone (× in the lobby, or the 👥 button during the game) and chooses:
   - **Questions:** 5–30
   - **Seconds per question:** 5–120
   - **Pins per question:** 1–5. Each pin shows its temperature, and your best pin counts.
   - **Topics:** World maps, USA, Body & teeth, Science & numbers, History, Puzzles
3. For each question: a 3-second intro, then everyone drops pins. Press ✓ to lock in early.
   The round ends when time runs out or everyone is done.
4. **Reveal:** the correct area glows, with a 100° pin on it, and everyone's best pin is shown
   with their name. Then the **leaderboard**. The host clicks to move on.
5. After the last question comes the **podium**. "Play again" keeps the same players.

### Scoring

Each pin gets a temperature from 0° to 100°. 100° means you're on the answer.
Points for a pin = `1000 × (temperature/100)² × speed`, where speed goes from 100% (instant) down
to 50% (at the buzzer). Your score for the question is your best pin, so up to 1000 points.

Players who disconnect (phone locks, page reloads) rejoin the game automatically.

## Accuracy

- Countries and US states use the real borders (Natural Earth and US Census data via `world-atlas` /
  `us-atlas`). The answer region is the exact shape drawn on screen.
- Cities and landmarks use their real coordinates, projected onto the same map.
- Diagrams (periodic table, piano, chessboard, clocks, teeth, solar-system order) are generated
  from their rules, so the answer can't drift from the picture.
- `npm run check` checks that known capitals fall inside their country/state, and that every
  question's revealed answer really scores 100°.
- `npm test` also plays a full game with 10 bots: PIN, kicking, the max-player limit,
  duplicate names, reconnecting, scoring, leaderboard and podium.

## Project layout

```
server/index.js          web server + Socket.IO events
server/game.js           lobby, timers, scoring, leaderboard
server/questions.js      the question bank (374 questions) and topic picker
server/geometry.js       hot/cold distance + points
server/scenes/maps.js    map projections
server/scenes/diagrams.js body, teeth, periodic table, piano, chess, clocks, shapes, number lines
public/                  the browser app (one page for players and host)
```
