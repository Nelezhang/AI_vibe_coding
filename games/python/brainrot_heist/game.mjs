import { Game, PLAYER_BASE, PLAYER_SLOTS, SLOTS, MARKET, TOOL_SHOP, TOOLS, slotPosition } from "./engine.mjs";

const $ = (id) => document.getElementById(id);
let THREE;
try {
  THREE = await import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js");
} catch (error) {
  console.error("Could not load Three.js:", error);
  $("start").disabled = true;
  $("load-error").textContent = "Could not load Three.js. Check your internet connection and reload.";
  throw error;
}

const game = new Game();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bd9f5);
scene.fog = new THREE.Fog(0x9bd9f5, 35, 85);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 150);
camera.rotation.order = "YXZ";
scene.add(camera);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$("game").appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe4f6ff, 0x637b5a, 2.2));
const sunlight = new THREE.DirectionalLight(0xffefd4, 2.4);
sunlight.position.set(-15, 32, 14);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(1024, 1024);
sunlight.shadow.camera.left = -35;
sunlight.shadow.camera.right = 35;
sunlight.shadow.camera.top = 35;
sunlight.shadow.camera.bottom = -35;
scene.add(sunlight);

const material = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...options });
const box = (width, height, depth, color, x, y, z, options = {}) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material(color, options));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
};
const cylinder = (radius, height, color, x, y, z) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 24), material(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
};

function label(text, color = "#ffffff") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "rgba(25,33,57,0.86)";
  ctx.roundRect(4, 12, 504, 104, 22);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 40px Trebuchet MS, sans-serif";
  ctx.fillText(text, 256, 64, 470);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true }));
  sprite.scale.set(4, 1, 1);
  return sprite;
}

box(60, 0.4, 50, 0x82bd75, 0, -0.3, 0);
box(60, 0.02, 5, 0xcbb994, 0, -0.08, 0);
for (let x = -26; x <= 26; x += 8) {
  for (const z of [-22, 22]) {
    cylinder(0.35, 2, 0x926b4a, x, 1, z);
    const tree = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 8), material(0x4a9b70));
    tree.position.set(x, 3.2, z);
    tree.castShadow = true;
    scene.add(tree);
  }
}

function makeBase(base, color, title, capacity = SLOTS) {
  box(9, 0.25, 10.4, color, base.x, 0.02, base.z);
  box(8.7, 0.1, 10.1, 0xf1eddd, base.x, 0.17, base.z);
  for (const x of [-4.3, 4.3]) {
    for (const z of [-5, 5]) {
      box(0.35, 2.8, 0.35, color, base.x + x, 1.4, base.z + z);
      box(0.6, 0.3, 0.6, 0xffe6a3, base.x + x, 2.95, base.z + z);
    }
  }
  const sign = label(title);
  sign.position.set(base.x, 4.2, base.z - 5);
  scene.add(sign);
  const barrier = new THREE.Mesh(
    new THREE.BoxGeometry(9, 3, 10.4),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
  );
  barrier.position.set(base.x, 1.6, base.z);
  scene.add(barrier);
  for (let i = 0; i < capacity; i++) {
    const spot = slotPosition(base, i, capacity);
    cylinder(capacity === PLAYER_SLOTS ? 0.85 : 1, 0.24, color, spot.x, 0.25, spot.z);
    cylinder(capacity === PLAYER_SLOTS ? 0.72 : 0.85, 0.12, 0xfff9ea, spot.x, 0.43, spot.z);
  }
  return barrier;
}

