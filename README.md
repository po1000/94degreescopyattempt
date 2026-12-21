# Hot Spot 📍🔥

A multiplayer "drop the pin" party game for 1–10 friends, each on their own phone or laptop.
Everyone sees the same picture (a map, a body, a set of teeth, a periodic table…) and has a few
seconds to tap where the answer is. Each pin shows how **hot** (close) or **cold** (far) it is.
The closer and the faster you are, the more points you get. There's a reveal and a leaderboard
after every question, and a podium at the end.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer (one of the map libraries needs it).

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
- **Over the internet:** see [Put it online with a password](#put-it-online-with-a-password-railway) below.

## Put it online with a password (Railway)

1. On [railway.com](https://railway.com): **New Project → Deploy from GitHub repo**, and pick this
   repository. If the code isn't on your main branch yet, choose the branch in the service's
   **Settings → Source**.
2. Open the service's **Variables** tab and add `SITE_PASSWORD` with the password you want.
3. **Settings → Networking → Generate Domain** gives you a link like `https://something.up.railway.app`.
4. Share the link and the password. Everyone types the password once, and their browser
   remembers it for 30 days. Changing `SITE_PASSWORD` logs everybody out.

Notes:
- Keep it at **1 replica**. Games live in the server's memory, so redeploying or restarting ends any
  game in progress.
- Without `SITE_PASSWORD` the site is open to anyone with the link, which is fine on home Wi-Fi.
- Free alternative: Render's free "Web Service" tier works the same way (build `npm install`,
  start `npm start`, add `SITE_PASSWORD` under Environment). It goes to sleep after 15 idle minutes,
  so the first visit then takes about a minute to wake up.

## How a game works

1. The host opens `/host` and gets a 6-digit PIN. Players join with the PIN and a name, and build a
   wacky avatar (colour, body, eyes, mouth, hat). They can change it until the game starts.
   Names must be unique; at most 10 players.
2. The host can remove anyone (× in the lobby, or the 👥 button during the game) and chooses:
   - **Questions:** 5–30
   - **Seconds per question:** 5–120
   - **Topics:** World maps, USA, Body & teeth, Science & numbers, Space, History, Music, Sport,
     Tech & everyday, Languages, Fashion, Puzzles
3. For each question: a 3-second intro, then everyone drops **as many pins as they like** until the
   time runs out. Each pin shows how hot or cold it is, and your best pin counts. Once you hit 100°
   you're done. The round only ends early if **every** player has hit 100°.
4. **Reveal** (when time is up, or once everyone hits 100°): the answer is written out (e.g.
   "Answer: 373.15 K") with a short 💡 fact about it, the correct area glows with a 100° pin on it,
   and everyone's best pin is shown with their name. Then the **leaderboard**. The host clicks to move on.
5. After the last question comes the **podium**. "Play again" keeps the same players.
6. **✕ End game** (red button, always visible to the host during a game) closes the game for
   everyone: players go back to the join-with-PIN screen and the host gets a fresh lobby with a
   new PIN. An ended game can never be resumed, even by refreshing. **🔄 New PIN** in the lobby
   does the same. Removing every player mid-game also sends the host back to the lobby.

### Scoring

Each pin gets a temperature from 0° to 100° based on how far it is from the answer, measured
across the picture. 100° means you're on it. Roughly: 5% of the picture away ≈ 87°,
10% ≈ 77°, 20% ≈ 57°, 30% ≈ 39°, half the picture ≈ 14°.

| Temperature | 0–24° | 25–35° | 36–54° | 55–69° | 70–85° | 86–100° |
|---|---|---|---|---|---|---|
| Pin colour | `#23A1F0` blue | `#FFCC41` | `#F79931` | `#EF6621` | `#E73310` | `#DF0000` red |

Points for a round:
- **Found it (reached 100°):** 600–1000 points. The sooner you first hit 100°, the more you get
  (1000 at the very start, 600 at the buzzer).
- **Didn't find it:** up to about 540 points for your hottest pin (`550 × (temperature/100)²`),
  a bit less the later that pin came.

So finding the answer always beats a near miss, and among finders the fastest wins.

Players who disconnect (phone locks, page reloads) rejoin the game automatically.

## Accuracy

- Countries and US states use the real borders (Natural Earth and US Census data via `world-atlas` /
  `us-atlas`). The answer region is the exact shape drawn on screen.
- Cities and landmarks use their real coordinates, projected onto the same map.
- Diagrams (periodic table, piano, guitar frets, music staff, dartboard, football pitch, tennis
  court, keyboards, chessboard, clocks, teeth, solar-system order) are generated from their real
  rules and measurements, so the answer can't drift from the picture.
- `npm run check` checks that known capitals fall inside their country/state, and that every
  question's revealed answer really scores 100°.
- `npm test` also checks the round-ending rule and plays a full game with 10 bots: PIN, kicking,
  the max-player limit, duplicate names, unlimited pins, reconnecting, scoring, leaderboard and podium.

## Project layout

```
server/index.js          web server + Socket.IO events
server/auth.js           optional site password (SITE_PASSWORD)
server/game.js           lobby, timers, scoring, leaderboard
server/questions.js      the question bank (612 questions, each with a written answer) and topic picker
server/geometry.js       hot/cold distance + points
server/scenes/maps.js    map projections
server/scenes/diagrams.js body, teeth, periodic table, piano, chess, clocks, shapes, number lines
server/scenes/extra.js   guitar, music staff, dartboard, football pitch, tennis court, keyboards
server/scenes/puzzles2.js language word clouds, hats & shoes, race positions (new layout every game)
public/avatar.js         the avatar parts and editor
server/info.js           the 💡 facts shown after each question
public/                  the browser app (one page for players and host)
```
