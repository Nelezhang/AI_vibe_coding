export const CREATURES = [
  { name: "Bananinja", rarity: "Common", color: 0xffd84b, price: 50, income: 3, weight: 35, shape: "banana" },
  { name: "Socktopus", rarity: "Common", color: 0xf391be, price: 65, income: 4, weight: 30, shape: "octopus" },
  { name: "Disco Pigeon", rarity: "Rare", color: 0x87cdff, price: 160, income: 10, weight: 18, shape: "bird" },
  { name: "Pizza Wizard", rarity: "Epic", color: 0xff955b, price: 350, income: 24, weight: 10, shape: "pizza" },
  { name: "Turbo Turnip", rarity: "Legendary", color: 0xc08aff, price: 850, income: 60, weight: 5, shape: "turnip" },
  { name: "Cosmic Toaster", rarity: "Mythic", color: 0x72f0d8, price: 2000, income: 150, weight: 2, shape: "toaster" },
  { name: "Chroma Gecko", rarity: "Chroma", color: 0x5de79a, price: 5000, income: 350, weight: 1, shape: "chroma" },
  { name: "Godly Noodle", rarity: "God", color: 0xffda5b, price: 15000, income: 1000, weight: 1, shape: "god" },
  { name: "Mega Mech", rarity: "Mega", color: 0xff6f5c, price: 50000, income: 3000, weight: 1, shape: "mega" },
  { name: "Glitch Gremlin", rarity: "Glitch", color: 0xac5cff, price: 100000, income: 7000, weight: 1, shape: "glitch" },
];

export const SLOTS = 6;
export const PLAYER_SLOTS = 20;
export const PLAYER_BASE = { x: -14, z: 0 };
export const RIVAL_BASES = [{ x: 14, z: -9 }, { x: 14, z: 9 }, { x: -3, z: -17 }, { x: -3, z: 17 }];
export const MARKET = { x: 0, z: 0 };
export const TOOL_SHOP = { x: -7, z: -7 };
export const TOOL_SHOP_RADIUS = 3;
export const TOOLS = [
  { id: "boots", name: "Sprint Boots", price: 180, description: "Move 50% faster for the rest of this run." },
  { id: "pulse", name: "Stun Pulse", price: 300, description: "Press F to freeze nearby guards and raiders for 4 seconds. 18-second cooldown." },
  { id: "home", name: "Home Beacon", price: 450, description: "Press H to teleport to your base, even while carrying a brainrot. 30-second cooldown." },
  { id: "cloak", name: "Sneak Cloak", price: 350, description: "Press C to hide from guards for 5 seconds. 25-second cooldown." },
  { id: "alarm", name: "Base Alarm", price: 500, description: "Automatically stuns raiders for 4 seconds when they reach your base. 20-second cooldown." },
  { id: "snap", name: "Snap", price: 250, description: "Press Space to dash forward. No cooldown." },
];
export const SPECIAL_RARITIES = new Set(["Chroma", "God", "Mega", "Glitch"]);
const regular = CREATURES.filter((c) => !SPECIAL_RARITIES.has(c.rarity));
const special = CREATURES.filter((c) => SPECIAL_RARITIES.has(c.rarity));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const withinBase = (point, base) => Math.abs(point.x - base.x) < 4.5 && Math.abs(point.z - base.z) < 5.2;
const moveToward = (point, target, step) => {
  const d = distance(point, target);
  if (!d) return;
  const ratio = Math.min(1, step / d);
  point.x += (target.x - point.x) * ratio;
  point.z += (target.z - point.z) * ratio;
};

export function slotPosition(base, index, capacity = SLOTS) {
  if (capacity === PLAYER_SLOTS) {
    return { x: base.x - 3 + (index % 4) * 2, z: base.z - 4 + Math.floor(index / 4) * 2 };
  }
  return { x: base.x + (index % 2 === 0 ? -1.8 : 1.8), z: base.z - 2.8 + Math.floor(index / 2) * 2.8 };
}

export class Game {
  constructor(random = Math.random) {
    this.random = random;
    this.reset();
  }

