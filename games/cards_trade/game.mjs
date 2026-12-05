import { Game, GAME_CARDS, BINDER_SLOTS, PACK_COST, RARITIES, item } from "./engine.mjs";

const $ = (id) => document.getElementById(id);
const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js");

const game = new Game();
const CREATURE_EMOJI = ["🦊", "🦉", "🐺", "🐲", "🦋", "🦀", "🦌", "🦎", "🐇", "🦇"];
const SPELL_EMOJI = { strike: "⚡", pierce: "🏹", heal: "💚", ward: "🛡️", drain: "🩸", burn: "🔥", insight: "👁️", surge: "🔋" };
const RARITY_COLOR = ["#9aa3b2", "#5fd08a", "#4aa8ff", "#b46bff", "#ffc247"];
const PAGE = 15;
const COLS = 5;

const ui = { mode: "album", page: 0, selected: null, trader: 0, take: null, give: null, pulled: [] };

// ---------- scene ----------
const stage = $("stage");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12101c);
scene.fog = new THREE.Fog(0x12101c, 18, 34);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
camera.position.set(0, 11.5, 6.5);
camera.lookAt(0, 0, 0.4);

scene.add(new THREE.HemisphereLight(0xcdd6ff, 0x2a1d3a, 1.6));
const lamp = new THREE.PointLight(0xfff0d0, 160, 40);
lamp.position.set(0, 12, 3);
scene.add(lamp);

const table = new THREE.Mesh(
  new THREE.CylinderGeometry(11, 11, 0.4, 64),
  new THREE.MeshStandardMaterial({ color: 0x1f6b4a, roughness: 0.9 }),
);
table.position.y = -0.22;
scene.add(table);
const rim = new THREE.Mesh(
  new THREE.TorusGeometry(11, 0.35, 12, 64),
  new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.6 }),
);
rim.rotation.x = Math.PI / 2;
rim.position.y = -0.05;
scene.add(rim);

const cards = new THREE.Group();
scene.add(cards);
const extras = new THREE.Group();
scene.add(extras);

function resize() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);

// ---------- card textures ----------
const textureCache = new Map();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx, text, x, y, maxWidth, lineHeight) {
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
    } else line = test;
  }
  ctx.fillText(line, x, y);
}

function makeTexture(draw) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 360;
  draw(canvas.getContext("2d"));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function faceTexture(card, badge = 0) {
  const k = `${card.key}:${badge}`;
  if (textureCache.has(k)) return textureCache.get(k);
  const tex = makeTexture((ctx) => {
    const spell = card.kind === "spell";
    const grad = ctx.createLinearGradient(0, 0, 256, 360);
    if (spell) { grad.addColorStop(0, "#2b1650"); grad.addColorStop(1, "#6a2d9c"); }
    else { grad.addColorStop(0, `hsl(${card.hue},55%,22%)`); grad.addColorStop(1, `hsl(${card.hue},60%,42%)`); }
    ctx.fillStyle = grad;
    roundRect(ctx, 0, 0, 256, 360, 20); ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = spell ? "#d9b8ff" : RARITY_COLOR[card.rarity];
    roundRect(ctx, 5, 5, 246, 350, 18); ctx.stroke();
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    roundRect(ctx, 22, 52, 212, 170, 12); ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(card.name, 128, 38);
    ctx.font = "100px serif";
    ctx.fillText(spell ? SPELL_EMOJI[card.type] : CREATURE_EMOJI[card.id % 10], 128, 160);
    ctx.font = "bold 20px sans-serif";
    ctx.fillStyle = spell ? "#e6ccff" : RARITY_COLOR[card.rarity];
    ctx.fillText(spell ? `SPELL · TIER ${card.tier}` : RARITIES[card.rarity].toUpperCase(), 128, 252);
    ctx.fillStyle = "#fff";
    ctx.font = "20px sans-serif";
    if (spell) wrap(ctx, card.text, 128, 288, 200, 24);
    else ctx.fillText(`#${String(card.id + 1).padStart(3, "0")} · $${card.value}`, 128, 295);
    if (spell) {
      ctx.fillStyle = "#ffd34d";
      ctx.beginPath(); ctx.arc(34, 34, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b1650";
      ctx.font = "bold 28px sans-serif";
      ctx.fillText(String(card.cost), 34, 44);
    }
    if (badge > 1) {
      ctx.fillStyle = "#ff5d7a";
      ctx.beginPath(); ctx.arc(224, 330, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(`x${badge}`, 224, 338);
    }
  });
  textureCache.set(k, tex);
  return tex;
}

function plainTexture(label, sub, key) {
  if (textureCache.has(key)) return textureCache.get(key);
  const tex = makeTexture((ctx) => {
    ctx.fillStyle = key === "empty" ? "rgba(255,255,255,0.08)" : "#1d2540";
    roundRect(ctx, 0, 0, 256, 360, 20); ctx.fill();
    ctx.lineWidth = 6;
    ctx.setLineDash(key === "empty" ? [14, 12] : []);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    roundRect(ctx, 6, 6, 244, 348, 18); ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = "bold 90px sans-serif";
    ctx.fillText(label, 128, 200);
    ctx.font = "20px sans-serif";
    ctx.fillText(sub, 128, 250);
  });
  textureCache.set(key, tex);
  return tex;
}

const geometry = new THREE.BoxGeometry(1.4, 2, 0.04);
const backMat = new THREE.MeshStandardMaterial({ color: 0x3a2b8f, roughness: 0.5 });
const sideMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee });

