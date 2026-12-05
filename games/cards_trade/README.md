# Card Trade 3D

A Three.js card-collecting game on a 3D table.

## Run

```bash
python3 -m http.server 8000 --directory games/cards_trade
```

Open http://localhost:8000 (Three.js loads from a CDN, so you need internet).

## How to play

- **100 game cards** (Common to Legendary) go in your **Album**. Your first copy of each card lives there for free.
- **40 spell cards** (8 types, 5 tiers each) and every **duplicate** go in the **Binder**, which has 60 free slots.
- **Shop:** open packs (5 cards, $50). You need 5 free binder slots. Sell binder cards for half their value.
- **Trade:** four traders each stock 8 cards. Offer a binder card worth at least as much as the one you want.
- **Duel:** play spells from your binder against a rival (levels 1-5). Strike, Pierce (ignores shield), Heal, Ward, Drain, Burn, Insight (draw) and Surge (energy). Win to earn coins, level up and restock the traders.

Click cards on the table to inspect, sell, trade, or cast them.

## Spell types

| Type | Effect |
|------|--------|
| Strike | Damage, blocked by shield |
| Pierce | Damage that ignores shield |
| Heal | Restore health |
| Ward | Gain shield until your next turn |
| Drain | Damage, then heal half of what got through |
| Burn | 2 damage per turn for several turns |
| Insight | Draw extra cards |
| Surge | Gain extra energy |

A spell's tier (1-5) is also its energy cost. You start with 3 energy, gain more each turn (max 8), and hold up to 7 cards in hand.

## Starting out

You begin with $150, 10 game cards, and 8 spells. You need at least 6 spells to start a duel.

## Files

- `index.html`, `style.css` - page layout and side panel
- `game.mjs` - Three.js scene, card rendering, and input
- `engine.mjs` - game rules (cards, packs, trading, duels), no browser needed
- `engine.test.mjs` - rule tests
- `spec.md` - the original idea

## Tests

```bash
node --test games/cards_trade/engine.test.mjs
```
