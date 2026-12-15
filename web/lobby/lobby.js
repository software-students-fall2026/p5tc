import { walkingControls } from "./controls.js";
import { loadArtwork, paintStill, wizardPainter } from "./wizard.js";

const wizard = document.querySelector("canvas.wizard");
try {
  const sheets = await loadArtwork(Boolean(wizard));
  if (wizard) {
    const pad = document.querySelector(".joystick");
    walkingControls(window, wizardPainter(wizard, sheets), pad);
  }
  for (const canvas of document.querySelectorAll("canvas[data-pose]")) paintStill(canvas, sheets);
} catch (error) {
  console.error("Could not paint the wizard", error);
}
