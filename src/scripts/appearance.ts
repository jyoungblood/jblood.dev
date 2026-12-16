import { presets } from './palettes';

const root = document.documentElement;
const form = document.querySelector('#theme')!;
const colors = [...form.querySelectorAll<HTMLInputElement>('[type=color]')];
const terrain = form.querySelector<HTMLInputElement>('[name=landscape]')!;
const grid = form.querySelector<HTMLInputElement>('[name=grid]')!;
const canvas = document.querySelector<HTMLCanvasElement>('#terrain')!;
const storageKey = 'bloodos.theme.1';

// Project a ruled surface into the lower edge of the desktop. Draw only on change.
function draw() {
  if (!terrain.checked) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const ratio = Math.min(devicePixelRatio, 2);
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.scale(ratio, ratio);
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = root.style.getPropertyValue('--line');
  ctx.fillStyle = root.style.getPropertyValue('--desktop');
  const columns = Math.ceil(width / 24);
  let prev: number[][] = [];
  for (let i = 0; i <= 36; i++) {
    const z = i / 36;
    const points: number[][] = [];
    ctx.beginPath();
    for (let j = -columns; j <= columns; j++) {
      const u = j / columns;
      const x = 0.5 + u * (0.62 + z * 0.78);
      const wave = 0.26 * Math.cos(x * 7 + 1 - z * 4) + 0.105 * Math.cos(x * 15 - 1 + z * 6);
      const y = 0.425 + z * 0.58 + z * z * 0.46 - wave - 0.18 * Math.sin(z * 5.8 + x * 3);
      points.push([x * width, y * height]);
      ctx.lineTo(x * width, y * height);
    }
    ctx.lineTo(width * 2, height * 2);
    ctx.lineTo(-width, height * 2);
    ctx.fill();
    points.forEach(([x, y], j) => {
      if (!prev.length) return;
      ctx.moveTo(x, y);
      ctx.lineTo(prev[j][0], prev[j][1]);
    });
    ctx.stroke();
    prev = points;
  }
}

function apply(values: Record<string, unknown>) {
  for (const input of colors) {
    const value = values[input.name];
    if (typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value)) input.value = value;
    root.style.setProperty('--' + input.name, input.value);
    input.nextElementSibling!.textContent = input.value;
  }
  if (typeof values.grid === 'boolean') grid.checked = values.grid;
  if (typeof values.landscape === 'boolean') terrain.checked = values.landscape;
  document.body.classList.toggle('dots', grid.checked);
  canvas.hidden = !terrain.checked;
  draw();
  const palette = Object.fromEntries(colors.map((input) => [input.name, input.value]));
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ ...palette, grid: grid.checked, landscape: terrain.checked }),
    );
  } catch {
    /* Private browsing can disable storage. */
  }
}
let saved;
try {
  saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
} catch {}
apply(saved || presets.Cloud);
new ResizeObserver(draw).observe(canvas);
for (const input of [...colors, terrain, grid]) input.oninput = () => apply({});
form.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((button) => {
  button.onclick = () => apply(presets[button.dataset.preset as keyof typeof presets]);
});
form.querySelector<HTMLButtonElement>('[data-action=defaults]')!.onclick = () =>
  apply({ ...presets.Cloud, grid: true, landscape: true });
const copy = form.querySelector<HTMLButtonElement>('[data-action=copy]')!;
copy.onclick = async () => {
  const css = colors.map((el) => '  --' + el.name + ': ' + el.value + ';').join('\n');
  try {
    await navigator.clipboard.writeText(':root {\n' + css + '\n}');
    copy.firstChild!.textContent = 'Copied ';
  } catch {
    copy.firstChild!.textContent = 'Copy failed ';
  }
  setTimeout(() => (copy.firstChild!.textContent = 'Copy CSS '), 1800);
};
document.querySelector<HTMLButtonElement>('#test-dialog')!.onclick = () =>
  document.querySelector<HTMLDialogElement>('#sample-dialog')!.showModal();
const level = form.querySelector<HTMLInputElement>('[name=level]')!;
level.oninput = () => (form.querySelector('progress')!.value = +level.value);
