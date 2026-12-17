import { apps, ids, type App } from '../apps';
import { trackDrag } from './drag';
import { setupIcons } from './icons';
import { loadLayout, saveLayout, type Layout, type Point } from './layout';
import { setupSearch } from './search';

const desktop = document.querySelector<HTMLElement>('#desktop')!;
const panes = new Map(ids.map((id) => [id, document.getElementById(id)!]));
const menus = [...document.querySelectorAll<HTMLDetailsElement>('.menubar details')];
const mobile = matchMedia('(max-width: 800px)');
const tray = document.querySelector<HTMLElement>('.tray')!;
const saved = loadLayout();
const stack = saved?.open ?? [];
const minimized = new Set<App>();
const frames: Layout['windows'] = saved?.windows ?? {};
const positions = { icons: saved?.icons ?? {}, mobileIcons: saved?.mobileIcons ?? {} };

function save() {
  saveLayout({
    open: stack,
    minimized: [...minimized],
    maximized: ids.filter((id) => panes.get(id)!.hasAttribute('data-zoom')),
    windows: frames,
    ...positions,
  });
}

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
    item.querySelector('.window-state')!.textContent = active ? '✓' : minimized.has(id) ? '–' : '';
  }
  tray.hidden = !minimized.size;
  save();
}

function minimize(id: App) {
  minimized.add(id);
  tray.append(tray.querySelector(`[data-open="${id}"]`)!);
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
  if (focus) panes.get(id)!.focus({ preventScroll: true });
}

function zoom(pane: HTMLElement, enabled: boolean) {
  pane.toggleAttribute('data-zoom', enabled);
  const button = pane.querySelector<HTMLButtonElement>('[data-control=zoom]')!;
  button.ariaLabel = (enabled ? 'Restore ' : 'Maximize ') + apps[pane.id as App].title;
}

function toggleZoom(pane: HTMLElement) {
  zoom(pane, !pane.hasAttribute('data-zoom'));
  save();
}

// Leave untouched geometry to the responsive stylesheet.
function place(element: HTMLElement, frame?: Point & { w?: number; h?: number }) {
  for (const key of ['x', 'y', 'w', 'h'] as const) {
    const value = frame?.[key];
    if (value === undefined) element.style.removeProperty('--' + key);
    else element.style.setProperty('--' + key, value + 'px');
  }
}

function iconPositions() {
  return mobile.matches ? positions.mobileIcons : positions.icons;
}

const positionIcons = setupIcons(desktop, iconPositions, save);

function arrange(reset: boolean) {
  for (const [id, pane] of panes) {
    delete frames[id];
    place(pane);
    zoom(pane, false);
  }
  if (reset) {
    positions.icons = {};
    positions.mobileIcons = {};
    positionIcons();
    minimized.clear();
    stack.length = 0;
    if (desktop.clientWidth >= 1080 && desktop.clientHeight >= 640) stack.push('plotter');
    if (!mobile.matches) stack.push('oss');
    stack.push('whoami');
  }
  sync();
}

if (saved) {
  saved.minimized.forEach(minimize);
  for (const [id, pane] of panes) {
    place(pane, frames[id]);
    zoom(pane, saved.maximized.includes(id));
  }
  positionIcons();
  sync();
} else {
  arrange(true);
}
desktop.dataset.ready = '';
mobile.addEventListener('change', () => {
  positionIcons();
  sync();
});

function dismiss(id: App, toTray: boolean) {
  remove(id);
  if (toTray) minimize(id);
  else zoom(panes.get(id)!, false);
  sync();
  const top = stack.at(-1);
  const destination = top
    ? panes.get(top)
    : desktop.querySelector<HTMLElement>(`[data-open="${id}"]`);
  destination?.focus({ preventScroll: true });
}

function clamp(value: number, max: number, min = 0) {
  return Math.round(Math.max(min, Math.min(max, value)));
}

