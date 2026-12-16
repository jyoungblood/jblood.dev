export const apps = {
  whoami: { title: 'whoami', icon: 'user', keys: 'about bio contact Jonathan Youngblood' },
  oss: { title: 'Open Source', icon: 'code-bracket', keys: 'github repositories software' },
  projects: { title: 'Projects', icon: 'briefcase', keys: 'portfolio work' },
  log: { title: 'Dev Log', icon: 'document-text', keys: 'posts microblog writing' },
  plotter: { title: 'Plotter', icon: 'sparkles', keys: 'experiments spirograph curves art' },
  theme: {
    title: 'Appearance',
    icon: 'swatch',
    keys: 'design system theme settings controls kitchen sink colors',
  },
  system: {
    title: 'System Info',
    icon: 'information-circle',
    keys: 'bloodOS about version changelog',
  },
  help: { title: 'Quick Help', icon: 'question-mark-circle', keys: 'keys shortcuts instructions' },
};
export type App = keyof typeof apps;
export const ids = Object.keys(apps) as App[];
export const shortcuts = ids.filter((id) => id !== 'system' && id !== 'help');
