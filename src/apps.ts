export const apps = {
  whoami: { title: 'Whoami', keys: 'about bio contact Jonathan Youngblood' },
  oss: { title: 'OSS', keys: 'open source github repositories software' },
  projects: { title: 'Projects', keys: 'portfolio work' },
  log: { title: 'Changelog', keys: 'dev log posts microblog writing' },
  plotter: { title: 'Plotter', keys: 'experiments art drawings triangles clock planes ink' },
  theme: {
    title: 'Settings',
    keys: 'appearance design system theme controls kitchen sink colors',
  },
  system: {
    title: 'System info',
    keys: 'bloodOS about version changelog',
  },
  help: { title: 'Help', keys: 'keys shortcuts instructions' },
};
export type App = keyof typeof apps;
export const ids = Object.keys(apps) as App[];
export const shortcuts = ids.filter((id) => id !== 'system' && id !== 'help');
