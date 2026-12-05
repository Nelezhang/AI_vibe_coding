import test from "node:test";
import assert from "node:assert/strict";
import { CREATURES, Game, MARKET, PLAYER_BASE, PLAYER_SLOTS, SLOTS, SPECIAL_RARITIES, TOOLS, TOOL_SHOP, slotPosition } from "./engine.mjs";

test("three regular offers then a random special, including after reset", () => {
  const game = new Game(() => 0.3);
  for (let cycle = 0; cycle < 2; cycle++) {
    const offers = cycle === 0 ? [game.offer, game.rollOffer(), game.rollOffer(), game.rollOffer()] : Array.from({ length: 4 }, () => game.rollOffer());
    assert.ok(offers.slice(0, 3).every((offer) => !SPECIAL_RARITIES.has(offer.rarity)));
    assert.equal(offers[3].rarity, "God");
  }
  game.reset();
  assert.ok(!SPECIAL_RARITIES.has(game.offer.rarity));
});

test("Glitch Gremlin appears only as a special offer and can be bought or wished for", () => {
  const game = new Game(() => 0.99);
  const regularOffers = [game.offer, game.rollOffer(), game.rollOffer()];
  assert.ok(regularOffers.every((offer) => !SPECIAL_RARITIES.has(offer.rarity)));
  const glitch = game.rollOffer();
  assert.equal(glitch.name, "Glitch Gremlin");
  assert.equal(glitch.rarity, "Glitch");
  assert.equal(glitch.price, 100000);
  assert.equal(glitch.income, 7000);
  assert.ok(!SPECIAL_RARITIES.has(game.rollOffer().rarity));

  game.offer = glitch;
  game.player = { ...MARKET };
  game.cash = glitch.price;
  game.interact();
  assert.equal(game.cash, 0);
  assert.ok(game.own.includes(glitch));
  assert.equal(game.income, 7003);
  game.update(1);
  assert.equal(game.cash, 7003);

  game.reset(true);
  assert.equal(game.useCommand("brainrot Glitch Gremlin"), true);
  assert.ok(game.own.includes(glitch));
});

test("market purchases, capacity, and income work", () => {
  const game = new Game(() => 0);
  game.player = { ...MARKET };
  game.offer = CREATURES[1];
  game.interact();
  assert.equal(game.cash, 35);
  assert.equal(game.income, 7);
  game.update(2);
  assert.equal(game.cash, 49);
  game.own = Array(PLAYER_SLOTS).fill(CREATURES[0]);
  game.interact();
  assert.match(game.message, /full/);
});

test("player base has 20 distinct spaces for market purchases and stolen brainrots", () => {
  const positions = Array.from({ length: PLAYER_SLOTS }, (_, i) => slotPosition(PLAYER_BASE, i, PLAYER_SLOTS));
  assert.equal(new Set(positions.map(({ x, z }) => `${x},${z}`)).size, 20);
  assert.ok(positions.every(({ x, z }) => Math.abs(x - PLAYER_BASE.x) < 4.5 && Math.abs(z - PLAYER_BASE.z) < 5.2));

  const game = new Game(() => 0);
  game.own = Array(PLAYER_SLOTS - 1).fill(CREATURES[0]);
  game.player = { ...MARKET };
  game.cash = 1000;
  game.interact();
  assert.equal(game.own.length, 20);
  game.interact();
  assert.match(game.message, /full/);

  game.own.pop();
  game.elapsed = 10;
  const rival = game.rivals[0];
  game.player = slotPosition(rival.base, 0);
  game.interact();
  assert.ok(game.carried);
  game.player = { ...PLAYER_BASE };
  game.update(0.01);
  assert.equal(game.own.length, 20);
  assert.equal(game.carried, null);
});

