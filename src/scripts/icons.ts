import type { App } from '../apps';
import type { Layout, Point } from './layout';
import { trackDrag } from './drag';

function modified(event: MouseEvent) {
  return event.shiftKey || event.metaKey || event.ctrlKey;
}

function placeIcon(icon: HTMLButtonElement, point?: Point) {
  icon.toggleAttribute('data-placed', !!point);
  if (point) {
    icon.style.setProperty('--x', point.x + 'px');
    icon.style.setProperty('--y', point.y + 'px');
  } else {
    icon.style.removeProperty('--x');
    icon.style.removeProperty('--y');
  }
}

export function setupIcons(
  desktop: HTMLElement,
  positions: () => Layout['icons'],
  save: () => void,
) {
  const shortcuts = desktop.querySelector<HTMLElement>('.shortcuts')!;
  const icons = [...shortcuts.querySelectorAll('button')];
  const surface = desktop.querySelector<HTMLElement>('.selection-area')!;
  const box = surface.querySelector<HTMLElement>('.marquee')!;
  const selected = new Set<HTMLButtonElement>();

  function select(icon: HTMLButtonElement, on: boolean) {
    if (on) selected.add(icon);
    else selected.delete(icon);
    icon.setAttribute('aria-pressed', String(on));
  }

  function clear() {
    for (const icon of selected) select(icon, false);
  }

  // Cache geometry once per gesture so pointer moves don't force a layout.
  surface.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    if (!modified(event)) clear();
    const initial = new Set(selected);
    const bounds = surface.getBoundingClientRect();
    const targets = icons.map((icon) => ({ icon, rect: icon.getBoundingClientRect() }));
    const { clientX: x, clientY: y } = event;
    trackDrag(
      surface,
      event,
      (dx, dy) => {
        const left = Math.min(x, x + dx);
        const top = Math.min(y, y + dy);
        const right = Math.max(x, x + dx);
        const bottom = Math.max(y, y + dy);
        box.hidden = false;
        box.style.left = left - bounds.left + 'px';
        box.style.top = top - bounds.top + 'px';
        box.style.width = Math.abs(dx) + 'px';
        box.style.height = Math.abs(dy) + 'px';
        for (const { icon, rect } of targets) {
          const hit =
            rect.right > left && rect.left < right && rect.bottom > top && rect.top < bottom;
          const on = hit || initial.has(icon);
          if (on !== selected.has(icon)) select(icon, on);
        }
      },
      () => {
        box.hidden = true;
      },
    );
  };

  document.addEventListener('pointerdown', (event) => {
    if (event.target !== surface && !shortcuts.contains(event.target as Node)) clear();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!box.hidden) {
      surface.onpointermove = null;
      box.hidden = true;
    }
    clear();
  });

  for (const icon of icons) {
    let dragged = false;
    icon.onpointerdown = (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      dragged = false;
      if (!selected.has(icon) && !modified(event)) clear();
      const group = new Set(selected).add(icon);
      const start = [...group].map((button) => ({
        button,
        id: button.dataset.open as App,
        x: button.offsetLeft,
        y: button.offsetTop,
      }));
      // Clamp the group as a unit, preserving spacing at every desktop edge.
      const minX = -Math.min(...start.map(({ x }) => x));
      const minY = -Math.min(...start.map(({ y }) => y));
      const maxX =
        shortcuts.clientWidth - Math.max(...start.map(({ x, button }) => x + button.offsetWidth));
      const maxY =
        shortcuts.clientHeight - Math.max(...start.map(({ y, button }) => y + button.offsetHeight));
      const points = positions();
      trackDrag(
        icon,
        event,
        (dx, dy) => {
          if (!dragged) {
            dragged = true;
            if (modified(event)) select(icon, true);
            for (const button of group) button.toggleAttribute('data-dragging', true);
          }
          const shiftX = Math.round(Math.max(minX, Math.min(maxX, dx)));
          const shiftY = Math.round(Math.max(minY, Math.min(maxY, dy)));
          for (const { button, id, x, y } of start) {
            points[id] = { x: x + shiftX, y: y + shiftY };
            placeIcon(button, points[id]);
          }
        },
        () => {
          for (const button of group) button.removeAttribute('data-dragging');
          save();
        },
      );
    };
    icon.onclick = (event) => {
      if (dragged && event.detail > 0) {
        event.stopPropagation();
      } else if (modified(event)) {
        event.stopPropagation();
        select(icon, !selected.has(icon));
      } else {
        clear();
      }
      dragged = false;
    };
  }

  return function positionIcons() {
    clear();
    const points = positions();
    for (const icon of icons) {
      select(icon, false);
      placeIcon(icon, points[icon.dataset.open as App]);
    }
  };
}
