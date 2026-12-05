export const BINDER_SLOTS = 60;
export const PACK_COST = 50;
export const PACK_SIZE = 5;
export const HAND_MAX = 7;

export const RARITIES = ["Common", "Uncommon", "Rare", "Epic", "Legendary"];
const RARITY_VALUE = [5, 12, 30, 80, 200];
const RARITY_WEIGHT = [60, 25, 10, 4, 1];

const THEMES = ["Ember", "Tide", "Gale", "Stone", "Frost", "Volt", "Shade", "Bloom", "Star", "Rust"];
const CREATURES = ["Fox", "Owl", "Wolf", "Drake", "Moth", "Crab", "Stag", "Newt", "Hare", "Bat"];

function rarityOf(id) {
  const r = (id * 37) % 100;
  if (r < 50) return 0;
  if (r < 75) return 1;
  if (r < 90) return 2;
  if (r < 98) return 3;
  return 4;
}

export const GAME_CARDS = Array.from({ length: 100 }, (_, id) => {
  const rarity = rarityOf(id);
  return {
    id,
    key: `c${id}`,
    kind: "card",
    name: `${THEMES[Math.floor(id / 10)]} ${CREATURES[id % 10]}`,
    rarity,
    hue: Math.floor(id / 10) * 36,
    value: RARITY_VALUE[rarity],
  };
});

const SPELL_TYPES = [
  { type: "strike", names: ["Spark", "Bolt", "Lance", "Comet", "Meteor"], text: (p) => `Deal ${p} damage` },
  { type: "pierce", names: ["Needle", "Dart", "Arrow", "Javelin", "Rail"], text: (p) => `Deal ${p} damage, ignores shield` },
  { type: "heal", names: ["Mend", "Soothe", "Renew", "Revive", "Phoenix"], text: (p) => `Heal ${p}` },
  { type: "ward", names: ["Buckler", "Aegis", "Bastion", "Bulwark", "Citadel"], text: (p) => `Gain ${p} shield` },
  { type: "drain", names: ["Sip", "Leech", "Siphon", "Wither", "Eclipse"], text: (p) => `Deal ${p} damage, heal half` },
  { type: "burn", names: ["Singe", "Scorch", "Blaze", "Inferno", "Sunfire"], text: (p, t) => `Burn 2 per turn for ${t + 1} turns` },
  { type: "insight", names: ["Peek", "Study", "Foresee", "Divine", "Omniscience"], text: (p, t) => `Draw ${t + 1} cards` },
  { type: "surge", names: ["Spark Up", "Charge", "Overclock", "Flux", "Nova Core"], text: (p, t) => `Gain ${t + 1} energy` },
];

export const SPELLS = SPELL_TYPES.flatMap((def, ti) =>
  def.names.map((name, i) => {
    const tier = i + 1;
    const power = def.type === "strike" ? 3 * tier + 1
      : def.type === "pierce" ? 3 * tier
      : def.type === "heal" || def.type === "ward" ? 3 * tier
      : def.type === "drain" ? 2 * tier + 1
      : 0;
    return {
      id: ti * 5 + i,
      key: `s${ti * 5 + i}`,
      kind: "spell",
      name,
      type: def.type,
      tier,
      cost: tier,
      power,
      text: def.text(power, tier),
      value: 8 + tier * 6,
    };
  }),
);

export const ITEMS = new Map([...GAME_CARDS, ...SPELLS].map((c) => [c.key, c]));
export const item = (key) => ITEMS.get(key);

function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

function shuffle(rng, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function newSide(hp, deckKeys, rng) {
  return { hp, maxHp: hp, shield: 0, burn: 0, energy: 0, hand: [], deck: shuffle(rng, deckKeys), discard: [] };
}

function draw(side, rng, n = 1) {
  for (let i = 0; i < n && side.hand.length < HAND_MAX; i++) {
    if (!side.deck.length) {
      side.deck = shuffle(rng, side.discard);
      side.discard = [];
    }
    if (!side.deck.length) return;
    side.hand.push(side.deck.pop());
  }
}

function damage(target, amount, ignoreShield) {
  let left = amount;
  if (!ignoreShield) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed;
    left -= absorbed;
  }
  target.hp = Math.max(0, target.hp - left);
  return left;
}