for (const [id, pane] of panes) {
  pane.addEventListener('focusin', () => show(id, false));
  pane.onpointerdown = (event) => {
    show(id, false);
    const target = event.target as HTMLElement;
    const handle = target.closest<HTMLElement>('.resize, .titlebar');
    if (
      !handle ||
      handle.parentElement !== pane ||
      mobile.matches ||
      pane.hasAttribute('data-zoom') ||
      !event.isPrimary ||
      event.button !== 0 ||
      target.closest('button')
    )
      return;
    event.preventDefault();
    const resize = handle.classList.contains('resize');
    const x = pane.offsetLeft,
      y = pane.offsetTop;
    const w = pane.offsetWidth,
      h = pane.offsetHeight;
    const maxW = desktop.clientWidth - 6,
      maxH = desktop.clientHeight - 6;
    trackDrag(
      handle,
      event,
      (dx, dy) => {
        frames[id] = resize
          ? { x, y, w: clamp(w + dx, maxW - x, 260), h: clamp(h + dy, maxH - y, 160) }
          : { ...frames[id], x: clamp(x + dx, maxW - w, 2), y: clamp(y + dy, maxH - h, 2) };
        place(pane, frames[id]);
      },
      save,
    );
  };
  pane.querySelector<HTMLElement>('.titlebar')!.ondblclick = (e) => {
    if (!(e.target as Element).closest('button') && !mobile.matches) toggleZoom(pane);
  };
  pane.querySelectorAll<HTMLButtonElement>('[data-control]').forEach((b) => {
    b.onclick = () => {
      if (b.dataset.control === 'zoom') toggleZoom(pane);
      else dismiss(id, b.dataset.control === 'minimize');
    };
  });
}

const contextMenu = document.querySelector<HTMLElement>('#desktop-menu')!;
const openItem = contextMenu.querySelector<HTMLButtonElement>('[data-open]')!;
let contextSource: HTMLElement | null = null;

function closeMenus(except?: Element | null) {
  menus.forEach((menu) => {
    if (menu !== except) menu.open = false;
  });
  if (contextMenu !== except) contextMenu.hidden = true;
}

desktop.addEventListener('contextmenu', (event) => {
  const target = event.target as Element;
  const shortcut = target.closest<HTMLButtonElement>('.shortcuts button, .tray button');
  if (!shortcut && target !== desktop && !target.closest('.selection-area')) return;
  event.preventDefault();
  closeMenus();
  contextSource = shortcut;
  openItem.hidden = !shortcut;
  if (shortcut) {
    const id = shortcut.dataset.open as App;
    openItem.dataset.open = id;
    openItem.querySelector('.menu-label')!.textContent = (tray.contains(shortcut) ? 'Restore ' : 'Open ') + apps[id].title;
  }
  const anchor = shortcut?.getBoundingClientRect();
  const keyboard = anchor && !event.clientX && !event.clientY;
  const x = keyboard ? anchor.left : event.clientX;
  const y = keyboard ? anchor.bottom : event.clientY;
  contextMenu.hidden = false;
  contextMenu.style.left = clamp(x, innerWidth - contextMenu.offsetWidth - 4, 4) + 'px';
  contextMenu.style.top = clamp(y, innerHeight - contextMenu.offsetHeight - 4, 4) + 'px';
  contextMenu
    .querySelector<HTMLButtonElement>('button:not([hidden])')!
    .focus({ preventScroll: true });
});
contextMenu.oncontextmenu = (event) => event.preventDefault();
document.addEventListener('pointerdown', (event) => {
  if (!contextMenu.contains(event.target as Node)) contextMenu.hidden = true;
});
window.addEventListener('blur', () => closeMenus());
window.addEventListener('resize', () => closeMenus());

for (const menu of [...menus, contextMenu]) {
  if (menu instanceof HTMLDetailsElement) {
    menu.ontoggle = () => {
      if (menu.open) closeMenus(menu);
    };
  }
  menu.onkeydown = (e) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    if (menu instanceof HTMLDetailsElement) menu.open = true;
    const items = [...menu.querySelectorAll<HTMLButtonElement>('button:not([hidden])')];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    let next = e.key === 'ArrowDown' ? index + 1 : Math.max(0, index) - 1;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = items.length - 1;
    items[(next + items.length) % items.length].focus();
  };
}
document.addEventListener('focusin', (e) =>
  closeMenus((e.target as Element).closest('details, #desktop-menu')),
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
      desktop.querySelectorAll('.scroll').forEach((el) => { el.scrollTop = 0; });
      document.dispatchEvent(new Event('bloodos:reset'));
      break;
    case 'arrange':
      arrange(false);
      break;
    case 'desktop':
      stack.forEach(minimize);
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
    if (!contextMenu.hidden) contextSource?.focus({ preventScroll: true });
    menus
      .find((menu) => menu.open)
      ?.querySelector('summary')
      ?.focus();
    closeMenus();
  }
});
