import { apps, ids, type App } from '../apps';
import { setupSearch } from './search';

const desktop = document.querySelector<HTMLElement>('#desktop')!;
const panes = new Map(ids.map((id) => [id, document.getElementById(id)!]));
const menus = [...document.querySelectorAll<HTMLDetailsElement>('.menubar details')];
const mobile = matchMedia('(max-width: 800px)');
const tray = document.querySelector<HTMLElement>('.tray')!;
const stack: App[] = [];
const minimized = new Set<App>();
const clock = document.querySelector('time#clock')!;
const sound = document.querySelector<HTMLButtonElement>('#sound')!;
let audio: AudioContext | undefined;

function tick() {
  const now = new Date();
  clock.textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  clock.setAttribute(
    'data-date',
    now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
  );
  setTimeout(tick, 60000 - (Date.now() % 60000));
}
tick();

function chime(hz: number) {
  if (!audio || sound.ariaPressed !== 'true') return;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  oscillator.frequency.value = hz;
  volume.gain.value = 0.045;
  volume.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.12);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.125);
}
sound.onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  const on = sound.ariaPressed !== 'true';
  sound.ariaPressed = String(on);
  sound.title = on ? 'Mute sound effects' : 'Enable sound effects';
  chime(720);
};

function sync() {
  for (const [id, pane] of panes) {
    const index = stack.indexOf(id);
    const active = stack.at(-1) === id;
    pane.hidden = index < 0 || (mobile.matches && !active);
    pane.style.zIndex = String(index + 1);
    pane.toggleAttribute('data-active', active);
    tray.querySelector<HTMLElement>(`[data-open="${id}"]`)!.hidden = !minimized.has(id);
    const item = document.querySelector<HTMLElement>(`#running [data-open="${id}"]`)!;
    item.hidden = index < 0 && !minimized.has(id);
    item.querySelector('span')!.textContent = active ? '✓' : minimized.has(id) ? '–' : '';
  }
  tray.hidden = !minimized.size;
}
function remove(id: App) {
  const i = stack.indexOf(id);
  if (i >= 0) stack.splice(i, 1);
  minimized.delete(id);
}
function show(id: App, focus = true) {
  if (stack.at(-1) !== id) {
    remove(id);
    stack.push(id);
    sync();
  }
  if (focus) {
    panes.get(id)!.focus({ preventScroll: true });
    chime(640);
  }
}
function zoom(pane: HTMLElement, enabled: boolean) {
  pane.toggleAttribute('data-zoom', enabled);
  const button = pane.querySelector<HTMLButtonElement>('[data-control=zoom]')!;
  button.title = enabled ? 'Restore' : 'Maximize';
  button.ariaLabel = button.title + ' ' + apps[pane.id as App].title;
}
function restore(pane: HTMLElement) {
  for (const key of ['--x', '--y', '--w', '--h']) pane.style.removeProperty(key);
  zoom(pane, false);
}
function arrange(reset: boolean) {
  panes.forEach(restore);
  if (reset) {
    minimized.clear();
    stack.length = 0;
    if (desktop.clientWidth >= 1080 && desktop.clientHeight >= 640) stack.push('plotter');
    if (!mobile.matches) stack.push('oss');
    stack.push('whoami');
  }
  sync();
}
arrange(true);
desktop.dataset.ready = '';
mobile.addEventListener('change', sync);

function dismiss(id: App, minimize: boolean) {
  remove(id);
  if (minimize) minimized.add(id);
  else restore(panes.get(id)!);
  sync();
  const top = stack.at(-1);
  const destination = top
    ? panes.get(top)
    : desktop.querySelector<HTMLElement>(`[data-open="${id}"]`);
  destination?.focus({ preventScroll: true });
  chime(360);
}

for (const [id, pane] of panes) {
  pane.addEventListener('focusin', () => show(id, false));
  pane.onpointerdown = (event) => {
    show(id, false);
    const target = event.target as HTMLElement;
    const resize = !!target.closest('.resize');
    if (
      mobile.matches ||
      pane.hasAttribute('data-zoom') ||
      !event.isPrimary ||
      event.button !== 0 ||
      target.closest('button') ||
      !(resize || target.closest('.titlebar'))
    )
      return;
    event.preventDefault();
    const handle = target.closest<HTMLElement>('.resize, .titlebar')!;
    handle.setPointerCapture(event.pointerId);
    const x = pane.offsetLeft,
      y = pane.offsetTop,
      w = pane.offsetWidth,
      h = pane.offsetHeight;
    const maxW = desktop.clientWidth - 6,
      maxH = desktop.clientHeight - 6;
    handle.onpointermove = (e) => {
      const dx = e.clientX - event.clientX,
        dy = e.clientY - event.clientY;
      const set = (key: string, value: number) =>
        pane.style.setProperty('--' + key, Math.round(value) + 'px');
      set('x', resize ? x : Math.max(2, Math.min(maxW - w, x + dx)));
      set('y', resize ? y : Math.max(2, Math.min(maxH - h, y + dy)));
      if (resize) {
        set('w', Math.min(maxW - x, Math.max(260, w + dx)));
        set('h', Math.min(maxH - y, Math.max(160, h + dy)));
      }
    };
    handle.onlostpointercapture = () => {
      handle.onpointermove = null;
    };
  };
  pane.querySelector<HTMLElement>('.titlebar')!.ondblclick = (e) => {
    if (!(e.target as Element).closest('button') && !mobile.matches)
      zoom(pane, !pane.hasAttribute('data-zoom'));
  };
  pane.querySelectorAll<HTMLButtonElement>('[data-control]').forEach((b) => {
    b.onclick = () => {
      if (b.dataset.control === 'zoom') zoom(pane, !pane.hasAttribute('data-zoom'));
      else dismiss(id, b.dataset.control === 'minimize');
    };
  });
}

function closeMenus(except?: HTMLDetailsElement) {
  menus.forEach((menu) => {
    if (menu !== except) menu.open = false;
  });
}
for (const menu of menus) {
  menu.ontoggle = () => {
    if (menu.open) closeMenus(menu);
  };
  menu.onkeydown = (e) => {
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    menu.open = true;
    const items = [...menu.querySelectorAll<HTMLButtonElement>('button:not([hidden])')];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === 'ArrowDown' ? index + 1 : Math.max(0, index) - 1;
    items[(next + items.length) % items.length].focus();
  };
}
document.addEventListener('focusin', (e) =>
  closeMenus((e.target as Element).closest('details') ?? undefined),
);
const search = setupSearch(show);
document.addEventListener('click', (e) => {
  const target = e.target as Element;
  if (target.closest('summary')) return;
  closeMenus();
  const button = target.closest('button');
  if (!button) return;
  const id = button.dataset.open as App;
  if (id) show(id);
  switch (button.dataset.action) {
    case 'reset':
      arrange(true);
      break;
    case 'arrange':
      arrange(false);
      break;
    case 'desktop':
      stack.forEach((id) => minimized.add(id));
      stack.length = 0;
      sync();
      break;
    case 'search':
      search();
      break;
  }
});
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    closeMenus();
    search();
  }
  if (e.key === 'Escape') {
    menus
      .find((menu) => menu.open)
      ?.querySelector('summary')
      ?.focus();
    closeMenus();
  }
});