test("both rivals can be robbed, and their guard returns stolen creatures", () => {
  for (const rivalIndex of [0, 1]) {
    const game = new Game(() => 0);
    const rival = game.rivals[rivalIndex];
    game.player = slotPosition(rival.base, 0);
    game.interact();
    assert.equal(game.carried, null);
    assert.match(game.message, /shield/);
    game.elapsed = 10;
    const creature = rival.own[0];
    game.interact();
    assert.equal(game.carried, creature);
    assert.equal(game.carriedFrom, rival);
    game.guardDelay = 0;
    rival.guard = { ...game.player };
    game.update(0.01);
    assert.equal(game.carried, null);
    assert.ok(rival.own.includes(creature));
  }
});

test("stolen creature can be delivered to the player's base", () => {
  const game = new Game(() => 0);
  game.elapsed = 10;
  game.player = slotPosition(game.rivals[1].base, 0);
  game.interact();
  const stolen = game.carried;
  game.player = { ...PLAYER_BASE };
  game.update(0.01);
  assert.equal(game.carried, null);
  assert.ok(game.own.includes(stolen));
});

test("rival raider steals, can be recovered, and shield blocks theft", () => {
  const game = new Game(() => 0);
  const rival = game.rivals[1];
  rival.raiderPause = 0;
  rival.raider = slotPosition(PLAYER_BASE, 0, PLAYER_SLOTS);
  game.lockBase();
  game.update(0.01);
  assert.equal(rival.raiderCarry, null);
  game.lockRemaining = 0;
  rival.raiderPause = 0;
  rival.raiderTarget = null;
  rival.raider = slotPosition(PLAYER_BASE, 0, PLAYER_SLOTS);
  game.update(0.01);
  assert.equal(rival.raiderCarry, CREATURES[0]);
  assert.equal(game.ownOccupied, 1);
  game.player = { ...rival.raider };
  game.update(0.01);
  assert.equal(rival.raiderCarry, null);
  assert.deepEqual(game.own, [CREATURES[0]]);
});

test("raiders reserve rival and player capacity", () => {
  const game = new Game(() => 0);
  const rival = game.rivals[0];
  game.own = Array(PLAYER_SLOTS - 1).fill(CREATURES[0]);
  rival.raiderCarry = CREATURES[1];
  game.player = { ...MARKET };
  game.interact();
  assert.match(game.message, /full/);
  rival.raiderCarry = null;
  rival.own = Array(SLOTS).fill(CREATURES[0]);
  rival.raiderPause = 0;
  rival.raider = slotPosition(PLAYER_BASE, 0, PLAYER_SLOTS);
  game.update(0.01);
  assert.equal(rival.raiderCarry, null);
});

test("market timer advances through all elapsed offers", () => {
  const game = new Game(() => 0.3);
  game.update(36);
  assert.equal(game.offer.rarity, "God");
  assert.equal(game.offerTimer, 0);
});

test("tools require the shop, enough cash, and cannot be purchased twice", () => {
  const game = new Game(() => 0);
  assert.equal(game.buyTool("boots"), false);
  assert.equal(game.cash, 100);
  game.player = { ...TOOL_SHOP };
  assert.equal(game.buyTool("boots"), false);
  assert.match(game.message, /Not enough/);
  game.cash = 500;
  assert.equal(game.buyTool("boots"), true);
  assert.equal(game.cash, 320);
  assert.equal(game.movementSpeed, 10.5);
  assert.equal(game.buyTool("boots"), false);
  assert.equal(game.cash, 320);
  assert.equal(game.buyTool("missing"), false);
  game.reset();
  assert.equal(game.movementSpeed, 7);
  assert.equal(game.tools.size, 0);
});

