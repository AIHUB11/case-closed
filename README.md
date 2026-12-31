# Case Closed

An original online hidden-role detective game (Detectives vs the Mafia and their hidden Godfather) for **4–16 players**, each on their own phone. No accounts, no app and no game server.

**Play:** https://aihub11.github.io/iron-ballot/

Full rules are in the in-game **How to play** screen.

## How it works

The site is plain static files, hosted by GitHub Pages. Phones in a room sync through free public MQTT relays (several at once, so one can fail). Messages are encrypted with a key made from the room code. One phone at a time applies the moves; every phone holds the latest copy, so another takes over if that phone locks, reloads or drops out.

Because every phone holds a copy, someone technical could dig secret roles out of their own browser. It is built for friends, not for competitive play.

## Put it online

Repository **Settings → Pages → Deploy from a branch → main → / (root) → Save**. The repository must be public on GitHub's free plan.

## Tests

```
npm install
npm test
```

`vendor/mqtt.min.js` is [MQTT.js](https://github.com/mqttjs/MQTT.js) 5.10.4 (MIT).
