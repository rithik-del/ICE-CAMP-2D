"use strict";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");
const scene = { width: 1280, height: 720, lastFrame: 0, time: 0 };
const ui = {
  layer: document.querySelector("#menu-layer"),
  hud: document.querySelector("#game-hud"),
  screens: {
    title: document.querySelector("#title-screen"),
    levels: document.querySelector("#levels-screen"),
    instructions: document.querySelector("#instructions-screen"),
    tutorial: document.querySelector("#tutorial-screen"),
    pause: document.querySelector("#pause-screen"),
    result: document.querySelector("#result-screen")
  }
};
const routes = [
  { name: "SURVIVAL TRAINING", duration: 300 },
  { name: "FROZEN HAZARDS", duration: 240 }
];
const hud = {
  route: document.querySelector("#route-label"),
  objective: document.querySelector("#objective-label"),
  hint: document.querySelector("#objective-hint"),
  timer: document.querySelector("#timer-label"),
  weather: document.querySelector("#weather-label"),
  temperature: document.querySelector("#temperature-label"),
  temperatureStatus: document.querySelector("#temperature-status"),
  temperatureMeter: document.querySelector("#temperature-meter"),
  heat: document.querySelector("#heat-label"),
  heatMeter: document.querySelector("#heat-meter"),
  health: document.querySelector("#health-label"),
  wood: document.querySelector("#wood-count"),
  food: document.querySelector("#food-count"),
  medical: document.querySelector("#medical-count")
};
const state = {
  screen: "title",
  soundEnabled: true,
  selectedLevel: 0,
  remainingTime: routes[0].duration,
  bodyTemperature: 36.5,
  heatLevel: 72,
  health: 100,
  inventory: { wood: 0, food: 0, medical: 0 },
  foundSupplies: { wood: 0, food: 0, medical: 0 },
  consumedSupplies: { food: 0, medical: 0 },
  resourceWaste: 0,
  collectionEffect: null,
  safeTemperatureTime: 0,
  survivalTime: 0,
  tutorialIndex: 0,
  nearHeatSource: false,
  inWind: false,
  feedback: "",
  feedbackUntil: 0,
  hazardWarning: "",
  weather: { wind: 0.5, snowfall: 1, temperatureOffset: 0, phase: 0 },
  progress: { level1Completed: false, level2Completed: false }
};
const player = { x: 640, y: 450, radius: 13, speed: 205, directionX: 0, directionY: 1, walkTime: 0, target: null, velocityX: 0, velocityY: 0, onIce: false };
const campfire = { x: 640, y: 520, warmthRadius: 142, interactionRadius: 112, active: true };
const heatSources = [
  { x: 640, y: 520, radius: 142, active: true, type: "main" },
  { x: 230, y: 620, radius: 85, active: true, type: "shelter" },
  { x: 1050, y: 470, radius: 82, active: true, type: "flare" }
];
const hazards = [
  { type: "ice", x: 460, y: 565, radiusX: 58, radiusY: 28, label: "THIN ICE" },
  { type: "ice", x: 990, y: 535, radiusX: 52, radiusY: 23, label: "THIN ICE" },
  { type: "wind", x: 155, y: 620, radiusX: 82, radiusY: 46, label: "WIND CUT" },
  { type: "wind", x: 1120, y: 610, radiusX: 86, radiusY: 50, label: "WIND CUT" }
];
hazards.forEach((hazard) => {
  hazard.baseX = hazard.x;
  hazard.baseY = hazard.y;
  hazard.baseRadiusX = hazard.radiusX;
  hazard.baseRadiusY = hazard.radiusY;
});
const supplies = [
  { type: "wood", x: 360, y: 455 },
  { type: "wood", x: 915, y: 590 },
  { type: "wood", x: 1015, y: 455 },
  { type: "wood", x: 295, y: 575 },
  { type: "food", x: 865, y: 445 },
  { type: "food", x: 360, y: 625 },
  { type: "food", x: 535, y: 610 },
  { type: "medical", x: 785, y: 620 },
  { type: "medical", x: 895, y: 490 },
  { type: "wood", x: 180, y: 470 },
  { type: "food", x: 1125, y: 590 },
  { type: "medical", x: 555, y: 655 }
];
supplies.forEach((item) => {
  item.baseX = item.x;
  item.baseY = item.y;
});
const supplyTargets = { wood: 3, food: 2, medical: 1 };
const supplyNames = { wood: "firewood", food: "rations", medical: "medical kit" };
const levelData = [
  { targets: { wood: 3, food: 2, medical: 1 }, safeSeconds: 45, coldLimit: 32, warmthRadius: 142, hazardMultiplier: 1, fireDecay: 0.18 },
  { targets: { wood: 4, food: 3, medical: 2 }, safeSeconds: 60, coldLimit: 33, warmthRadius: 128, hazardMultiplier: 1.35, fireDecay: 0.26 }
];
const tutorialSteps = [
  { title: "Move through camp.", copy: "Use WASD or the arrow keys. Click a point on the snow to move there automatically." },
  { title: "Watch your temperature.", copy: "Stay above 32 C. Cold zones drain heat and health; the blue meter is your body temperature." },
  { title: "Collect camp supplies.", copy: "Walk close to a supply crate, then press E. The inventory in the lower-right updates immediately." },
  { title: "Reach the campfire.", copy: "Fire restores body temperature. Press E near the fire and use firewood to keep it burning." },
  { title: "Complete the objectives.", copy: "Collect 3 firewood, 2 rations, and 1 medical kit, then return to the fire with safe temperature." }
];
const keys = new Set();
const cabinBounds = [
  { x: 148, y: 325, width: 178, height: 83 },
  { x: 1055, y: 360, width: 130, height: 59 }
];
let audioContext = null;
const snow = Array.from({ length: 125 }, (_, index) => ({
  x: (index * 197 + 31) % scene.width,
  y: (index * 113 + 17) % scene.height,
  radius: 0.8 + (index % 4) * 0.45,
  speed: 18 + (index % 7) * 6,
  drift: (index % 5 - 2) * 5
}));

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
  context.setTransform(canvas.width / scene.width, 0, 0, canvas.height / scene.height, 0, 0);
}