function cast(spell, user, target, rng) {
  switch (spell.type) {
    case "strike": damage(target, spell.power, false); break;
    case "pierce": damage(target, spell.power, true); break;
    case "heal": user.hp = Math.min(user.maxHp, user.hp + spell.power); break;
    case "ward": user.shield += spell.power; break;
    case "drain": {
      const dealt = damage(target, spell.power, false);
      user.hp = Math.min(user.maxHp, user.hp + Math.floor(dealt / 2));
      break;
    }
    case "burn": target.burn += spell.tier + 1; break;
    case "insight": draw(user, rng, spell.tier + 1); break;
    case "surge": user.energy = Math.min(8, user.energy + spell.tier + 1); break;
  }
}

export class Duel {
  constructor(level, playerDeck, rng) {
    this.rng = rng;
    this.level = level;
    this.turn = 1;
    this.winner = null;
    this.log = [];
    this.reward = 0;
    this.player = newSide(30, playerDeck, rng);
    const pool = SPELLS.filter((s) => s.tier <= Math.min(5, level + 1));
    const enemyDeck = Array.from({ length: 16 }, () => pick(rng, pool).key);
    this.enemy = newSide(24 + level * 6, enemyDeck, rng);
    draw(this.player, rng, 5);
    draw(this.enemy, rng, 5);
    this.player.energy = 3;
  }

  say(text) {
    this.log.unshift(text);
    this.log.length = Math.min(this.log.length, 8);
  }

  check() {
    if (this.winner) return;
    if (this.enemy.hp <= 0) this.winner = "player";
    else if (this.player.hp <= 0) this.winner = "enemy";
    if (this.winner) this.reward = this.winner === "player" ? 30 + this.level * 20 : 10;
  }

  canPlay(index) {
    const spell = item(this.player.hand[index]);
    return !this.winner && !!spell && spell.cost <= this.player.energy;
  }

  play(index) {
    if (!this.canPlay(index)) return false;
    const [key] = this.player.hand.splice(index, 1);
    const spell = item(key);
    this.player.energy -= spell.cost;
    cast(spell, this.player, this.enemy, this.rng);
    this.player.discard.push(key);
    this.say(`You cast ${spell.name}: ${spell.text}.`);
    this.check();
    return true;
  }

  endTurn() {
    if (this.winner) return;
    this.enemy.energy = Math.min(8, 3 + this.turn);
    this.enemyBurn();
    if (!this.winner) this.enemyTurn();
    if (this.winner) return;
    this.turn += 1;
    this.player.shield = 0;
    if (this.player.burn > 0) {
      this.player.burn -= 1;
      damage(this.player, 2, true);
      this.say("Burn hurts you for 2.");
      this.check();
      if (this.winner) return;
    }
    this.player.energy = Math.min(8, 2 + this.turn);
    draw(this.player, this.rng, 2);
  }

  enemyBurn() {
    this.enemy.shield = 0;
    if (this.enemy.burn > 0) {
      this.enemy.burn -= 1;
      damage(this.enemy, 2, true);
      this.say("Burn hurts the rival for 2.");
      this.check();
    }
    draw(this.enemy, this.rng, 2);
  }

  enemyTurn() {
    const e = this.enemy;
    for (let guard = 0; guard < 10 && !this.winner; guard++) {
      const options = e.hand
        .map((key, i) => ({ spell: item(key), i }))
        .filter(({ spell }) => spell.cost <= e.energy && !(spell.type === "heal" && e.hp > e.maxHp - 3));
      if (!options.length) break;
      options.sort((a, b) => b.spell.cost - a.spell.cost);
      const { spell, i } = options[0];
      e.hand.splice(i, 1);
      e.energy -= spell.cost;
      cast(spell, e, this.player, this.rng);
      e.discard.push(spell.key);
      this.say(`Rival casts ${spell.name}: ${spell.text}.`);
      this.check();
    }
  }
}