test("stun pulse freezes nearby guards and raiders, has cooldown, then expires", () => {
  const game = new Game(() => 0);
  assert.equal(game.usePulse(), false);
  game.player = { ...TOOL_SHOP };
  game.cash = 300;
  assert.equal(game.buyTool("pulse"), true);
  const rival = game.rivals[0];
  rival.guard = { x: game.player.x + 3, z: game.player.z };
  rival.raider = { x: game.player.x + 4, z: game.player.z };
  rival.raiderPause = 0;
  game.rivals[1].guard = { x: game.player.x + 6, z: game.player.z };
  assert.equal(game.usePulse(), true);
  assert.equal(rival.guardStun, 4);
  assert.equal(rival.raiderStun, 4);
  assert.equal(game.rivals[1].guardStun, 0);
  assert.equal(game.pulseCooldown, 18);
  assert.equal(game.usePulse(), false);
  const guard = { ...rival.guard };
  const raider = { ...rival.raider };
  game.update(3);
  assert.deepEqual(rival.guard, guard);
  assert.deepEqual(rival.raider, raider);
  assert.equal(rival.guardStun, 1);
  game.update(2);
  assert.notDeepEqual(rival.guard, guard);
  assert.notDeepEqual(rival.raider, raider);
  assert.equal(rival.guardStun, 0);
  game.update(13);
  assert.equal(game.pulseCooldown, 0);
  assert.equal(game.usePulse(), true);
  game.reset();
  assert.equal(game.pulseCooldown, 0);
  assert.equal(game.usePulse(), false);
});

test("a stunned raider carrying a creature can still be touched to recover it", () => {
  const game = new Game(() => 0);
  const rival = game.rivals[0];
  const creature = game.own.pop();
  rival.raiderCarry = creature;
  rival.raider = { ...game.player };
  rival.raiderStun = 4;
  game.update(0.01);
  assert.equal(rival.raiderCarry, null);
  assert.deepEqual(game.own, [creature]);
});

test("rivals seek each other, fight, and resume after being stunned", () => {
  const game = new Game(() => 0);
  const [rose, violet] = game.rivals;
  game.player = { x: -27, z: -22 };
  game.rivalFightTimer = 0;
  rose.raiderPause = violet.raiderPause = 0;
  rose.raider = { x: 2, z: 0 };
  violet.raider = { x: 8, z: 0 };
  for (let i = 0; i < 20 && rose.raiderStun === 0; i++) game.update(0.1);
  assert.equal(rose.raiderStun, 3);
  assert.equal(violet.raiderStun, 3);
  assert.match(game.message, /fought/);
  assert.equal(game.rivalFightTimer, 15);
  const frozen = { ...rose.raider };
  game.update(2);
  assert.deepEqual(rose.raider, frozen);
  game.update(1.1);
  assert.equal(rose.raiderStun, 0);
  assert.equal(violet.raiderStun, 0);
  assert.notDeepEqual(rose.raider, frozen);
  assert.ok(game.rivalFightTimer > 0);
});

test("rivals do not fight while carrying or stunned, and reset clears fight state", () => {
  const game = new Game(() => 0);
  const [rose, violet] = game.rivals;
  game.player = { x: -27, z: -22 };
  game.rivalFightTimer = 0;
  rose.raider = { x: 0, z: 0 };
  violet.raider = { x: 0, z: 0 };
  rose.raiderCarry = game.own.pop();
  game.resolveRivalFight();
  assert.equal(violet.raiderStun, 0);
  rose.raiderCarry = null;
  rose.raiderStun = 1;
  game.resolveRivalFight();
  assert.equal(violet.raiderStun, 0);
  game.reset();
  assert.equal(game.rivalFightTimer, 15);
  assert.ok(game.rivals.every((rival) => rival.raiderStun === 0));
});

test("home beacon requires purchase, returns stolen creatures safely, and resets", () => {
  const game = new Game(() => 0);
  assert.equal(game.useHomeBeacon(), false);
  game.player = { ...TOOL_SHOP };
  game.cash = 450;
  assert.equal(game.buyTool("home"), true);
  assert.equal(game.cash, 0);
  const rival = game.rivals[0];
  game.elapsed = 10;
  game.player = slotPosition(rival.base, 0);
  game.interact();
  const stolen = game.carried;
  assert.ok(stolen);
  assert.equal(game.useHomeBeacon(), true);
  assert.deepEqual(game.player, PLAYER_BASE);
  assert.equal(game.homeCooldown, 30);
  assert.equal(game.useHomeBeacon(), false);
  game.update(0.01);
  assert.equal(game.carried, null);
  assert.ok(game.own.includes(stolen));
  game.update(30);
  assert.equal(game.homeCooldown, 0);
  game.reset();
  assert.equal(game.useHomeBeacon(), false);
});

