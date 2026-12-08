"use strict";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");
const scene = { width: 1280, height: 720, lastFrame: 0 };

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
  context.setTransform(canvas.width / scene.width, 0, 0, canvas.height / scene.height, 0, 0);
}

function drawFrame(timestamp) {
  const delta = Math.min((timestamp - scene.lastFrame) / 1000 || 0, 0.05);
  scene.lastFrame = timestamp;
  context.clearRect(0, 0, scene.width, scene.height);
  context.fillStyle = "#b9dbe5";
  context.fillRect(0, 0, scene.width, scene.height);
  context.fillStyle = "rgba(255, 255, 255, 0.36)";
  context.beginPath();
  context.ellipse(640, 415, 570, 235, 0, 0, Math.PI * 2);
  context.fill();
  void delta;
  requestAnimationFrame(drawFrame);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(drawFrame);
