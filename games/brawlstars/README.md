# Star Brawlers

A top-down 3D arena survival game built with Three.js. Choose a brawler, weapon, and battleground, then survive against computer-controlled opponents. Eliminations earn levels, improving your health and combat ability. When your health reaches zero, you immediately return to the title screen and can change your loadout or play again.

## Play

Serve this folder with a local web server, for example:

```sh
python3 -m http.server 8000 --directory "games/brawlstars"
```

Open http://localhost:8000. An internet connection is needed to load Three.js and the fonts.

## Controls

- Move with WASD or the arrow keys.
- Aim with the mouse and hold the mouse button or Space to fire.
- On a touch screen, use the directional buttons to move and touch the arena to aim and fire.