test("sneak cloak blocks guard capture only while active", () => {
  const game = new Game(() => 0);
  assert.equal(game.useCloak(), false);
  game.player = { ...TOOL_SHOP };
  game.cash = 350;
  assert.equal(game.buyTool("cloak"), true);
  const rival = game.rivals[0];
  game.elapsed = 10;
  game.player = slotPosition(rival.base, 0);
  game.interact();
  game.guardDelay = 0;
  rival.guard = { ...game.player };
  assert.equal(game.useCloak(), true);
  assert.equal(game.cloakCooldown, 25);
  assert.equal(game.useCloak(), false);
  game.update(4);
  assert.ok(game.carried);
  assert.equal(game.cloakRemaining, 1);
  game.update(1.1);
  assert.equal(game.carried, null);
  assert.match(game.message, /Caught/);
  game.update(20);
  assert.equal(game.cloakCooldown, 0);
  assert.equal(game.useCloak(), true);
  game.reset();
  assert.equal(game.cloakRemaining, 0);
  assert.equal(game.useCloak(), false);
});

test("base alarm stuns an arriving raider and has a shared cooldown", () => {
  const game = new Game(() => 0);
  game.player = { ...TOOL_SHOP };
  game.cash = 500;
  assert.equal(game.buyTool("alarm"), true);
  const [rose, violet] = game.rivals;
  rose.raiderPause = violet.raiderPause = 0;
  rose.raider = slotPosition(PLAYER_BASE, 0, PLAYER_SLOTS);
  violet.raider = slotPosition(PLAYER_BASE, 0, PLAYER_SLOTS);
  game.update(0.01);
  assert.equal(rose.raiderStun, 4);
  assert.equal(game.alarmCooldown, 20);
  assert.equal(rose.raiderCarry, null);
  assert.equal(violet.raiderCarry, CREATURES[0]);
  game.update(20);
  assert.equal(game.alarmCooldown, 0);
  game.reset();
  assert.equal(game.alarmCooldown, 0);
  assert.equal(game.tools.has("alarm"), false);
});

test("GOATED mode unlocks all tools and cash while normal mode remains unchanged", () => {
  const game = new Game(() => 0);
  assert.equal(game.goated, false);
  assert.equal(game.cash, 100);
  assert.equal(game.tools.size, 0);
  game.reset(true);
  assert.equal(game.goated, true);
  assert.equal(game.cash, 1_000_000);
  assert.deepEqual(game.tools, new Set([...TOOLS.map((tool) => tool.id), "command", "reassemble"]));
  assert.equal(game.movementSpeed, 10.5);
  game.cash = 0;
  game.reset();
  assert.equal(game.goated, true);
  assert.equal(game.cash, 1_000_000);
  assert.equal(game.tools.size, TOOLS.length + 2);
  game.reset(false);
  assert.equal(game.goated, false);
  assert.equal(game.cash, 100);
  assert.equal(game.tools.size, 0);
});

test("GOATED mode protects carried brainrots from guards but rivals can steal from you", () => {
  const game = new Game(() => 0);
  game.reset(true);
  game.elapsed = 10;
  const rival = game.rivals[0];
  game.player = slotPosition(rival.base, 0);
  game.interact();
  const stolen = game.carried;
  assert.ok(stolen);
  game.guardDelay = 0;
  rival.guard = { ...game.player };
  game.update(0.1);
  assert.equal(game.carried, stolen);
  game.player = { ...PLAYER_BASE };
  game.update(0.01);
  assert.ok(game.own.includes(stolen));

  game.tools.delete("alarm");
  game.player = { ...MARKET };
  rival.raiderPause = 0;
  rival.raiderTarget = null;
  rival.raider = slotPosition(PLAYER_BASE, 1, PLAYER_SLOTS);
  game.lockRemaining = 0;
  game.rivalFightTimer = 15;
  game.update(0.01);
  assert.equal(rival.raiderCarry, stolen);
  assert.equal(game.own.length, 1);
});