function checkExpeditionProgress() {
  if (state.screen !== "playing") return;
  const targets = levelData[state.selectedLevel].targets;
  const suppliesSecured = Object.keys(targets).every((type) => state.foundSupplies[type] >= targets[type]);
  const nearMainFire = Math.hypot(player.x - campfire.x, player.y - campfire.y) <= campfire.warmthRadius;
  const nearLevel2Heat = state.selectedLevel === 1 && heatSources.slice(1).some((source) =>
    source.active && Math.hypot(player.x - source.x, player.y - source.y) <= source.radius
  );
  const returnedToFire = nearMainFire || nearLevel2Heat;
  const safeRequirement = levelData[state.selectedLevel].safeSeconds;
  const safeForRequiredTime = state.safeTemperatureTime >= safeRequirement;
  if (suppliesSecured && returnedToFire && campfire.active && safeForRequiredTime) {
    finishExpedition("won", "You brought the essential supplies home and kept the campfire burning.");
  }
}

function drawFrame(timestamp) {
  const delta = Math.min((timestamp - scene.lastFrame) / 1000 || 0, 0.05);
  scene.lastFrame = timestamp;
  scene.time += delta;
  updateWeather(delta);
  updateDynamicHazards();
  updateSurvivalClock(delta);
  updatePlayer(delta);
  checkExpeditionProgress();
  updateHUD();
  drawEnvironment();
  drawPlayer();
  drawInteractionPrompt();
  drawCollectionEffect();
  drawSnow(delta);
  drawColdVignette();
  requestAnimationFrame(drawFrame);
}

function updateSurvivalClock(delta) {
  if (state.screen !== "playing") return;
  state.remainingTime = Math.max(0, state.remainingTime - delta);
  state.survivalTime += delta;
  if (campfire.active) {
    state.heatLevel = Math.max(0, state.heatLevel - delta * levelData[state.selectedLevel].fireDecay);
    if (state.heatLevel === 0) campfire.active = false;
  }
  const fireDistance = Math.hypot(player.x - campfire.x, player.y - campfire.y);
  const secondaryHeat = state.selectedLevel === 1 && heatSources.slice(1).some((source) =>
    source.active && Math.hypot(player.x - source.x, player.y - source.y) <= source.radius
  );
  state.nearHeatSource = (campfire.active && fireDistance <= campfire.warmthRadius) || secondaryHeat;
  if (state.nearHeatSource) {
    const recovery = state.selectedLevel === 1 ? 0.095 : 0.075;
    state.bodyTemperature = Math.min(37, state.bodyTemperature + delta * recovery);
  } else {
    const weatherLoss = state.selectedLevel === 1 ? state.weather.temperatureOffset : 0;
    state.bodyTemperature = Math.max(25, state.bodyTemperature - delta * (
      (state.inWind ? 0.12 : 0.045) * state.weather.wind + Math.abs(weatherLoss)
    ));
  }
  if (state.bodyTemperature >= 34.5 && state.nearHeatSource) {
    state.safeTemperatureTime = Math.min(levelData[state.selectedLevel].safeSeconds, state.safeTemperatureTime + delta);
  } else {
    state.safeTemperatureTime = Math.max(0, state.safeTemperatureTime - delta * 0.35);
  }
  if (state.bodyTemperature < levelData[state.selectedLevel].coldLimit) {
    state.health = Math.max(0, state.health - delta * 0.9);
  }
  if (state.inWind && state.selectedLevel >= 1) {
    state.health = Math.max(0, state.health - delta * (0.65 * levelData[state.selectedLevel].hazardMultiplier));
  }
  if (state.health === 0 || state.bodyTemperature <= 25) {
    finishExpedition("lost", "The cold became too much before you could secure the camp.");
    return;
  }
  if (state.remainingTime === 0) {
    finishExpedition("lost", state.selectedLevel === 1
      ? "Frozen Hazards overwhelmed you before all objectives were secured."
      : "The storm closed in before the camp was ready.");
  }
}

function updateHUD() {
  const minutes = Math.floor(state.remainingTime / 60);
  const seconds = Math.floor(state.remainingTime % 60);
  const collected = Object.values(state.foundSupplies).reduce((total, count) => total + count, 0);
  const targets = levelData[state.selectedLevel].targets;
  const needed = Object.keys(supplyTargets)
    .filter((type) => state.foundSupplies[type] < targets[type])
    .map((type) => `${targets[type] - state.foundSupplies[type]} ${type}`);
  const suppliesSecured = needed.length === 0;
  const neededCount = Object.values(targets).reduce((total, count) => total + count, 0);
  hud.route.textContent = `FIELD NOTE / ${routes[state.selectedLevel].name}`;
  if (suppliesSecured) {
    const safeSeconds = levelData[state.selectedLevel].safeSeconds;
    hud.objective.textContent = `Remain safe by the fire (${Math.floor(state.safeTemperatureTime)}/${safeSeconds}s)`;
  } else {
    hud.objective.textContent = `Find ${needed.join(", ")} (${Math.min(neededCount, collected)}/${neededCount})`;
  }
  if (scene.time > state.feedbackUntil) state.feedback = "";
  const nearbySupply = findNearbySupply();
  const hazardHint = state.hazardWarning
    || (state.inWind ? "Cutting wind. Move out of the gust." : player.onIce ? "Slippery ice. Ease your steps." : state.nearHeatSource ? "The fire is warming you." : campfire.active ? "Return to the fire when cold." : "The fire is out. Find wood to relight it.");
  hud.hint.textContent = state.feedback || (nearbySupply ? `Press E to collect ${supplyNames[nearbySupply.type]}.` : hazardHint);
  hud.timer.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  const weatherName = state.weather.wind >= 0.95 ? "FREEZING GALES" : state.weather.wind >= 0.65 ? "STRONG WIND" : "LIGHT SNOW";
  hud.weather.textContent = `WEATHER / ${weatherName}`;
  hud.temperature.textContent = `${state.bodyTemperature.toFixed(1)} C`;
  hud.temperatureMeter.style.width = `${Math.max(0, Math.min(100, (state.bodyTemperature - 25) / 12 * 100))}%`;
  hud.temperatureStatus.textContent = state.bodyTemperature <= 32 ? "DANGER" : state.bodyTemperature <= 34 ? "COLD" : "STABLE";
  hud.heat.textContent = `${Math.round(state.heatLevel)}%`;
  hud.heatMeter.style.width = `${Math.max(0, Math.min(100, state.heatLevel))}%`;
  hud.health.textContent = `HEALTH ${Math.round(state.health)}%`;
  hud.wood.textContent = state.inventory.wood;
  hud.food.textContent = state.inventory.food;
  hud.medical.textContent = state.inventory.medical;
}