  reset(goated = this.goated ?? false) {
    this.goated = goated;
    this.player = { x: -7.5, z: 6 };
    this.cash = this.goated ? 1_000_000 : 100;
    this.incomeFraction = 0;
    this.own = [CREATURES[0]];
    this.rivals = RIVAL_BASES.map((base, index) => ({
      name: ["Rival Rose", "Rival Violet", "Rival Jade", "Rival Amber"][index],
      base,
      own: index === 0
        ? [CREATURES[1], CREATURES[2], CREATURES[3], CREATURES[4]]
        : [CREATURES[0], CREATURES[1], CREATURES[2]],
      guard: { x: base.x + 3, z: base.z },
      raider: { x: base.x, z: base.z },
      raiderCarry: null,
      raiderSource: null,
      raiderTarget: undefined,
      nextTarget: 0,
      raiderPause: 6 + index * 6,
      guardStun: 0,
      raiderStun: 0,
    }));
    this.carried = null;
    this.carriedFrom = null;
    this.guardDelay = 0;
    this.lockRemaining = 0;
    this.lockCooldown = 0;
    this.elapsed = 0;
    this.offerTimer = 0;
    this.regularOffers = 0;
    this.tools = new Set(this.goated ? [...TOOLS.map((tool) => tool.id), "command", "reassemble"] : []);
    this.pulseCooldown = 0;
    this.homeCooldown = 0;
    this.cloakCooldown = 0;
    this.cloakRemaining = 0;
    this.alarmCooldown = 0;
    this.rivalFightTimer = 15;
    this.offer = this.rollOffer();
    this.message = this.goated
      ? "GOATED mode! All tools unlocked. Watch out for rival raiders!"
      : "Find the market or sneak into the rival base!";
    this.messageTimer = 6;
  }

  rollOffer() {
    if (this.regularOffers === 3) {
      this.regularOffers = 0;
      return special[Math.floor(this.random() * special.length)];
    }
    this.regularOffers++;
    let roll = this.random() * regular.reduce((sum, item) => sum + item.weight, 0);
    for (const creature of regular) {
      roll -= creature.weight;
      if (roll < 0) return creature;
    }
    return regular[regular.length - 1];
  }

  get income() { return this.own.reduce((sum, item) => sum + item.income, 0); }
  get rivalLocked() { return this.elapsed % 24 < 9; }
  get ownOccupied() { return this.own.length + this.rivals.filter((rival) => rival.raiderCarry && !rival.raiderSource).length; }
  rivalOccupied(rival) {
    return rival.own.length + Number(this.carriedFrom === rival)
      + this.rivals.filter((other) => other.raiderCarry && other.raiderSource === rival).length
      + Number(Boolean(rival.raiderCarry));
  }
  get movementSpeed() { return this.tools.has("boots") ? 10.5 : 7; }
  get nearToolShop() { return distance(this.player, TOOL_SHOP) < TOOL_SHOP_RADIUS; }

  say(message) {
    this.message = message;
    this.messageTimer = 5;
  }