export class Game {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.coins = 150;
    this.counts = new Map();
    this.message = "Open packs, fill the album, trade, and duel!";
    this.duel = null;
    this.duelLevel = 1;
    this.traders = [];
    // Starter collection: 8 spells and 10 cards.
    for (const key of ["s0", "s0", "s1", "s5", "s10", "s11", "s15", "s20"]) this.add(key);
    for (let id = 0; id < 10; id++) this.add(`c${id * 9 % 100}`);
    this.refreshTraders();
  }

  count(key) { return this.counts.get(key) ?? 0; }
  add(key) { this.counts.set(key, this.count(key) + 1); }

  remove(key) {
    const n = this.count(key);
    if (n <= 1) this.counts.delete(key); else this.counts.set(key, n - 1);
  }

  // Binder holds all spells and every duplicate; first copies of game cards live in the album.
  get binderUsed() {
    let used = 0;
    for (const [key, n] of this.counts) used += key.startsWith("c") ? n - 1 : n;
    return used;
  }
  get binderFree() { return BINDER_SLOTS - this.binderUsed; }
  get albumSize() { return GAME_CARDS.filter((c) => this.count(c.key) > 0).length; }
  get spellCount() { return SPELLS.reduce((n, s) => n + this.count(s.key), 0); }

  binderItems() {
    const out = [];
    for (const [key, n] of this.counts) {
      const copies = key.startsWith("c") ? n - 1 : n;
      for (let i = 0; i < copies; i++) out.push(item(key));
    }
    return out.sort((a, b) => (a.kind === b.kind ? a.id - b.id : a.kind === "spell" ? -1 : 1));
  }

  canAdd(key) { return (key.startsWith("c") && this.count(key) === 0) || this.binderFree > 0; }

  rollCard() {
    if (this.rng() < 0.3) return pick(this.rng, SPELLS);
    let roll = this.rng() * 100;
    let rarity = 0;
    for (; rarity < 4; rarity++) {
      roll -= RARITY_WEIGHT[rarity];
      if (roll < 0) break;
    }
    return pick(this.rng, GAME_CARDS.filter((c) => c.rarity === rarity));
  }

  openPack() {
    if (this.duel && !this.duel.winner) return this.fail("Finish your duel first.");
    if (this.coins < PACK_COST) return this.fail(`A pack costs $${PACK_COST}.`);
    if (this.binderFree < PACK_SIZE) return this.fail(`Binder needs ${PACK_SIZE} free slots. Sell or trade some cards.`);
    this.coins -= PACK_COST;
    const pulled = Array.from({ length: PACK_SIZE }, () => this.rollCard());
    for (const card of pulled) this.add(card.key);
    this.message = `Pack opened: ${pulled.map((c) => c.name).join(", ")}.`;
    return pulled;
  }

  sellValue(key) { return Math.max(1, Math.floor(item(key).value / 2)); }

  // Only binder items (spells and duplicates) can be sold or traded away.
  inBinder(key) { return key.startsWith("c") ? this.count(key) > 1 : this.count(key) > 0; }

  sell(key) {
    if (!this.inBinder(key)) return this.fail("Only binder cards can be sold.");
    this.remove(key);
    this.coins += this.sellValue(key);
    this.message = `Sold ${item(key).name} for $${this.sellValue(key)}.`;
    return true;
  }

  refreshTraders() {
    const names = ["Mara", "Otto", "Pip", "Zed"];
    this.traders = names.map((name) => ({
      name,
      stock: shuffle(this.rng, [...GAME_CARDS, ...SPELLS]).slice(0, 8).map((c) => c.key),
    }));
  }

  // A trader accepts when your card is worth at least as much as theirs.
  trade(traderIndex, giveKey, takeKey) {
    const trader = this.traders[traderIndex];
    if (!trader || !trader.stock.includes(takeKey)) return this.fail("That trader doesn't have that card.");
    if (!this.inBinder(giveKey)) return this.fail("Offer a binder card (a spell or a duplicate).");
    if (this.duel && !this.duel.winner) return this.fail("Finish your duel first.");
    const give = item(giveKey);
    const take = item(takeKey);
    if (give.value < take.value) return this.fail(`${trader.name} wants a card worth at least $${take.value}.`);
    this.remove(giveKey);
    if (!this.canAdd(takeKey)) {
      this.add(giveKey);
      return this.fail("Your binder is full.");
    }
    this.add(takeKey);
    trader.stock[trader.stock.indexOf(takeKey)] = giveKey;
    this.message = `Traded ${give.name} for ${take.name} with ${trader.name}.`;
    return true;
  }

  startDuel(level = this.duelLevel) {
    const deck = [];
    for (const s of SPELLS) for (let i = 0; i < this.count(s.key); i++) deck.push(s.key);
    if (deck.length < 6) return this.fail("You need at least 6 spell cards to duel.");
    this.duelLevel = Math.max(1, Math.min(5, level));
    this.duel = new Duel(this.duelLevel, deck, this.rng);
    this.rewarded = false;
    this.message = `Duel vs Rival level ${this.duelLevel}!`;
    return this.duel;
  }

  claimDuel() {
    const d = this.duel;
    if (!d || !d.winner || this.rewarded) return false;
    this.rewarded = true;
    this.coins += d.reward;
    if (d.winner === "player") {
      this.duelLevel = Math.min(5, this.duelLevel + 1);
      this.refreshTraders();
    }
    this.message = d.winner === "player" ? `You won $${d.reward}! Traders restocked.` : `You lost. Consolation $${d.reward}.`;
    return true;
  }

  fail(text) {
    this.message = text;
    return false;
  }
}
