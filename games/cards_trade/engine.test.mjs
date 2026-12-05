import test from "node:test";
import assert from "node:assert/strict";
import { Game, GAME_CARDS, SPELLS, BINDER_SLOTS, item } from "./engine.mjs";

function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

test("there are 100 collectible cards and 40 spells with unique keys", () => {
  assert.equal(GAME_CARDS.length, 100);
  assert.equal(SPELLS.length, 40);
  assert.equal(new Set([...GAME_CARDS, ...SPELLS].map((c) => c.key)).size, 140);
  assert.ok(GAME_CARDS.every((c) => c.rarity >= 0 && c.rarity <= 4));
});

test("starter collection fits in the binder and opening packs fills it", () => {
  const g = new Game(seeded());
  assert.equal(g.binderUsed, 8);
  g.coins = 10000;
  while (g.binderFree >= 5) assert.ok(g.openPack());
  assert.ok(g.binderUsed <= BINDER_SLOTS);
  assert.equal(g.openPack(), false);
  assert.match(g.message, /free slots/);
});

test("selling a binder card gives coins; album cards cannot be sold", () => {
  const g = new Game(seeded());
  const before = g.coins;
  assert.equal(g.sell("c0"), false);
  assert.equal(g.sell("s0"), true);
  assert.ok(g.coins > before);
});

test("trades require equal or higher value and swap cards", () => {
  const g = new Game(seeded());
  const trader = g.traders[0];
  const cheap = trader.stock.map(item).sort((a, b) => a.value - b.value)[0];
  g.counts.set("s20", 1);
  assert.equal(g.trade(0, "s20", cheap.key), true);
  assert.equal(g.count(cheap.key) > 0, true);
  assert.ok(trader.stock.includes("s20"));
  const dear = trader.stock.map(item).sort((a, b) => b.value - a.value)[0];
  g.counts.set("s0", 2);
  if (dear.value > item("s0").value) assert.equal(g.trade(0, "s0", dear.key), false);
});

test("a duel can be won and pays a reward", () => {
  const g = new Game(seeded(7));
  const d = g.startDuel(1);
  d.enemy.hp = 1;
  d.player.hand = ["s0"];
  d.player.energy = 3;
  assert.equal(d.play(0), true);
  assert.equal(d.winner, "player");
  const coins = g.coins;
  assert.equal(g.claimDuel(), true);
  assert.equal(g.claimDuel(), false);
  assert.equal(g.coins, coins + 50);
});

test("spell effects: shield, ignore-shield, heal, energy", () => {
  const g = new Game(seeded(3));
  const d = g.startDuel(1);
  d.enemy.shield = 100;
  d.player.hand = ["s0", "s5", "s10"];
  d.player.energy = 8;
  const hp = d.enemy.hp;
  d.play(0); // strike blocked by shield
  assert.equal(d.enemy.hp, hp);
  d.play(0); // pierce ignores it
  assert.ok(d.enemy.hp < hp);
  d.player.hp = 10;
  d.play(0); // heal
  assert.ok(d.player.hp > 10);
});

test("ending turns eventually finishes a duel without errors", () => {
  const g = new Game(seeded(11));
  const d = g.startDuel(3);
  for (let i = 0; i < 60 && !d.winner; i++) {
    for (let j = d.player.hand.length - 1; j >= 0; j--) d.play(j);
    d.endTurn();
  }
  assert.ok(d.winner);
});