test("Snap is purchased normally, unlimited, directional and stays within the arena", () => {
  const game = new Game(() => 0);
  const original = { ...game.player };
  assert.equal(game.useSnap(0), false);
  assert.deepEqual(game.player, original);
  game.player = { ...TOOL_SHOP };
  game.cash = 250;
  assert.equal(game.buyTool("snap"), true);
  assert.equal(game.useSnap(0), true);
  assert.equal(game.player.z, TOOL_SHOP.z - 5);
  assert.equal(game.useSnap(0), true);
  assert.equal(game.player.z, TOOL_SHOP.z - 10);
  game.player = { x: 27, z: 0 };
  game.useSnap(-Math.PI / 2);
  assert.equal(game.player.x, 28);
  game.reset(true);
  assert.equal(game.useSnap(0), true);
});

test("shielded rival bases block walking in, but Snap can glitch through", () => {
  const game = new Game(() => 0);
  const base = game.rivals[0].base;
  assert.equal(game.rivalLocked, true);
  game.player = { x: base.x - 6, z: base.z };
  game.movePlayer(3, 0);
  assert.ok(!game.insideRivalBase(game.player));

  game.tools.add("snap");
  game.player = { x: base.x - 6, z: base.z };
  assert.equal(game.useSnap(-Math.PI / 2), true);
  assert.ok(game.insideRivalBase(game.player));
  assert.match(game.message, /glitched/);
  game.movePlayer(1, 0);
  assert.ok(game.insideRivalBase(game.player));
  game.player = { x: base.x - 4, z: base.z };
  game.movePlayer(-3, 0);
  assert.ok(!game.insideRivalBase(game.player));
  game.movePlayer(3, 0);
  assert.ok(!game.insideRivalBase(game.player));

  game.elapsed = 10;
  assert.equal(game.rivalLocked, false);
  game.player = { x: base.x - 6, z: base.z };
  game.movePlayer(3, 0);
  assert.ok(game.insideRivalBase(game.player));
});

test("four rivals can each steal from the player, including in GOATED mode", () => {
  for (let i = 0; i < 4; i++) {
    const game = new Game(() => 0);
    game.reset(true);
    assert.equal(game.rivals.length, 4);
    game.tools.delete("alarm");
    const rival = game.rivals[i];
    rival.raiderPause = 0;
    rival.raiderTarget = null;
    rival.raider = slotPosition(PLAYER_BASE, 0, PLAYER_SLOTS);
    game.updateRaider(rival, 0.01);
    assert.equal(rival.raiderCarry, CREATURES[0]);
    assert.equal(game.ownOccupied, 1);
  }
});

test("rivals steal from other rivals, respect shields and deliver to their own base", () => {
  const game = new Game(() => 0);
  const [thief, victim] = game.rivals;
  thief.raiderPause = 0;
  thief.raiderTarget = victim;
  thief.raider = slotPosition(victim.base, 2);
  game.updateRaider(thief, 0.01);
  assert.equal(thief.raiderCarry, null);
  assert.equal(victim.own.length, 3);
  thief.raiderPause = 0;
  thief.raiderTarget = victim;
  game.elapsed = 10;
  game.updateRaider(thief, 0.01);
  assert.equal(thief.raiderCarry, CREATURES[2]);
  assert.equal(thief.raiderSource, victim);
  assert.equal(game.ownOccupied, 1);
  assert.equal(game.rivalOccupied(victim), 3);
  assert.equal(game.rivalOccupied(thief), 5);
  game.player = { ...thief.raider };
  game.updateRaider(thief, 0.01);
  assert.ok(thief.raiderCarry, "player touch cannot take another rival's brainrot");
  thief.raider = { ...thief.base };
  game.updateRaider(thief, 0.01);
  assert.equal(thief.raiderCarry, null);
  assert.ok(thief.own.includes(CREATURES[2]));
  assert.equal(game.rivalOccupied(victim), 2);
});