function cardMesh(texture, x, z, scale = 1, data = {}) {
  const front = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45 });
  const mesh = new THREE.Mesh(geometry, [sideMat, sideMat, sideMat, sideMat, front, backMat]);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.05, z);
  mesh.scale.setScalar(scale);
  mesh.userData = { baseY: 0.05, ...data };
  cards.add(mesh);
  return mesh;
}

// ---------- layouts ----------
function gridPos(i) {
  return [((i % COLS) - (COLS - 1) / 2) * 1.75, (Math.floor(i / COLS) - 1) * 2.35];
}

function pages() {
  return Math.ceil((ui.mode === "album" ? GAME_CARDS.length : BINDER_SLOTS) / PAGE);
}

function layoutAlbum() {
  GAME_CARDS.slice(ui.page * PAGE, ui.page * PAGE + PAGE).forEach((card, i) => {
    const [x, z] = gridPos(i);
    const n = game.count(card.key);
    const tex = n ? faceTexture(card, n) : plainTexture("?", `#${String(card.id + 1).padStart(3, "0")}`, `locked${card.id}`);
    cardMesh(tex, x, z, 1, { key: n ? card.key : null });
  });
}

function layoutBinder() {
  const list = game.binderItems();
  const start = ui.page * PAGE;
  for (let i = 0; i < PAGE && start + i < BINDER_SLOTS; i++) {
    const [x, z] = gridPos(i);
    const card = list[start + i];
    cardMesh(card ? faceTexture(card) : plainTexture("", "", "empty"), x, z, 1, { key: card?.key ?? null });
  }
}

function layoutShop() {
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.5, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xff7a2f, metalness: 0.4, roughness: 0.3, emissive: 0x3a1200 }),
  );
  pack.position.set(0, 0.5, -2.2);
  pack.userData = { pack: true, spin: true };
  extras.add(pack);
  ui.pulled.forEach((card, i) => {
    cardMesh(faceTexture(card), (i - (ui.pulled.length - 1) / 2) * 1.7, 1.8, 1, { key: card.key });
  });
}

function layoutTrade() {
  game.traders[ui.trader].stock.forEach((key, i) => {
    const x = ((i % 4) - 1.5) * 1.75;
    const z = Math.floor(i / 4) * 2.4 - 1.4;
    cardMesh(faceTexture(item(key)), x, z, 1, { key, take: true });
  });
}

function layoutDuel() {
  const d = game.duel;
  if (!d) return;
  const orb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.1, 1),
    new THREE.MeshStandardMaterial({ color: d.winner === "player" ? 0x555555 : 0xff4d6d, emissive: 0x330011, flatShading: true }),
  );
  orb.position.set(0, 1.6, -3.2);
  orb.userData = { spin: true };
  extras.add(orb);
  d.player.hand.forEach((key, i) => {
    const x = (i - (d.player.hand.length - 1) / 2) * 1.55;
    const mesh = cardMesh(faceTexture(item(key)), x, 2.7, 0.95, { key, handIndex: i });
    if (!d.canPlay(i)) mesh.material[4].color.setScalar(0.45);
  });
}

