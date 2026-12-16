export const presets = {
  Acme: {
    desktop: '#d9dcd9',
    paper: '#f2f3f3',
    ink: '#151b1b',
    accent: '#a6ded9',
    line: '#155e61',
  },
  Cloud: {
    desktop: '#c7d7fa',
    paper: '#fffef7',
    ink: '#191a25',
    accent: '#ffdc71',
    line: '#3256c7',
  },
  Sage: {
    desktop: '#c2dfcb',
    paper: '#fffdef',
    ink: '#152e29',
    accent: '#ffac85',
    line: '#15745c',
  },
  Dusk: {
    desktop: '#272842',
    paper: '#363755',
    ink: '#fff9ef',
    accent: '#7b4a86',
    line: '#bbb2ff',
  },
};

export const themeKey = 'bloodos.theme.3';
export const defaults = { ...presets.Acme, font: 'mono', pattern: 'grid', landscape: false };
