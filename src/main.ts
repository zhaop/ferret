import "./style.css";

// Toolchain check only. Game work starts with the lead.
const app = document.querySelector<HTMLDivElement>("#app")!;
const started = performance.now();

app.innerHTML = `<h1>Ferret</h1><p id="clock"></p>`;
const clock = app.querySelector<HTMLParagraphElement>("#clock")!;

function tick() {
  clock.textContent = `Running for ${((performance.now() - started) / 1000).toFixed(1)} s`;
  requestAnimationFrame(tick);
}
tick();