test("Reassemble returns all stolen brainrots to their owners and sends raiders home without cooldown", () => {
  const game = new Game(() => 0);
  assert.equal(game.useReassemble(), false);
  game.tools.add("reassemble");
  assert.equal(game.useReassemble(), false);
  game.reset(true);
  const [first, second, victim] = game.rivals;
  first.raiderCarry = game.own.pop();
  first.raiderSource = null;
  second.raiderCarry = victim.own.pop();
  second.raiderSource = victim;
  assert.equal(game.useReassemble(), true);
  assert.deepEqual(game.own, [CREATURES[0]]);
  assert.equal(victim.own.length, 3);
  assert.ok(game.rivals.every((rival) => !rival.raiderCarry && rival.raider.x === rival.base.x && rival.raider.z === rival.base.z));
  assert.equal(game.useReassemble(), true);
  game.reset(false);
  assert.equal(game.useReassemble(), false);
});

test("Command is exclusive to GOATED mode and grants bounded cash wishes", () => {
  const game = new Game(() => 0);
  assert.equal(game.useCommand("cash 10000"), false);
  assert.equal(game.cash, 100);
  game.tools.add("command");
  assert.equal(game.useCommand("cash 10000"), false);
  assert.equal(game.cash, 100);
  game.reset(true);
  assert.equal(game.useCommand("  CASH 10,000  "), true);
  assert.equal(game.useCommand("give me 200 cash"), true);
  assert.equal(game.cash, 1_010_200);
  for (const wish of ["cash 0", "cash 1000000001", "cash 99999999999999999999", "cash -10", "make me fly", ""]) {
    assert.equal(game.useCommand(wish), false, wish);
    assert.equal(game.cash, 1_010_200);
  }
  game.reset(false);
  assert.equal(game.tools.has("command"), false);
  assert.equal(game.useCommand("cash 1"), false);
});

test("Command grants named brainrots without exceeding reserved capacity", () => {
  const game = new Game(() => 0);
  game.reset(true);
  assert.equal(game.useCommand("brainrot mega mech"), true);
  assert.equal(game.useCommand("give me Chroma Gecko"), true);
  assert.deepEqual(game.own.slice(-2), [CREATURES[8], CREATURES[6]]);
  assert.equal(game.useCommand("brainrot unknown"), false);
  assert.match(game.message, /Unknown brainrot/);
  game.own = Array(PLAYER_SLOTS - 1).fill(CREATURES[0]);
  game.carried = CREATURES[1];
  assert.equal(game.useCommand("brainrot Godly Noodle"), false);
  assert.match(game.message, /full/);
  game.carried = null;
  game.rivals[0].raiderCarry = CREATURES[1];
  assert.equal(game.useCommand("brainrot Godly Noodle"), false);
  game.rivals[0].raiderCarry = null;
  assert.equal(game.useCommand("brainrot Godly Noodle"), true);
  assert.equal(game.own.length, PLAYER_SLOTS);
  assert.equal(game.useCommand("brainrot Mega Mech"), false);
});

test("Command grants shield, stun, teleport and recharge wishes", () => {
  const game = new Game(() => 0);
  game.reset(true);
  assert.equal(game.useCommand("shield 0"), false);
  assert.equal(game.useCommand("shield 3601"), false);
  assert.equal(game.lockRemaining, 0);
  assert.equal(game.useCommand("shield 60"), true);
  assert.equal(game.useCommand("shield 5"), true);
  assert.equal(game.lockRemaining, 60);
  assert.equal(game.useCommand("stun rivals"), true);
  assert.ok(game.rivals.every((rival) => rival.guardStun === 10 && rival.raiderStun === 10));
  game.player = { ...MARKET };
  game.carried = CREATURES[1];
  assert.equal(game.useCommand("teleport home"), true);
  assert.deepEqual(game.player, PLAYER_BASE);
  game.update(0.01);
  assert.ok(game.own.includes(CREATURES[1]));
  game.pulseCooldown = game.homeCooldown = game.cloakCooldown = game.alarmCooldown = game.lockCooldown = 20;
  assert.equal(game.useCommand("recharge tools"), true);
  assert.deepEqual([game.pulseCooldown, game.homeCooldown, game.cloakCooldown, game.alarmCooldown, game.lockCooldown], [0, 0, 0, 0, 0]);
  assert.ok(game.lockRemaining > 0);
});
