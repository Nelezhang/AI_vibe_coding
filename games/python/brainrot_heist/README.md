# Brainrot Heist

A creature-collecting heist game. The browser version is a first-person 3D game made with Three.js, where you compete against four computer-controlled rivals (five players total). The original single-player Pygame version is also available.

## Run the 3D version

From the repository root, start a local web server:

```bash
python3 -m http.server 8000 --directory games/python/brainrot_heist
```

Open [http://localhost:8000](http://localhost:8000) on a desktop browser and click **Enter the Arena** to capture the mouse. Three.js is loaded from a CDN, so an internet connection is required. Press **Esc** to pause and release the mouse; click the button to resume. Stop the server with **Ctrl+C** in the terminal.

### GOATED mode

Select **GOATED mode** on the start screen for $1,000,000 in starting cash, all tools unlocked, and protection from guards catching you. Rivals can still steal from your base, but you can use Reassemble to send them home. Normal mode remains the default. Market prices, tool cooldowns, rival shields, and base capacity still apply.

Pressing **R** restarts in the current mode. To switch modes, press **Esc**, change the checkbox, and click **Resume the Heist**; switching modes starts a new run and resets your progress.

### 3D controls

- **WASD / arrow keys**: move
- **Mouse**: look around
- **E**: buy a nearby market offer or steal a nearby rival creature
- **E** near the gold **Tool Shop**: open the shop
- **F**: use the Stun Pulse after buying it
- **H**: use the Home Beacon after buying it
- **C**: activate the Sneak Cloak after buying it
- **L**: activate your base shield
- **Space**: dash forward with Snap
- **N**: use Reassemble in GOATED mode
- **Q**: open the Command tool in GOATED mode
- **R**: restart the game
- **Esc**: pause and release the mouse

Your blue base is near the market. Rose, Violet, Jade, and Amber each have a base, a guard, and a raider. Bring stolen creatures back to your blue base; the guard of the rival you robbed will chase you after a short head start. Touch a raider carrying your creature to recover it. Your shield blocks rival raiders.

Rival raiders take turns targeting your base and each other's bases, respecting shields and capacity. They also hunt each other; when two meet, both are stunned for three seconds (glowing blue), then return to raiding. They will not fight while either is carrying a stolen creature.

### Tool shop

Find the gold tool shop near your base and press **E**. The game pauses while you shop. Click **Back to the Heist** to resume, or press **Esc** to close the shop and stay paused.

- **Sprint Boots — $180:** Automatically move 50% faster once purchased.
- **Stun Pulse — $300:** Press **F** to freeze guards and raiders within five units for four seconds. It has an 18-second cooldown, even if nobody is in range. Stunned rivals glow blue.
- **Home Beacon — $450:** Press **H** to return to your blue base, including while carrying a stolen brainrot. It has a 30-second cooldown.
- **Sneak Cloak — $350:** Press **C** to hide from guards for five seconds. It has a 25-second cooldown; it does not hide you from raiders.
- **Base Alarm — $500:** Automatically stuns a raider for four seconds when it reaches your base to steal. It has a shared 20-second cooldown, so another raider can still get through.
- **Snap — $250:** Press **Space** to dash five units in the direction you are looking, with no cooldown. While rival shields are up you cannot walk into rival bases, but a Snap that lands inside lets you glitch through; you can then stay inside or walk out.
- **Reassemble — GOATED only:** Press **N** to send every rival raider back to its own base and return any brainrots they are carrying to their original owners. It has no cooldown.

Tools are purchased once with the same cash used at the creature market and last until you restart. Progress, including tools, is not saved between runs.

### Command tool

In GOATED mode, press **Q** to pause and open the free Command tool. Type a supported wish and press **Grant**; you can grant multiple wishes before returning to the game. This is a built-in command system, not AI, so it cannot grant arbitrary wishes. Examples:

- `cash 10000` or `give me 10000 cash`: add cash (1 to 1,000,000,000 per wish).
- `brainrot Mega Mech` or `give me Mega Mech`: add a named brainrot to your base. All existing brainrot names are listed in the panel. Your base must have a free slot, including reservations for creatures being carried.
- `shield 60`: activate your shield for the requested number of seconds (1 to 3600).
- `stun rivals`: stun all rival guards and raiders for 10 seconds.
- `teleport home`: return to your base, including while carrying a brainrot.
- `recharge tools`: reset tool and shield cooldowns.

The panel reports unsupported or invalid wishes without changing the game. Press **Esc** to close it and stay paused, or choose **Back to the Heist** to resume.

## Run the original Pygame version

From the repository root:

```bash
source .venv-1/bin/activate
python -m pip install -r "games/python/brainrot_heist/requirements.txt"
python "games/python/brainrot_heist/main.py"
```

### Pygame controls

- **WASD / arrow keys**: move
- **E**: buy the market creature when nearby, or steal a creature when standing next to it in the rival base
- **L**: activate your base shield for 12 seconds; it takes 30 seconds from activation to recharge
- **R**: restart the game
- **Esc**: quit

## How to play

Creatures in your blue base earn cash every second. Buy creatures at the center market; the offer changes every 12 seconds. Your base has 20 creature spaces; rival bases have six each. When the rival shield opens, approach a creature and press E, then carry it back to your base. The guard starts chasing after a short head start and returns the creature if it catches you.

Rival raiders come for your most valuable creature. Activate your shield to block a theft, or touch a raider before it escapes to recover the creature. Rival shields alternate between 9 seconds locked and 15 seconds open. Rarer creatures cost more and earn more income.

In the 3D game, the market gives three random regular brainrot offers, then a special offer chosen at random from **Chroma**, **God**, **Mega**, or **Glitch**. The cycle repeats. Glitch Gremlin has colorful digital fragments, costs $100,000, and earns $7,000 per second. In GOATED mode, you can also get it using `brainrot Glitch Gremlin` in the Command tool. These special creatures cost much more but generate much more income.

The game runs locally and progress lasts only until you restart or close it.

## Tests

Run the 3D game logic tests with Node.js:

```bash
node --test games/python/brainrot_heist/engine.test.mjs
```

Run the original Pygame tests with its installed dependencies:

```bash
cd games/python/brainrot_heist
python -m unittest -v
```