const ownShield = makeBase(PLAYER_BASE, 0x56b9f1, "YOUR BASE", PLAYER_SLOTS);
const rivalColors = [0xf47d90, 0xb080ef, 0x55c99e, 0xe9aa52];
const rivalShields = game.rivals.map((rival, i) => makeBase(rival.base, rivalColors[i], rival.name.toUpperCase()));
cylinder(2.2, 0.45, 0x916ac7, MARKET.x, 0.23, MARKET.z);
cylinder(1.6, 1.2, 0x4d386b, MARKET.x, 0.9, MARKET.z);
const marketSign = label("BRAINROT MARKET", "#efd8ff");
marketSign.position.set(0, 4.4, -1.5);
scene.add(marketSign);
box(4, 0.3, 3.2, 0xe7a85a, TOOL_SHOP.x, 0.12, TOOL_SHOP.z);
box(2.8, 1.3, 1.2, 0x684d6e, TOOL_SHOP.x, 0.9, TOOL_SHOP.z);
box(3.1, 0.2, 1.5, 0xffd77d, TOOL_SHOP.x, 1.65, TOOL_SHOP.z);
const toolSign = label("TOOL SHOP · E", "#ffe29a");
toolSign.position.set(TOOL_SHOP.x, 3.2, TOOL_SHOP.z);
scene.add(toolSign);

function makeCreature(creature) {
  const group = new THREE.Group();
  const mainMaterial = material(creature.color);
  const mainGeometry = ["mega", "toaster", "glitch"].includes(creature.shape)
    ? new THREE.BoxGeometry(1.05, 1.05, 0.8)
    : creature.shape === "pizza"
      ? new THREE.ConeGeometry(0.65, 1.2, 3)
      : new THREE.SphereGeometry(0.6, 20, 14);
  const body = new THREE.Mesh(mainGeometry, mainMaterial);
  body.castShadow = true;
  if (creature.shape === "banana") body.scale.set(0.72, 1.25, 0.75);
  group.add(body);
  const eyeMaterial = material(0x202438);
  for (const x of [-0.22, 0.22]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeMaterial);
    eye.position.set(x, 0.06, 0.53);
    group.add(eye);
  }
  if (creature.rarity === "Chroma" || creature.rarity === "God" || creature.rarity === "Mega") {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.06, 8, 32),
      new THREE.MeshBasicMaterial({ color: creature.rarity === "God" ? 0xffdc62 : creature.rarity === "Mega" ? 0xff695b : 0x8cf5ff }),
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.8;
    group.add(halo);
  }
  if (creature.shape === "octopus") {
    for (const x of [-0.42, -0.14, 0.14, 0.42]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.55, 8), mainMaterial);
      leg.position.set(x, -0.5, 0);
      group.add(leg);
    }
    if (creature.shape === "glitch") {
      for (const [x, y, z, color] of [
        [-0.65, 0.35, 0, 0x00ffff],
        [0.65, -0.15, 0.1, 0xff43d9],
        [-0.3, -0.7, 0.2, 0x00ffff],
        [0.35, 0.72, -0.1, 0xff43d9],
      ]) {
        const fragment = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.32), material(color, { emissive: color, emissiveIntensity: 0.5 }));
        fragment.position.set(x, y, z);
        group.add(fragment);
      }
    }
  }
  const name = label(creature.name);
  name.position.y = 1.25;
  name.scale.set(2.5, 0.62, 1);
  group.add(name);
  return group;
}

function makeNpc(color, title) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.7, 4, 10), material(color));
  body.position.y = 1;
  body.castShadow = true;
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 10), material(0xffdbbd));
  head.position.y = 2;
  group.add(head);
  const sign = label(title);
  sign.position.y = 3;
  sign.scale.set(2.6, 0.65, 1);
  group.add(sign);
  scene.add(group);
  return group;
}