function layout() {
  cards.clear();
  extras.clear();
  ({ album: layoutAlbum, binder: layoutBinder, shop: layoutShop, trade: layoutTrade, duel: layoutDuel })[ui.mode]();
}

// ---------- side panel ----------
function cardChip(card) {
  const icon = card.kind === "spell" ? SPELL_EMOJI[card.type] : CREATURE_EMOJI[card.id % 10];
  return `<span class="chip r${card.kind === "spell" ? "s" : card.rarity}">${icon} ${card.name} <em>$${card.value}</em></span>`;
}

function details(key) {
  if (!key) return `<p class="hint">Click a card to inspect it.</p>`;
  const c = item(key);
  const kind = c.kind === "spell" ? `Spell · cost ${c.cost} · ${c.text}` : `${RARITIES[c.rarity]} · worth $${c.value}`;
  return `<div class="detail">${cardChip(c)}<p>${kind}</p></div>`;
}

function bar(label, v, max, cls) {
  return `<div class="bar ${cls}"><span style="width:${Math.max(0, (v / max) * 100)}%"></span><b>${label} ${v}/${max}</b></div>`;
}

function duelPanel() {
  const d = game.duel;
  if (!d) {
    return `<p>Duel a rival using the spell cards in your binder (${game.spellCount} spells). Beat them to level up and restock traders.</p>
      <div class="pager"><button data-a="lvl-">−</button><span>Rival level ${game.duelLevel}</span><button data-a="lvl+">+</button></div>
      <button data-a="duel" class="big">Start Duel</button>`;
  }
  let html = bar("Rival", d.enemy.hp, d.enemy.maxHp, "enemy");
  html += `<p class="sub">Shield ${d.enemy.shield} · Burn ${d.enemy.burn}</p>`;
  html += bar("You", d.player.hp, d.player.maxHp, "me");
  html += `<p class="sub">Shield ${d.player.shield} · Burn ${d.player.burn} · Energy <b>${d.player.energy}</b> · Deck ${d.player.deck.length}</p>`;
  if (d.winner) {
    html += `<p class="${d.winner === "player" ? "win" : "lose"}">${d.winner === "player" ? "Victory!" : "Defeated."}</p>`;
    html += `<button data-a="claim" class="big">Collect $${d.reward}</button>`;
  } else {
    html += `<p>Click a card in your hand to cast it.</p><button data-a="end" class="big">End Turn</button>`;
  }
  return html + `<ul class="log">${d.log.map((l) => `<li>${l}</li>`).join("")}</ul>`;
}

function panel() {
  const m = ui.mode;
  let html = (m === "album" || m === "binder")
    ? `<div class="pager"><button data-a="prev">◀</button><span>Page ${ui.page + 1} / ${pages()}</span><button data-a="next">▶</button></div>` : "";
  if (m === "album") {
    html += `<p>Album: <b>${game.albumSize}/100</b> collected. First copies live here; duplicates go to the binder.</p>${details(ui.selected)}`;
  } else if (m === "binder") {
    html += `<p>Binder: <b>${game.binderUsed}/${BINDER_SLOTS}</b> slots used. Spells and duplicates live here.</p>${details(ui.selected)}`;
    if (ui.selected && game.inBinder(ui.selected)) html += `<button data-a="sell">Sell for $${game.sellValue(ui.selected)}</button>`;
  } else if (m === "shop") {
    html += `<p>A pack has 5 cards (cards or spells) and needs 5 free binder slots.</p><button data-a="pack" class="big">Open Pack · $${PACK_COST}</button>`;
    if (ui.pulled.length) html += `<div class="chips">${ui.pulled.map(cardChip).join("")}</div>`;
  } else if (m === "trade") {
    html += `<div class="tabs sub">${game.traders.map((t, i) => `<button data-a="trader" data-i="${i}" class="${i === ui.trader ? "on" : ""}">${t.name}</button>`).join("")}</div>`;
    html += `<p>Click a card on the table to ask for it. Offer a binder card worth at least as much.</p>`;
    html += `<p>You want: ${ui.take ? cardChip(item(ui.take)) : "<i>nothing yet</i>"}</p>`;
    html += `<p>You give: ${ui.give ? cardChip(item(ui.give)) : "<i>pick below</i>"}</p><div class="chips scroll">`;
    html += game.binderItems().map((c) => `<button class="mini ${c.key === ui.give ? "on" : ""}" data-a="give" data-k="${c.key}">${cardChip(c)}</button>`).join("") || "<i>Binder is empty.</i>";
    html += `</div><button data-a="trade" class="big" ${ui.take && ui.give ? "" : "disabled"}>Trade</button>`;
  } else {
    html += duelPanel();
  }
  $("panel").innerHTML = html;
}

