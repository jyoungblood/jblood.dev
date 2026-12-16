import { ids, type App } from '../apps';

export const layoutKey = 'bloodos.layout.1';

export type Point = { x: number; y: number };
type Frame = Point & { w?: number; h?: number };
type Positions = Partial<Record<App, Point>>;

export type Layout = {
  open: App[];
  minimized: App[];
  maximized: App[];
  windows: Partial<Record<App, Frame>>;
  icons: Positions;
  mobileIcons: Positions;
};

function knownApps(values: unknown[]): App[] {
  return [...new Set(values.filter((value): value is App => ids.includes(value as App)))];
}

function point(value: Point | undefined) {
  if (value && Number.isFinite(value.x) && Number.isFinite(value.y)) {
    return { x: value.x, y: value.y };
  }
}

export function loadLayout(): Layout | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(layoutKey) || 'null');
    if (!Array.isArray(saved?.open) || !Array.isArray(saved.minimized)) return;
    const open = knownApps(saved.open);
    const layout: Layout = {
      open,
      minimized: knownApps(saved.minimized).filter((id) => !open.includes(id)),
      maximized: Array.isArray(saved.maximized) ? knownApps(saved.maximized) : [],
      windows: {},
      icons: {},
      mobileIcons: {},
    };
    for (const id of ids) {
      const frame = saved.windows?.[id];
      const position = point(frame);
      if (position) {
        const restored: Frame = position;
        if (Number.isFinite(frame.w) && frame.w >= 260) restored.w = frame.w;
        // Let older, shorter OSS windows pick up the taller default once.
        const legacyHeight = id === 'oss' && !saved.version && frame.h < 546;
        if (Number.isFinite(frame.h) && frame.h >= 160 && !legacyHeight) restored.h = frame.h;
        layout.windows[id] = restored;
      }
      layout.icons[id] = point(saved.icons?.[id]);
      layout.mobileIcons[id] = point(saved.mobileIcons?.[id]);
    }
    return layout;
  } catch {
    // Unavailable storage or a damaged snapshot should still leave a usable desktop.
    return;
  }
}

export function saveLayout(layout: Layout) {
  try {
    localStorage.setItem(layoutKey, JSON.stringify({ version: 2, ...layout }));
  } catch {
    // The live layout still works when storage is disabled.
  }
}