const npcs = game.rivals.map((rival, i) => ({
  guard: makeNpc(0xdc4f62, `${rival.name} guard`),
  raider: makeNpc(rivalColors[i], rival.name),
}));
const creatureLayer = new THREE.Group();
scene.add(creatureLayer);
let creatureSignature = "";
function disposeGroup(group) {
  group.traverse((object) => {
    if (object.isMesh) {
      object.geometry.dispose();
      object.material.dispose();
    } else if (object.isSprite) {
      object.material.map.dispose();
      object.material.dispose();
    }
  });
}
function refreshCreatures() {
  const signature = JSON.stringify([game.own.map((c) => c.name), game.rivals.map((r) => [r.own.map((c) => c.name), r.raiderCarry?.name]), game.offer.name, game.carried?.name]);
  if (signature === creatureSignature) return;
  creatureSignature = signature;
  while (creatureLayer.children.length) {
    const child = creatureLayer.children[0];
    creatureLayer.remove(child);
    disposeGroup(child);
  }
  for (const holder of [camera, ...npcs.map((npc) => npc.raider)]) {
    const carriedModel = holder.userData.carriedModel;
    if (carriedModel) {
      holder.remove(carriedModel);
      disposeGroup(carriedModel);
      holder.userData.carriedModel = null;
    }
  }
  const place = (creature, x, y, z) => {
    const model = makeCreature(creature);
    model.position.set(x, y, z);
    creatureLayer.add(model);
  };
  game.own.forEach((creature, i) => {
    const p = slotPosition(PLAYER_BASE, i, PLAYER_SLOTS);
    place(creature, p.x, 1.2, p.z);
  });
  game.rivals.forEach((rival) => rival.own.forEach((creature, i) => {
    const p = slotPosition(rival.base, i);
    place(creature, p.x, 1.2, p.z);
  }));
  place(game.offer, 0, 2.3, 0);
  if (game.carried) {
    const model = makeCreature(game.carried);
    model.scale.setScalar(0.45);
    model.position.set(0.55, -0.5, -1.3);
    camera.add(model);
    camera.userData.carriedModel = model;
  }
  game.rivals.forEach((rival, i) => {
    if (!rival.raiderCarry) return;
    const model = makeCreature(rival.raiderCarry);
    model.scale.setScalar(0.5);
    model.position.set(0, 2.9, 0);
    npcs[i].raider.add(model);
    npcs[i].raider.userData.carriedModel = model;
  });
}

let yaw = -Math.PI / 2;
let pitch = 0;
const keys = new Set();
const overlay = $("overlay");
const startButton = $("start");
const shop = $("tool-shop");
let shopOpen = false;
const commandPanel = $("command-panel");
let commandOpen = false;
let started = false;
let previousTime = 0;
async function captureMouse() {
  try {
    await renderer.domElement.requestPointerLock();
  } catch (error) {
    console.error("Pointer lock failed:", error);
    overlay.classList.remove("hidden");
    $("load-error").textContent = "Mouse capture was blocked. Click the button again and allow mouse control.";
  }
}
startButton.addEventListener("click", () => {
  const selectedMode = $("goated-mode").checked;
  if (game.goated !== selectedMode) {
    game.reset(selectedMode);
    yaw = -Math.PI / 2;
    pitch = 0;
  }
  void captureMouse();
});

function renderShop(message = "") {
  $("shop-cash").textContent = `$${game.cash.toLocaleString()}`;
  $("shop-message").textContent = message;
  const items = $("shop-items");
  items.replaceChildren();
  for (const tool of TOOLS) {
    const row = document.createElement("article");
    row.className = "shop-item";
    const detail = document.createElement("div");
    const heading = document.createElement("h3");
    heading.textContent = tool.name;
    const description = document.createElement("p");
    description.textContent = tool.description;
    detail.append(heading, description);
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = game.tools.has(tool.id) ? "OWNED" : `BUY · $${tool.price}`;
    button.disabled = game.tools.has(tool.id);
    button.addEventListener("click", () => {
      game.buyTool(tool.id);
      renderShop(game.message);
    });
    row.append(detail, button);
    items.append(row);
  }
}

function openShop() {
  shopOpen = true;
  renderShop();
  shop.classList.remove("hidden");
  document.exitPointerLock();
  $("close-shop").focus();
}