function drawEnvironment() {
  const sky = context.createLinearGradient(0, 0, 0, scene.height);
  sky.addColorStop(0, "#7299aa");
  sky.addColorStop(0.47, "#b8d5dc");
  sky.addColorStop(1, "#e5f2f2");
  context.fillStyle = sky;
  context.fillRect(0, 0, scene.width, scene.height);
  if (state.selectedLevel >= 1) {
    context.fillStyle = state.selectedLevel === 1 ? "rgba(58, 123, 155, 0.12)" : "rgba(37, 82, 125, 0.22)";
    context.fillRect(0, 0, scene.width, scene.height);
    context.save();
    context.globalAlpha = Math.min(0.25, state.weather.wind * 0.16);
    context.strokeStyle = "#d9f3f7";
    context.lineWidth = 2;
    for (let streak = 0; streak < 8; streak += 1) {
      const y = 390 + streak * 38;
      const x = ((scene.time * 90 * state.weather.wind + streak * 190) % 1500) - 220;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + 75 + state.weather.wind * 55, y - 7);
      context.stroke();
    }
    context.restore();
  }

  context.fillStyle = "rgba(229, 244, 246, 0.68)";
  context.beginPath();
  context.moveTo(0, 358);
  context.lineTo(180, 218);
  context.lineTo(322, 342);
  context.lineTo(493, 184);
  context.lineTo(717, 360);
  context.lineTo(927, 228);
  context.lineTo(1110, 350);
  context.lineTo(1280, 232);
  context.lineTo(1280, 498);
  context.lineTo(0, 498);
  context.closePath();
  context.fill();

  const ice = context.createLinearGradient(0, 360, 0, scene.height);
  ice.addColorStop(0, "#e4f2f1");
  ice.addColorStop(1, "#b9d9df");
  context.fillStyle = ice;
  context.fillRect(0, 360, scene.width, 360);

  context.fillStyle = "rgba(255, 255, 255, 0.38)";
  context.beginPath();
  context.ellipse(630, 448, 560, 192, 0, 0, Math.PI * 2);
  context.fill();

  drawHazards();
  drawCabin(134, 282, 1);
  drawCabin(1045, 328, 0.72);
  drawIceRidge(410, 486, 250, 58);
  drawIceRidge(818, 545, 330, 75);
  drawIceRidge(65, 607, 300, 58);
  drawCampfire();
  drawHeatSources();
  supplies.forEach(drawSupply);
}