  useCommand(wish) {
    if (!this.goated || !this.tools.has("command")) {
      this.say("The Command tool is only available in GOATED mode.");
      return false;
    }
    const text = wish.trim().toLowerCase();
    const cash = /^(?:cash\s+\$?([\d,]+)|(?:give me|i want)\s+\$?([\d,]+)\s+(?:cash|dollars))$/.exec(text);
    if (cash) {
      const amount = Number((cash[1] ?? cash[2]).replaceAll(",", ""));
      if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000_000 || !Number.isSafeInteger(this.cash + amount)) {
        this.say("Choose a cash amount from 1 to 1,000,000,000.");
        return false;
      }
      this.cash += amount;
      this.say(`Granted: $${amount.toLocaleString()} added!`);
      return true;
    }
    const brainrot = /^(?:brainrot|give me)\s+(.+)$/.exec(text);
    if (brainrot) {
      const creature = CREATURES.find((item) => item.name.toLowerCase() === brainrot[1]);
      if (!creature) {
        this.say("Unknown brainrot. Use a name from the command list.");
        return false;
      }
      if (this.ownOccupied + (this.carried ? 1 : 0) >= PLAYER_SLOTS) {
        this.say("Your base is full, including any brainrots in transit.");
        return false;
      }
      this.own.push(creature);
      this.say(`Granted: ${creature.name} is in your base!`);
      return true;
    }
    const shield = /^shield\s+(\d+)$/.exec(text);
    if (shield) {
      const seconds = Number(shield[1]);
      if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 3600) {
        this.say("Choose a shield duration from 1 to 3600 seconds.");
        return false;
      }
      this.lockRemaining = Math.max(this.lockRemaining, seconds);
      this.say(`Granted: shield active for ${this.lockRemaining} seconds!`);
      return true;
    }
    if (text === "stun rivals") {
      for (const rival of this.rivals) {
        rival.guardStun = Math.max(rival.guardStun, 10);
        rival.raiderStun = Math.max(rival.raiderStun, 10);
      }
      this.say("Granted: all rivals stunned for 10 seconds!");
      return true;
    }
    if (text === "teleport home") {
      this.player = { ...PLAYER_BASE };
      this.say("Granted: teleported home!");
      return true;
    }
    if (text === "recharge tools") {
      this.pulseCooldown = 0;
      this.homeCooldown = 0;
      this.cloakCooldown = 0;
      this.alarmCooldown = 0;
      this.lockCooldown = 0;
      this.say("Granted: tools and shield recharged!");
      return true;
    }
    this.say("Wish not recognized. Try one of the commands listed below.");
    return false;
  }

  buyTool(id) {
    const tool = TOOLS.find((item) => item.id === id);
    if (!tool) {
      this.say("That tool is not available.");
      return false;
    }
    if (!this.nearToolShop) {
      this.say("Visit the tool shop to buy tools.");
      return false;
    }
    if (this.tools.has(id)) {
      this.say(`You already own ${tool.name}.`);
      return false;
    }
    if (this.cash < tool.price) {
      this.say(`Not enough cash: ${tool.name} costs $${tool.price}.`);
      return false;
    }
    this.cash -= tool.price;
    this.tools.add(id);
    this.say(`Bought ${tool.name}!`);
    return true;
  }

  usePulse() {
    if (!this.tools.has("pulse")) {
      this.say("Buy a Stun Pulse at the tool shop first.");
      return false;
    }
    if (this.pulseCooldown > 0) {
      this.say(`Stun Pulse recharges in ${Math.ceil(this.pulseCooldown)}s.`);
      return false;
    }
    let hit = 0;
    for (const rival of this.rivals) {
      if (distance(this.player, rival.guard) <= 5) {
        rival.guardStun = 4;
        hit++;
      }
      if (distance(this.player, rival.raider) <= 5) {
        rival.raiderStun = 4;
        hit++;
      }
    }
    this.pulseCooldown = 18;
    this.say(hit ? `Stunned ${hit} ${hit === 1 ? "rival" : "rivals"} for 4 seconds!` : "Pulse used, but no rivals were nearby.");
    return true;
  }

  useHomeBeacon() {
    if (!this.tools.has("home")) {
      this.say("Buy a Home Beacon at the tool shop first.");
      return false;
    }
    if (this.homeCooldown > 0) {
      this.say(`Home Beacon recharges in ${Math.ceil(this.homeCooldown)}s.`);
      return false;
    }
    this.player = { ...PLAYER_BASE };
    this.homeCooldown = 30;
    this.say("Home Beacon activated! Back to your base.");
    return true;
  }

  useCloak() {
    if (!this.tools.has("cloak")) {
      this.say("Buy a Sneak Cloak at the tool shop first.");
      return false;
    }
    if (this.cloakCooldown > 0) {
      this.say(`Sneak Cloak recharges in ${Math.ceil(this.cloakCooldown)}s.`);
      return false;
    }
    this.cloakRemaining = 5;
    this.cloakCooldown = 25;
    this.say("Sneak Cloak active! Guards cannot see you for 5 seconds.");
    return true;
  }

  useSnap(yaw) {
    if (!this.tools.has("snap")) {
      this.say("Buy Snap at the tool shop first.");
      return false;
    }
    this.player.x = Math.max(-28, Math.min(28, this.player.x - Math.sin(yaw) * 5));
    this.player.z = Math.max(-23, Math.min(23, this.player.z - Math.cos(yaw) * 5));
    const glitched = this.rivalLocked && this.insideRivalBase(this.player);
    this.say(glitched ? "Snap! You glitched through the rival shield!" : "Snap! Dashed forward.");
    return true;
  }

  insideRivalBase(point) {
    return this.rivals.some((rival) => withinBase(point, rival.base));
  }

  // Shielded rival bases can't be walked into, but staying inside or walking out is allowed.
  movePlayer(dx, dz) {
    const clamp = (x, z) => ({ x: Math.max(-28, Math.min(28, x)), z: Math.max(-23, Math.min(23, z)) });
    const outside = !this.insideRivalBase(this.player);
    const blocked = (point) => this.rivalLocked && outside && this.insideRivalBase(point);
    const candidates = [
      clamp(this.player.x + dx, this.player.z + dz),
      clamp(this.player.x + dx, this.player.z),
      clamp(this.player.x, this.player.z + dz),
    ];
    const next = candidates.find((point) => !blocked(point));
    if (next) this.player = next;
  }

  useReassemble() {
    if (!this.goated || !this.tools.has("reassemble")) {
      this.say("Reassemble is only available in GOATED mode.");
      return false;
    }
    let recovered = 0;
    for (const rival of this.rivals) {
      if (rival.raiderCarry) {
        (rival.raiderSource ? rival.raiderSource.own : this.own).push(rival.raiderCarry);
        rival.raiderCarry = null;
        rival.raiderSource = null;
        recovered++;
      }
      rival.raider = { ...rival.base };
      rival.raiderPause = 8;
      rival.raiderTarget = undefined;
    }
    this.say(`Reassemble! Rivals sent home; ${recovered} brainrot${recovered === 1 ? "" : "s"} returned.`);
    return true;
  }

  interact() {
    if (this.carried) {
      this.say("Bring your stolen brainrot back to the blue base!");
      return;
    }
    if (distance(this.player, MARKET) < 3.2) {
      if (this.ownOccupied >= PLAYER_SLOTS) this.say("Your base is full!");
      else if (this.cash < this.offer.price) this.say(`Not enough cash: need $${this.offer.price.toLocaleString()}.`);
      else {
        this.cash -= this.offer.price;
        this.own.push(this.offer);
        this.say(`Bought ${this.offer.name}! +$${this.offer.income}/sec.`);
        this.offer = this.rollOffer();
        this.offerTimer = 0;
      }
      return;
    }
    for (const rival of this.rivals) {
      const index = rival.own.findIndex((_, i) => distance(this.player, slotPosition(rival.base, i)) < 2.4);
      if (index < 0) continue;
      if (this.rivalLocked) this.say("Rival shield is active! Wait for it to open.");
      else if (this.ownOccupied >= PLAYER_SLOTS) this.say("Your base is full!");
      else {
        this.carried = rival.own.splice(index, 1)[0];
        this.carriedFrom = rival;
        this.guardDelay = 2;
        this.say(`Run! Carry ${this.carried.name} back to your blue base!`);
      }
      return;
    }
    this.say("Get closer to the market or a rival brainrot.");
  }

  lockBase() {
    if (this.lockCooldown > 0) this.say(`Shield recharges in ${Math.ceil(this.lockCooldown)}s.`);
    else {
      this.lockRemaining = 12;
      this.lockCooldown = 30;
      this.say("Your base shield is active for 12 seconds!");
    }
  }

  update(dt) {
    this.elapsed += dt;
    this.messageTimer = Math.max(0, this.messageTimer - dt);
    this.lockRemaining = Math.max(0, this.lockRemaining - dt);
    this.lockCooldown = Math.max(0, this.lockCooldown - dt);
    this.guardDelay = Math.max(0, this.guardDelay - dt);
    this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    this.homeCooldown = Math.max(0, this.homeCooldown - dt);
    this.cloakCooldown = Math.max(0, this.cloakCooldown - dt);
    const cloakActiveTime = Math.min(dt, this.cloakRemaining);
    this.cloakRemaining = Math.max(0, this.cloakRemaining - dt);
    this.alarmCooldown = Math.max(0, this.alarmCooldown - dt);
    this.rivalFightTimer = Math.max(0, this.rivalFightTimer - dt);
    this.offerTimer += dt;
    while (this.offerTimer >= 12) {
      this.offerTimer -= 12;
      this.offer = this.rollOffer();
    }
    this.incomeFraction += this.income * dt;
    const earned = Math.floor(this.incomeFraction);
    this.incomeFraction -= earned;
    this.cash += earned;

    if (this.carried && withinBase(this.player, PLAYER_BASE)) {
      this.own.push(this.carried);
      this.say(`Safe! ${this.carried.name} earns $${this.carried.income}/sec.`);
      this.carried = null;
      this.carriedFrom = null;
    }
    for (const rival of this.rivals) {
      const guardActiveTime = Math.max(0, dt - rival.guardStun);
      rival.guardStun = Math.max(0, rival.guardStun - dt);
      if (guardActiveTime > 0 && !this.goated && this.carried && this.carriedFrom === rival && this.guardDelay === 0) {
        const chaseTime = Math.min(guardActiveTime, dt - cloakActiveTime);
        if (chaseTime > 0) moveToward(rival.guard, this.player, 5.4 * chaseTime);
        if (chaseTime > 0 && distance(rival.guard, this.player) < 1.1) {
          rival.own.push(this.carried);
          this.say(`Caught! ${this.carried.name} went back to ${rival.name}.`);
          this.carried = null;
          this.carriedFrom = null;
        }
      } else if (guardActiveTime > 0) {
        moveToward(rival.guard, { x: rival.base.x + 3, z: rival.base.z }, 5.4 * guardActiveTime);
      }
      this.updateRaider(rival, dt);
    }
    this.resolveRivalFight();
  }

  resolveRivalFight() {
    if (this.rivalFightTimer > 0) return;
    for (let i = 0; i < this.rivals.length; i++) {
      const first = this.rivals[i];
      if (first.raiderCarry || first.raiderStun > 0) continue;
      for (const second of this.rivals.slice(i + 1)) {
        if (second.raiderCarry || second.raiderStun > 0 || distance(first.raider, second.raider) > 1.4) continue;
        first.raiderStun = second.raiderStun = 3;
        first.raiderPause = second.raiderPause = 3;
        this.rivalFightTimer = 15;
        this.say(`${first.name} and ${second.name} fought! Both are stunned for 3 seconds.`);
        return;
      }
    }
  }

  updateRaider(rival, dt) {
    if (rival.raiderCarry && !rival.raiderSource && distance(rival.raider, this.player) < 1.4) {
      this.own.push(rival.raiderCarry);
      this.say(`Recovered ${rival.raiderCarry.name} from ${rival.name}!`);
      rival.raiderCarry = null;
      rival.raiderPause = 8;
      rival.raiderTarget = undefined;
      return;
    }
    const activeTime = Math.max(0, dt - rival.raiderStun);
    rival.raiderStun = Math.max(0, rival.raiderStun - dt);
    if (activeTime === 0) return;
    if (rival.raiderCarry) {
      moveToward(rival.raider, rival.base, 4.8 * activeTime);
      if (!rival.raiderSource && distance(rival.raider, this.player) < 1.4) {
        this.own.push(rival.raiderCarry);
        this.say(`Recovered ${rival.raiderCarry.name} from ${rival.name}!`);
        rival.raiderCarry = null;
        rival.raiderPause = 8;
        rival.raiderTarget = undefined;
      } else if (withinBase(rival.raider, rival.base)) {
        rival.own.push(rival.raiderCarry);
        this.say(`${rival.name} escaped with ${rival.raiderCarry.name}!`);
        rival.raiderCarry = null;
        rival.raiderSource = null;
        rival.raiderPause = 8;
        rival.raiderTarget = undefined;
      }
    } else if (rival.raiderPause > 0) {
      rival.raiderPause = Math.max(0, rival.raiderPause - activeTime);
      moveToward(rival.raider, rival.base, 4.8 * activeTime);
    } else if (this.rivalFightTimer === 0 && this.rivals.some((other) => other !== rival && !other.raiderCarry)) {
      const opponent = this.rivals.find((other) => other !== rival && !other.raiderCarry);
      moveToward(rival.raider, opponent.raider, 4.8 * activeTime);
    } else {
      if (rival.raiderTarget === undefined) {
        const targets = [null, ...this.rivals.filter((other) => other !== rival)];
        rival.raiderTarget = targets[rival.nextTarget % targets.length];
        rival.nextTarget++;
      }
      const source = rival.raiderTarget;
      const collection = source ? source.own : this.own;
      const locked = source ? this.rivalLocked : this.lockRemaining > 0;
      if (!collection.length || locked || this.rivalOccupied(rival) >= SLOTS) {
        rival.raiderTarget = undefined;
        rival.raiderPause = 2;
        return;
      }
      const target = collection.reduce((best, creature, i) => creature.income > collection[best].income ? i : best, 0);
      const position = slotPosition(source ? source.base : PLAYER_BASE, target, source ? SLOTS : PLAYER_SLOTS);
      moveToward(rival.raider, position, 4.8 * activeTime);
      if (!source && this.tools.has("alarm") && this.alarmCooldown === 0 && withinBase(rival.raider, PLAYER_BASE)) {
        rival.raiderStun = 4;
        this.alarmCooldown = 20;
        this.say(`Base Alarm stunned ${rival.name} for 4 seconds!`);
      } else if (distance(rival.raider, position) < 0.6) {
        rival.raiderCarry = collection.splice(target, 1)[0];
        rival.raiderSource = source;
        this.say(`${rival.name} stole ${rival.raiderCarry.name} from ${source ? source.name : "you"}!${source ? "" : " Touch them to recover it!"}`);
      }
    }
  }
}