function hud() {
  $("coins").textContent = `$${game.coins}`;
  $("album").textContent = `${game.albumSize}/100`;
  $("binder").textContent = `${game.binderUsed}/${BINDER_SLOTS}`;
  $("message").textContent = game.message;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.mode === ui.mode));
}

function refresh() {
  if (ui.give && !game.inBinder(ui.give)) ui.give = null;
  layout();
  panel();
  hud();
}

// ---------- actions ----------
$("tabs").addEventListener("click", (e) => {
  const mode = e.target.dataset?.mode;
  if (!mode) return;
  Object.assign(ui, { mode, page: 0, selected: null, take: null, give: null });
  refresh();
});

$("panel").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn || btn.disabled) return;
  const a = btn.dataset.a;
  if (a === "prev") ui.page = (ui.page + pages() - 1) % pages();
  else if (a === "next") ui.page = (ui.page + 1) % pages();
  else if (a === "sell") { if (game.sell(ui.selected)) ui.selected = null; }
  else if (a === "pack") { const p = game.openPack(); if (p) ui.pulled = p; }
  else if (a === "trader") { ui.trader = Number(btn.dataset.i); ui.take = null; }
  else if (a === "give") ui.give = btn.dataset.k;
  else if (a === "trade") { if (game.trade(ui.trader, ui.give, ui.take)) { ui.take = null; ui.give = null; } }
  else if (a === "lvl-") game.duelLevel = Math.max(1, game.duelLevel - 1);
  else if (a === "lvl+") game.duelLevel = Math.min(5, game.duelLevel + 1);
  else if (a === "duel") game.startDuel();
  else if (a === "end") game.duel.endTurn();
  else if (a === "claim") { game.claimDuel(); game.duel = null; }
  refresh();
});

// ---------- picking ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovered = null;

function pick(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects([...cards.children, ...extras.children], false)[0]?.object ?? null;
}

renderer.domElement.addEventListener("pointermove", (e) => {
  hovered = pick(e);
  renderer.domElement.style.cursor = hovered?.userData.key || hovered?.userData.pack ? "pointer" : "default";
});

renderer.domElement.addEventListener("click", (e) => {
  const hit = pick(e);
  if (!hit) return;
  const d = hit.userData;
  if (d.pack) { const p = game.openPack(); if (p) ui.pulled = p; }
  else if (ui.mode === "duel" && d.handIndex !== undefined) game.duel.play(d.handIndex);
  else if (ui.mode === "trade" && d.take) ui.take = d.key;
  else if (d.key) ui.selected = d.key;
  refresh();
});

// ---------- loop ----------
resize();
refresh();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  for (const mesh of cards.children) {
    const { key, baseY, take } = mesh.userData;
    const lifted = (mesh === hovered && key) ? 0.6 : 0;
    const chosen = key && (key === ui.selected || (take && key === ui.take)) ? 0.35 : 0;
    mesh.position.y += (baseY + lifted + chosen - mesh.position.y) * 0.2;
  }
  for (const obj of extras.children) {
    if (obj.userData.spin) {
      obj.rotation.y = t * 0.8;
      obj.position.y = (obj.userData.pack ? 0.5 : 1.6) + Math.sin(t * 2) * 0.12;
    }
  }
  renderer.render(scene, camera);
});

window.__cards = { game, ui, refresh };