function closeShop(resume) {
  shopOpen = false;
  shop.classList.add("hidden");
  overlay.classList.remove("hidden");
  startButton.innerHTML = "RESUME THE HEIST <span>↗</span>";
  $("overlay-hint").textContent = "Paused · click to capture your mouse again";
  if (resume) void captureMouse();
  else startButton.focus();
}

$("close-shop").addEventListener("click", () => closeShop(true));

function openCommand() {
  commandOpen = true;
  $("command-message").textContent = "";
  $("command-input").value = "";
  commandPanel.classList.remove("hidden");
  document.exitPointerLock();
  $("command-input").focus();
}

function closeCommand(resume) {
  commandOpen = false;
  commandPanel.classList.add("hidden");
  overlay.classList.remove("hidden");
  startButton.innerHTML = "RESUME THE HEIST <span>↗</span>";
  $("overlay-hint").textContent = "Paused · click to capture your mouse again";
  if (resume) void captureMouse();
  else startButton.focus();
}

$("command-form").addEventListener("submit", (event) => {
  event.preventDefault();
  game.useCommand($("command-input").value);
  $("command-message").textContent = game.message;
});
$("close-command").addEventListener("click", () => closeCommand(true));
document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === renderer.domElement;
  overlay.classList.toggle("hidden", locked || shopOpen || commandOpen);
  keys.clear();
  previousTime = 0;
  if (locked) {
    started = true;
    $("load-error").textContent = "";
  } else if (started && !shopOpen && !commandOpen) {
    startButton.innerHTML = "RESUME THE HEIST <span>↗</span>";
    $("overlay-hint").textContent = "Paused · click to capture your mouse again";
  }
});
document.addEventListener("pointerlockerror", () => {
  $("load-error").textContent = "Mouse capture failed. Click the button to try again.";
});
document.addEventListener("mousemove", (event) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  yaw -= event.movementX * 0.0025;
  pitch = Math.max(-1.35, Math.min(1.35, pitch - event.movementY * 0.0025));
});
document.addEventListener("keydown", (event) => {
  if (commandOpen && event.key === "Escape") {
    event.preventDefault();
    closeCommand(false);
    return;
  }
  if (shopOpen && event.key === "Escape") {
    event.preventDefault();
    closeShop(false);
    return;
  }
  if (document.pointerLockElement !== renderer.domElement) return;
  const key = event.key.toLowerCase();
  if (key === "escape") {
    document.exitPointerLock();
    return;
  }
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  keys.add(key);
  if (event.repeat) return;
  if (key === "e") {
    if (game.nearToolShop) openShop();
    else game.interact();
  }
  if (key === "f") game.usePulse();
  if (key === "h") game.useHomeBeacon();
  if (key === "c") game.useCloak();
  if (key === "l") game.lockBase();
  if (key === " ") game.useSnap(yaw);
  if (key === "n") game.useReassemble();
  if (key === "q" && game.goated && game.tools.has("command")) openCommand();
  if (key === "r") {
    game.reset();
    yaw = -Math.PI / 2;
    pitch = 0;
  }
});
document.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