function drawHazards() {
  hazards.forEach((hazard, index) => {
    context.save();
    context.translate(hazard.x, hazard.y);
    context.scale(hazard.radiusX, hazard.radiusY);
    context.fillStyle = hazard.type === "ice" ? "rgba(77, 156, 190, 0.3)" : "rgba(153, 211, 224, 0.15)";
    context.beginPath();
    context.ellipse(0, 0, 1, 1, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = hazard.type === "ice" ? "rgba(240, 251, 255, 0.72)" : "rgba(222, 245, 249, 0.42)";
    context.lineWidth = 2 / hazard.radiusX;
    context.setLineDash(hazard.type === "ice" ? [] : [0.06, 0.05]);
    context.stroke();
    if (hazard.type === "ice") {
      context.strokeStyle = "rgba(243, 252, 255, 0.72)";
      context.lineWidth = 1.6 / hazard.radiusX;
      context.beginPath();
      context.moveTo(-0.4, -0.15);
      context.lineTo(-0.08, 0.02);
      context.lineTo(0.13, -0.28);
      context.moveTo(-0.08, 0.02);
      context.lineTo(0.22, 0.22);
      context.stroke();
    } else {
      for (let gust = 0; gust < 3; gust += 1) {
        const offset = Math.sin(scene.time * 2.4 + index + gust) * 0.25;
        context.beginPath();
        context.moveTo(-0.62, -0.4 + gust * 0.35);
        context.quadraticCurveTo(offset, -0.44 + gust * 0.35, 0.6, -0.4 + gust * 0.35);
        context.stroke();
      }
    }
    context.restore();
    context.fillStyle = "rgba(64, 112, 132, 0.7)";
    context.font = "8px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(hazard.label, hazard.x, hazard.y + hazard.radiusY + 13);
    context.textAlign = "start";
  });
}

function updateWeather(delta) {
  if (state.screen !== "playing") return;
  state.weather.phase += delta;
  const cycle = (state.weather.phase % 90) / 90;
  if (state.selectedLevel === 1) {
    state.weather.wind = 0.45 + (Math.sin(cycle * Math.PI * 2) + 1) * 0.38;
    state.weather.snowfall = 0.7 + (Math.cos(cycle * Math.PI * 2) + 1) * 0.45;
  } else {
    state.weather.wind = 0.35;
    state.weather.snowfall = 0.75;
  }
  state.weather.temperatureOffset = state.selectedLevel === 1
    ? -(state.weather.wind * 0.024 + state.weather.snowfall * 0.008)
    : 0;
}

function isInsideHazard(x, y, type) {
  return hazards.some((hazard) => {
    if (type && hazard.type !== type) return false;
    const horizontal = (x - hazard.x) / hazard.radiusX;
    const vertical = (y - hazard.y) / hazard.radiusY;
    return horizontal * horizontal + vertical * vertical <= 1;
  });
}

function updateDynamicHazards() {
  const multiplier = levelData[state.selectedLevel].hazardMultiplier;
  hazards.forEach((hazard, index) => {
    if (state.selectedLevel === 0) {
      hazard.x = hazard.baseX;
      hazard.y = hazard.baseY;
      hazard.radiusX = hazard.baseRadiusX;
      hazard.radiusY = hazard.baseRadiusY;
      return;
    }
    if (hazard.type === "wind") {
      const drift = Math.sin(scene.time * (0.62 + index * 0.05) + index * 1.7) * 52 * multiplier;
      hazard.x = hazard.baseX + drift;
      hazard.y = hazard.baseY + Math.cos(scene.time * 0.48 + index) * 18;
    } else {
      hazard.x = hazard.baseX + Math.sin(scene.time * 0.38 + index) * 34 * multiplier;
      hazard.y = hazard.baseY + Math.cos(scene.time * 0.31 + index) * 10;
    }
    hazard.radiusX = hazard.baseRadiusX * (hazard.type === "wind" ? multiplier : 1 + (multiplier - 1) * 0.35);
    hazard.radiusY = hazard.baseRadiusY * (1 + (multiplier - 1) * 0.25);
  });
  const danger = hazards.find((hazard) => {
    const distanceX = (player.x - hazard.x) / (hazard.radiusX + 55);
    const distanceY = (player.y - hazard.y) / (hazard.radiusY + 55);
    return distanceX * distanceX + distanceY * distanceY < 1;
  });
  state.hazardWarning = danger ? `WARNING / ${danger.label} ZONE MOVING` : "";
}

function drawSupply(item) {
  if (item.collected) return;
  const pulse = Math.sin(scene.time * 3 + item.x) * 1.5;
  const colors = { wood: "#bc8151", food: "#8baa72", medical: "#a891c9" };
  context.fillStyle = "rgba(54, 91, 103, 0.18)";
  context.beginPath();
  context.ellipse(item.x, item.y + 5, 17, 7, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgba(255, 255, 255, 0.6)";
  context.beginPath();
  context.arc(item.x, item.y - 7, 17 + pulse, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = colors[item.type];
  context.beginPath();
  context.roundRect(item.x - 12, item.y - 17, 24, 21, 4);
  context.fill();
  context.fillStyle = "#f4f4e9";
  context.font = "bold 9px Consolas, monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(item.type === "medical" ? "+" : item.type === "wood" ? "W" : "F", item.x, item.y - 6);
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
}

function drawInteractionPrompt() {
  if (state.screen !== "playing") return;
  const supply = findNearbySupply();
  const target = supply || (Math.hypot(player.x - campfire.x, player.y - campfire.y) <= campfire.interactionRadius ? campfire : null);
  if (!target) return;
  const x = target.x;
  const y = target.y - (supply ? 31 : 50);
  context.fillStyle = "rgba(12, 34, 46, 0.86)";
  context.beginPath();
  context.roundRect(x - 43, y - 11, 86, 21, 5);
  context.fill();
  context.fillStyle = "#f3d09a";
  context.font = "9px Consolas, monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(supply ? "E  COLLECT" : "E  STOKE FIRE", x, y);
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
}

function drawCampfire() {
  const flicker = Math.sin(scene.time * 12) * 2.5;
  const glow = context.createRadialGradient(campfire.x, campfire.y - 17, 7, campfire.x, campfire.y - 17, 120);
  glow.addColorStop(0, campfire.active ? "rgba(255, 176, 76, 0.42)" : "rgba(255, 176, 76, 0.05)");
  glow.addColorStop(1, "rgba(255, 176, 76, 0)");
  context.fillStyle = glow;
  context.fillRect(campfire.x - 125, campfire.y - 142, 250, 250);
  context.fillStyle = "#71838a";
  for (let index = 0; index < 8; index += 1) {
    const angle = index * Math.PI / 4;
    context.beginPath();
    context.ellipse(campfire.x + Math.cos(angle) * 27, campfire.y + Math.sin(angle) * 12, 8, 5, angle, 0, Math.PI * 2);
    context.fill();
  }
  context.strokeStyle = "#695448";
  context.lineWidth = 9;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(campfire.x - 20, campfire.y - 8);
  context.lineTo(campfire.x + 19, campfire.y + 7);
  context.moveTo(campfire.x + 19, campfire.y - 8);
  context.lineTo(campfire.x - 18, campfire.y + 7);
  context.stroke();
  if (campfire.active) {
    context.fillStyle = "rgba(255, 140, 62, 0.28)";
    context.beginPath();
    context.ellipse(campfire.x, campfire.y - 24, 21 + flicker, 11, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ed8d49";
    context.beginPath();
    context.moveTo(campfire.x - 14, campfire.y - 8);
    context.quadraticCurveTo(campfire.x - 19, campfire.y - 34 - flicker, campfire.x - 3, campfire.y - 42 - flicker);
    context.quadraticCurveTo(campfire.x - 3, campfire.y - 27, campfire.x + 5, campfire.y - 23);
    context.quadraticCurveTo(campfire.x + 12, campfire.y - 47 + flicker, campfire.x + 18, campfire.y - 31);
    context.quadraticCurveTo(campfire.x + 23, campfire.y - 13, campfire.x + 13, campfire.y - 8);
    context.closePath();
    context.fill();
    context.fillStyle = "#ffd17c";
    context.beginPath();
    context.moveTo(campfire.x - 6, campfire.y - 8);
    context.quadraticCurveTo(campfire.x - 7, campfire.y - 27, campfire.x + 2, campfire.y - 31 - flicker);
    context.quadraticCurveTo(campfire.x + 1, campfire.y - 18, campfire.x + 9, campfire.y - 8);
    context.closePath();
    context.fill();
  } else {
    context.fillStyle = "#e7854d";
    context.beginPath();
    context.ellipse(campfire.x, campfire.y - 7, 9, 4, 0, 0, Math.PI * 2);
    context.fill();
  }
}

function drawHeatSources() {
  if (state.selectedLevel !== 1) return;
  heatSources.slice(1).forEach((source, index) => {
    const pulse = 1 + Math.sin(scene.time * 3 + index) * 0.08;
    const glow = context.createRadialGradient(source.x, source.y - 8, 4, source.x, source.y - 8, source.radius * pulse);
    glow.addColorStop(0, "rgba(255, 190, 92, 0.32)");
    glow.addColorStop(1, "rgba(255, 190, 92, 0)");
    context.fillStyle = glow;
    context.fillRect(source.x - source.radius, source.y - source.radius, source.radius * 2, source.radius * 2);
    context.fillStyle = "#ef9b55";
    context.beginPath();
    context.arc(source.x, source.y - 8, 7, 0, Math.PI * 2);
    context.fill();
  });
}

function drawCabin(x, y, scale) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.fillStyle = "rgba(44, 75, 86, 0.16)";
  context.beginPath();
  context.ellipse(104, 119, 111, 20, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#566f78";
  context.fillRect(16, 44, 176, 76);
  context.fillStyle = "#435d67";
  context.beginPath();
  context.moveTo(0, 48);
  context.lineTo(104, 0);
  context.lineTo(208, 48);
  context.closePath();
  context.fill();
  context.fillStyle = "#c8e3e5";
  context.beginPath();
  context.moveTo(12, 45);
  context.lineTo(104, 4);
  context.lineTo(196, 45);
  context.lineTo(178, 44);
  context.lineTo(104, 18);
  context.lineTo(29, 48);
  context.closePath();
  context.fill();
  context.fillStyle = "#91b5bd";
  context.fillRect(46, 65, 34, 30);
  context.fillStyle = "#d6ebeb";
  context.fillRect(49, 68, 28, 24);
  context.fillStyle = "#e9c78e";
  context.fillRect(137, 71, 30, 49);
  context.fillStyle = "rgba(255, 210, 135, 0.6)";
  context.fillRect(139, 73, 26, 22);
  context.restore();
}

function drawIceRidge(x, y, width, height) {
  context.fillStyle = "rgba(115, 161, 174, 0.24)";
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + width * 0.24, y - height);
  context.lineTo(x + width * 0.46, y - height * 0.35);
  context.lineTo(x + width * 0.72, y - height * 0.85);
  context.lineTo(x + width, y);
  context.closePath();
  context.fill();
  context.strokeStyle = "rgba(255, 255, 255, 0.62)";
  context.lineWidth = 3;
  context.stroke();
}

function drawCollectionEffect() {
  if (!state.collectionEffect || scene.time > state.collectionEffect.until) return;
  const progress = 1 - (state.collectionEffect.until - scene.time) / 0.55;
  context.strokeStyle = `rgba(255, 215, 153, ${1 - progress})`;
  context.lineWidth = 3;
  context.beginPath();
  context.arc(state.collectionEffect.x, state.collectionEffect.y - 8, 12 + progress * 28, 0, Math.PI * 2);
  context.stroke();
}

function drawSnow(delta) {
  context.fillStyle = "rgba(255, 255, 255, 0.78)";
  snow.forEach((flake) => {
    flake.y += flake.speed * state.weather.snowfall * delta;
    flake.x += (flake.drift * state.weather.wind + Math.sin(scene.time + flake.y * 0.01) * 5 + state.weather.wind * 18) * delta;
    if (flake.y > scene.height + 4) {
      flake.y = -4;
      flake.x = (flake.x + 113) % scene.width;
    }
    if (flake.x < 0) flake.x += scene.width;
    if (flake.x > scene.width) flake.x -= scene.width;
    context.beginPath();
    context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
    context.fill();
  });
}

function drawColdVignette() {
  const intensity = Math.max(0, Math.min(0.52, (35.5 - state.bodyTemperature) * 0.09));
  if (!intensity) return;
  const frost = context.createRadialGradient(640, 360, 250, 640, 360, 720);
  frost.addColorStop(0, "rgba(120, 195, 220, 0)");
  frost.addColorStop(1, `rgba(37, 89, 128, ${intensity})`);
  context.fillStyle = frost;
  context.fillRect(0, 0, scene.width, scene.height);
}

function updatePlayer(delta) {
  if (state.screen !== "playing") return;
  let x = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  let y = Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup"));
  if (x !== 0 || y !== 0) player.target = null;
  if (x === 0 && y === 0 && player.target) {
    x = player.target.x - player.x;
    y = player.target.y - player.y;
    if (Math.hypot(x, y) < 7) {
      player.target = null;
      x = 0;
      y = 0;
    }
  }
  player.onIce = isInsideHazard(player.x, player.y, "ice");
  const magnitude = Math.hypot(x, y);
  if (magnitude) {
    x /= magnitude;
    y /= magnitude;
    player.directionX = x;
    player.directionY = y;
  }
  const coldPenalty = state.bodyTemperature < 34 ? 0.68 : state.bodyTemperature < 35.5 ? 0.84 : 1;
  const icePenalty = player.onIce ? 0.78 : 1;
  const traction = player.onIce ? 3.2 : 16;
  const response = Math.min(1, traction * delta);
  player.velocityX += (x * player.speed * coldPenalty * icePenalty - player.velocityX) * response;
  player.velocityY += (y * player.speed * coldPenalty * icePenalty - player.velocityY) * response;
  if (!magnitude) {
    const friction = Math.exp(-(player.onIce ? 2.2 : 18) * delta);
    player.velocityX *= friction;
    player.velocityY *= friction;
  }
  const nextX = player.x + player.velocityX * delta;
  const nextY = player.y + player.velocityY * delta;
  if (canOccupy(nextX, player.y)) player.x = nextX;
  else player.velocityX = 0;
  if (canOccupy(player.x, nextY)) player.y = nextY;
  else player.velocityY = 0;
  player.walkTime += Math.hypot(player.velocityX, player.velocityY) * delta * 0.055;
  state.inWind = isInsideHazard(player.x, player.y, "wind");
}

function canOccupy(x, y) {
  if (x < 32 + player.radius || x > scene.width - 32 - player.radius || y < 386 + player.radius || y > scene.height - 30 - player.radius) return false;
  if (Math.hypot(x - campfire.x, y - campfire.y) < player.radius + 22) return false;
  return !cabinBounds.some((bounds) => {
    const nearestX = Math.max(bounds.x, Math.min(x, bounds.x + bounds.width));
    const nearestY = Math.max(bounds.y, Math.min(y, bounds.y + bounds.height));
    return Math.hypot(x - nearestX, y - nearestY) < player.radius;
  });
}

function drawPlayer() {
  const bob = Math.sin(player.walkTime) * (player.target || keys.size ? 1.8 : 0.35);
  context.save();
  context.translate(player.x, player.y + bob);
  context.fillStyle = "rgba(54, 91, 103, 0.2)";
  context.beginPath();
  context.ellipse(0, 3, 17, 7, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#324b57";
  context.fillRect(-8, -5, 6, 12 + Math.max(0, Math.sin(player.walkTime)) * 3);
  context.fillRect(2, -5, 6, 12 + Math.max(0, Math.sin(player.walkTime + Math.PI)) * 3);
  context.fillStyle = "#bd654e";
  context.beginPath();
  context.ellipse(0, -17, 12, 14, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#e9c398";
  context.beginPath();
  context.arc(0, -34, 8, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#e4ece9";
  context.beginPath();
  context.arc(0, -37, 9, Math.PI, Math.PI * 2);
  context.lineTo(9, -34);
  context.lineTo(-9, -34);
  context.closePath();
  context.fill();
  context.fillStyle = "#384e59";
  context.beginPath();
  context.arc(player.directionX >= 0 ? 3 : -3, -34, 1, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#efc783";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(-8, -22);
  context.lineTo(7, -21);
  context.stroke();
  context.restore();

  if (player.target && state.screen === "playing") {
    context.strokeStyle = "rgba(255, 255, 255, 0.72)";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(player.target.x, player.target.y, 8, 0, Math.PI * 2);
    context.stroke();
  }
}

function showMenuScreen(name) {
  state.screen = name;
  ui.layer.classList.toggle("pause-mode", name === "pause");
  ui.layer.classList.toggle("result-mode", name === "result");
  Object.keys(ui.screens).forEach((screen) => {
    ui.screens[screen].hidden = screen !== name;
  });
}

function playClick() {
  if (!state.soundEnabled) return;
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) return;
  if (!audioContext) audioContext = new AudioContextType();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = 560;
  gain.gain.setValueAtTime(0.035, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.07);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.07);
}

function playTone(frequency, duration, volume = 0.03) {
  if (!state.soundEnabled) return;
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) return;
  if (!audioContext) audioContext = new AudioContextType();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function beginExpedition() {
  state.remainingTime = routes[state.selectedLevel].duration;
  state.bodyTemperature = 36.5;
  state.heatLevel = 72;
  state.health = 100;
  state.inventory = { wood: 0, food: 0, medical: 0 };
  state.foundSupplies = { wood: 0, food: 0, medical: 0 };
  state.consumedSupplies = { food: 0, medical: 0 };
  state.resourceWaste = 0;
  state.safeTemperatureTime = 0;
  state.survivalTime = 0;
  configureSupplyLayout();
  supplies.forEach((item) => { item.collected = false; });
  state.nearHeatSource = true;
  state.feedback = "";
  state.feedbackUntil = 0;
  state.inWind = false;
  state.hazardWarning = "";
  campfire.active = true;
  campfire.warmthRadius = levelData[state.selectedLevel].warmthRadius;
  player.x = 640;
  player.y = 450;
  player.target = null;
  player.velocityX = 0;
  player.velocityY = 0;
  player.onIce = false;
  if (state.selectedLevel === 0) {
    state.tutorialIndex = 0;
    ui.hud.hidden = true;
    ui.layer.hidden = false;
    showTutorialStep();
  } else {
    state.screen = "playing";
    ui.hud.hidden = false;
    ui.layer.classList.remove("pause-mode", "result-mode");
    ui.layer.hidden = true;
  }
}

function showTutorialStep() {
  state.screen = "tutorial";
  const step = tutorialSteps[state.tutorialIndex];
  document.querySelector("#tutorial-step").textContent = `${state.tutorialIndex + 1} / ${tutorialSteps.length}`;
  document.querySelector("#tutorial-title").textContent = step.title;
  document.querySelector("#tutorial-copy").textContent = step.copy;
  document.querySelectorAll("#tutorial-indicator span").forEach((indicator, index) => {
    indicator.classList.toggle("is-active", index <= state.tutorialIndex);
  });
  document.querySelector("#tutorial-next").innerHTML = state.tutorialIndex === tutorialSteps.length - 1
    ? 'Start expedition <span aria-hidden="true">-&gt;</span>'
    : 'Next lesson <span aria-hidden="true">-&gt;</span>';
  ui.layer.hidden = false;
  ui.layer.classList.remove("pause-mode", "result-mode");
  showMenuScreen("tutorial");
}

function finishTutorial() {
  state.screen = "playing";
  ui.hud.hidden = false;
  ui.layer.hidden = true;
  ui.layer.classList.remove("pause-mode", "result-mode");
}

function advanceTutorial() {
  if (state.tutorialIndex >= tutorialSteps.length - 1) {
    finishTutorial();
  } else {
    state.tutorialIndex += 1;
    showTutorialStep();
  }
}

function finishExpedition(result, message) {
  state.result = result;
  if (result === "won") {
    if (state.selectedLevel === 0) state.progress.level1Completed = true;
    if (state.selectedLevel === 1) state.progress.level2Completed = true;
    saveProgress();
  }
  keys.clear();
  player.target = null;
  player.velocityX = 0;
  player.velocityY = 0;
  document.querySelector("#result-title").textContent = result === "won" ? "The camp is ready." : "Lost to the whiteout.";
  document.querySelector("#result-copy").textContent = message;
  const foundCount = Object.values(state.foundSupplies).reduce((total, count) => total + count, 0);
  const neededCount = Object.values(levelData[state.selectedLevel].targets).reduce((total, count) => total + count, 0);
  const minutes = Math.floor(state.survivalTime / 60);
  const seconds = Math.floor(state.survivalTime % 60);
  const healthBonus = Math.round(state.health * 4);
  const survivalPoints = Math.round(state.survivalTime * 4);
  const supplyPoints = foundCount * 100;
  const objectivePoints = result === "won" ? 600 : 0;
  const temperaturePoints = Math.round(state.safeTemperatureTime * 8);
  const efficiencyPoints = Math.max(0, 300 - state.resourceWaste * 75);
  const score = result === "won"
    ? survivalPoints + supplyPoints + objectivePoints + temperaturePoints + healthBonus + efficiencyPoints
    : survivalPoints + foundCount * 75 - state.resourceWaste * 75;
  document.querySelector("#score-label").textContent = String(score);
  document.querySelector("#supplies-label").textContent = `${foundCount} / ${neededCount}`;
  document.querySelector("#survival-label").textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  const nextButton = document.querySelector("#result-next");
  nextButton.hidden = result !== "won" || state.selectedLevel >= routes.length - 1;
  ui.hud.hidden = true;
  ui.layer.hidden = false;
  showMenuScreen("result");
}

function pauseExpedition() {
  if (state.screen !== "playing") return;
  keys.clear();
  player.velocityX = 0;
  player.velocityY = 0;
  ui.layer.hidden = false;
  showMenuScreen("pause");
}

function resumeExpedition() {
  if (state.screen !== "pause") return;
  state.screen = "playing";
  ui.layer.hidden = true;
  ui.layer.classList.remove("pause-mode");
}

function returnToTitle() {
  ui.hud.hidden = true;
  ui.layer.hidden = false;
  showMenuScreen("title");
}

function updateSoundControls() {
  const label = state.soundEnabled ? "Sound on" : "Sound off";
  ["sound-button", "pause-sound"].forEach((id) => {
    const button = document.querySelector(`#${id}`);
    button.setAttribute("aria-pressed", String(state.soundEnabled));
    button.innerHTML = `<span class="sound-icon" aria-hidden="true">${state.soundEnabled ? ")))" : "x"}</span> ${label}`;
  });
  const gameButton = document.querySelector("#game-sound-button");
  gameButton.setAttribute("aria-pressed", String(state.soundEnabled));
  gameButton.textContent = state.soundEnabled ? "SOUND ON" : "SOUND OFF";
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  updateSoundControls();
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem("iceCampProgress"));
    if (saved && typeof saved === "object") {
      state.progress.level1Completed = Boolean(saved.level1Completed);
      state.progress.level2Completed = Boolean(saved.level2Completed);
    }
  } catch (error) {
    state.progress.level1Completed = false;
    state.progress.level2Completed = false;
  }
  updateLevelSelection();
}

function saveProgress() {
  try {
    localStorage.setItem("iceCampProgress", JSON.stringify(state.progress));
  } catch (error) {
    state.feedback = "Progress could not be saved in this browser.";
  }
}

function updateLevelSelection() {
  document.querySelectorAll("[data-level]").forEach((button) => {
    const level = Number(button.dataset.level);
    const unlocked = level === 0 || (level === 1 && state.progress.level1Completed);
    const completed = level === 0 ? state.progress.level1Completed : state.progress.level2Completed;
    button.classList.toggle("is-locked", !unlocked);
    button.classList.toggle("is-completed", completed);
    button.setAttribute("aria-disabled", String(!unlocked));
    button.querySelector(".route-check").textContent = !unlocked ? "LOCKED" : completed ? "COMPLETED" : "UNLOCKED";
  });
}

function configureSupplyLayout() {
  supplies.forEach((item) => {
    item.x = item.baseX;
    item.y = item.baseY;
  });
  if (state.selectedLevel >= 1) {
    const positions = [
      [245, 430], [1080, 510], [985, 405], [320, 650],
      [820, 430], [500, 650], [1085, 650],
      [205, 620], [735, 650], [180, 470],
      [1125, 590], [555, 655]
    ];
    supplies.forEach((item, index) => {
      item.x = positions[index][0];
      item.y = positions[index][1];
    });
  }
}

document.querySelectorAll("[data-screen]").forEach((button) => {
  button.addEventListener("click", () => showMenuScreen(button.dataset.screen));
});

document.querySelectorAll("[data-level]").forEach((button) => {
  button.addEventListener("click", () => {
    const level = Number(button.dataset.level);
    if (level === 1 && !state.progress.level1Completed) {
      state.feedback = "Complete Survival Training to unlock Frozen Hazards.";
      state.feedbackUntil = scene.time + 3;
      return;
    }
    state.selectedLevel = level;
    document.querySelectorAll("[data-level]").forEach((route) => {
      const selected = route === button;
      route.classList.toggle("is-selected", selected);
      route.querySelector(".route-check").textContent = selected ? "SELECTED" : "SELECT";
    });
  });
});

document.querySelector("#play-button").addEventListener("click", beginExpedition);
document.querySelector("#route-start").addEventListener("click", () => {
  if (state.selectedLevel === 1 && !state.progress.level1Completed) {
    showMenuScreen("levels");
    state.feedback = "Frozen Hazards is locked.";
    return;
  }
  beginExpedition();
});
document.querySelector("#guide-play").addEventListener("click", beginExpedition);
document.querySelector("#sound-button").addEventListener("click", toggleSound);
document.querySelector("#pause-sound").addEventListener("click", toggleSound);
document.querySelector("#game-sound-button").addEventListener("click", () => {
  toggleSound();
  if (state.soundEnabled) playClick();
});
document.querySelector("#pause-button").addEventListener("click", pauseExpedition);
document.querySelector("#restart-button").addEventListener("click", beginExpedition);
document.querySelector("#pause-restart").addEventListener("click", beginExpedition);
document.querySelector("#resume-button").addEventListener("click", resumeExpedition);
document.querySelector("#result-retry").addEventListener("click", beginExpedition);
document.querySelector("#result-menu").addEventListener("click", returnToTitle);
document.querySelector("#result-next").addEventListener("click", () => {
  if (state.selectedLevel < routes.length - 1) {
    state.selectedLevel += 1;
    beginExpedition();
  }
});
document.querySelector("#tutorial-next").addEventListener("click", advanceTutorial);
document.querySelector("#tutorial-skip").addEventListener("click", finishTutorial);
ui.layer.addEventListener("click", (event) => {
  if (event.target.closest("button") && state.soundEnabled) playClick();
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (state.screen === "tutorial") {
    if (key === "enter") {
      event.preventDefault();
      advanceTutorial();
    } else if (key === "escape") {
      event.preventDefault();
      finishTutorial();
    }
    return;
  }
  if (event.code === "Space" && ["playing", "pause"].includes(state.screen)) {
    event.preventDefault();
    if (event.repeat) return;
    if (state.screen === "playing") pauseExpedition();
    else if (state.screen === "pause") resumeExpedition();
    return;
  }
  if (key === "r" && !event.repeat && ["playing", "pause", "result"].includes(state.screen)) {
    beginExpedition();
    return;
  }
  if (key === "1" && !event.repeat && state.screen === "playing") {
    consumeSupply("food");
    return;
  }
  if (key === "2" && !event.repeat && state.screen === "playing") {
    consumeSupply("medical");
    return;
  }
  if (state.screen !== "playing") return;
  if (key === "e") {
    event.preventDefault();
    if (!event.repeat) interactWithWorld();
    return;
  }
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
    keys.add(key);
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
canvas.addEventListener("pointerdown", (event) => {
  if (state.screen !== "playing" || event.button !== 0) return;
  const bounds = canvas.getBoundingClientRect();
  player.target = {
    x: (event.clientX - bounds.left) * scene.width / bounds.width,
    y: (event.clientY - bounds.top) * scene.height / bounds.height
  };
});

function findNearbySupply() {
  return supplies
    .filter((item) => !item.collected && Math.hypot(player.x - item.x, player.y - item.y) <= 42)
    .sort((first, second) => Math.hypot(player.x - first.x, player.y - first.y) - Math.hypot(player.x - second.x, player.y - second.y))[0] || null;
}

function interactWithWorld() {
  const supply = findNearbySupply();
  if (supply) {
    const limits = { wood: 6, food: 5, medical: 4 };
    if (state.inventory[supply.type] >= limits[supply.type]) {
      state.feedback = `Inventory full: ${supplyNames[supply.type]}.`;
      state.feedbackUntil = scene.time + 3;
      return;
    }
    supply.collected = true;
    state.inventory[supply.type] += 1;
    state.foundSupplies[supply.type] += 1;
    state.collectionEffect = { x: supply.x, y: supply.y, until: scene.time + 0.55 };
    state.feedback = `${supplyNames[supply.type]} added to supplies.`;
    playTone(680 + state.inventory[supply.type] * 35, 0.12);
  } else if (Math.hypot(player.x - campfire.x, player.y - campfire.y) <= campfire.interactionRadius) {
    interactWithCampfire();
    return;
  } else {
    state.feedback = "Move closer to a supply or the fire.";
  }
  state.feedbackUntil = scene.time + 3;
}

function consumeSupply(type) {
  if (state.inventory[type] < 1) {
    state.feedback = `No ${type === "food" ? "rations" : "medical kits"} available.`;
  } else if (type === "food" && state.bodyTemperature >= 36.5 && state.health >= 100) {
    state.resourceWaste += 1;
    state.feedback = "Rations are not needed at full warmth.";
  } else if (type === "medical" && state.health >= 100) {
    state.resourceWaste += 1;
    state.feedback = "Medical kit is not needed at full health.";
  } else {
    state.inventory[type] -= 1;
    state.consumedSupplies[type] += 1;
    if (type === "food") {
      state.bodyTemperature = Math.min(37, state.bodyTemperature + 0.8);
      state.health = Math.min(100, state.health + 6);
      state.feedback = "Rations restore warmth and stamina.";
    } else {
      state.health = Math.min(100, state.health + 24);
      state.feedback = "Medical kit restores 24 health.";
    }
    playClick();
  }
  state.feedbackUntil = scene.time + 3;
}

function interactWithCampfire() {
  if (state.inventory.wood < 1) {
    state.feedback = "Find firewood to stoke the campfire.";
  } else if (state.heatLevel >= 96) {
    state.feedback = "The campfire is already at full heat.";
  } else {
    state.inventory.wood -= 1;
    state.heatLevel = Math.min(100, state.heatLevel + 28);
    campfire.active = true;
    state.feedback = "The fire catches. Heat restored.";
    playTone(220, 0.18, 0.04);
  }
  state.feedbackUntil = scene.time + 3;
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
loadProgress();
requestAnimationFrame(drawFrame);