function updateHud() {
  $("mode-badge").hidden = !game.goated;
  $("command-control").hidden = !game.goated;
  $("cash").textContent = `$${game.cash.toLocaleString()}`;
  $("income").textContent = `+$${game.income.toLocaleString()}/s`;
  $("slots").textContent = `${game.own.length} / ${PLAYER_SLOTS}`;
  $("offer-name").textContent = game.offer.name;
  $("offer-rarity").textContent = game.offer.rarity;
  $("offer-rarity").style.color = `#${game.offer.color.toString(16).padStart(6, "0")}`;
  $("offer-price").textContent = `$${game.offer.price.toLocaleString()}`;
  $("offer-income").textContent = `+$${game.offer.income.toLocaleString()}/s`;
  $("offer-time").textContent = Math.ceil(12 - game.offerTimer);
  $("shield").textContent = game.lockRemaining ? `ACTIVE ${Math.ceil(game.lockRemaining)}s` : game.lockCooldown ? `READY IN ${Math.ceil(game.lockCooldown)}s` : "READY";
  $("boots-status").textContent = game.tools.has("boots") ? "EQUIPPED" : "NOT OWNED";
  $("pulse-status").textContent = !game.tools.has("pulse") ? "NOT OWNED" : game.pulseCooldown > 0 ? `READY IN ${Math.ceil(game.pulseCooldown)}s` : "READY";
  $("home-status").textContent = !game.tools.has("home") ? "NOT OWNED" : game.homeCooldown > 0 ? `READY IN ${Math.ceil(game.homeCooldown)}s` : "READY";
  $("cloak-status").textContent = !game.tools.has("cloak") ? "NOT OWNED" : game.cloakRemaining > 0 ? `ACTIVE ${Math.ceil(game.cloakRemaining)}s` : game.cloakCooldown > 0 ? `READY IN ${Math.ceil(game.cloakCooldown)}s` : "READY";
  $("alarm-status").textContent = !game.tools.has("alarm") ? "NOT OWNED" : game.alarmCooldown > 0 ? `READY IN ${Math.ceil(game.alarmCooldown)}s` : "READY";
  $("snap-status").textContent = game.tools.has("snap") ? "READY" : "NOT OWNED";
  $("reassemble-control").hidden = !game.goated;
  const rivalTime = game.rivalLocked ? 9 - game.elapsed % 24 : 24 - game.elapsed % 24;
  $("rival-shield").textContent = `${game.rivalLocked ? "LOCKED" : "OPEN"} ${Math.ceil(rivalTime)}s`;
  $("rival-shield").classList.toggle("locked", game.rivalLocked);
  $("message").textContent = game.messageTimer ? game.message : "";
  const nearMarket = Math.hypot(game.player.x - MARKET.x, game.player.z - MARKET.z) < 3.2;
  const nearRival = game.rivals.some((rival) => rival.own.some((_, i) => {
    const p = slotPosition(rival.base, i);
    return Math.hypot(game.player.x - p.x, game.player.z - p.z) < 2.4;
  }));
  $("prompt").textContent = game.nearToolShop ? "[E] OPEN TOOL SHOP" : game.carried ? `CARRYING ${game.carried.name.toUpperCase()} · RETURN TO BLUE BASE` : nearMarket ? "[E] BUY MARKET BRAINROT" : nearRival ? "[E] STEAL BRAINROT" : "";
}

function frame(time) {
  requestAnimationFrame(frame);
  const active = !shopOpen && !commandOpen && document.pointerLockElement === renderer.domElement;
  const dt = active && previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0;
  previousTime = active ? time : 0;
  if (dt) {
    let forward = Number(keys.has("w") || keys.has("arrowup")) - Number(keys.has("s") || keys.has("arrowdown"));
    let strafe = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
    const length = Math.hypot(forward, strafe);
    if (length) {
      forward /= length;
      strafe /= length;
      game.movePlayer(
        (-Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * game.movementSpeed * dt,
        (-Math.cos(yaw) * forward - Math.sin(yaw) * strafe) * game.movementSpeed * dt,
      );
    }
    game.update(dt);
  }
  camera.position.set(game.player.x, 1.8, game.player.z);
  camera.rotation.set(pitch, yaw, 0);
  ownShield.visible = game.lockRemaining > 0;
  rivalShields.forEach((shield) => { shield.visible = game.rivalLocked; });
  game.rivals.forEach((rival, i) => {
    npcs[i].guard.position.set(rival.guard.x, 0, rival.guard.z);
    npcs[i].raider.position.set(rival.raider.x, 0, rival.raider.z);
    npcs[i].guard.children[0].material.emissive.setHex(rival.guardStun > 0 ? 0x42caff : 0x000000);
    npcs[i].raider.children[0].material.emissive.setHex(rival.raiderStun > 0 ? 0x42caff : 0x000000);
  });
  refreshCreatures();
  updateHud();
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
