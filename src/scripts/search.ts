import { apps, ids, type App } from '../apps';

type Entry = { name: string; type: string; keywords: string; open: () => void };

export function setupSearch(show: (id: App) => void) {
  if (navigator.platform.startsWith('Mac')) {
    document.querySelector('#search-shortcut')!.textContent = '⌘ K';
    document.querySelector('[data-action="search"]')!.setAttribute('aria-keyshortcuts', 'Meta+k');
  }
  const dialog = document.querySelector<HTMLDialogElement>('#launcher')!;
  const input = dialog.querySelector('input')!;
  const results = dialog.querySelector<HTMLElement>('#results')!;
  const entries: Entry[] = ids.map((id) => ({
    name: apps[id].title,
    type: 'App',
    keywords: apps[id].keys,
    open: () => show(id),
  }));
  document.querySelectorAll<HTMLElement>('[data-name]').forEach((item) => {
    const id = item.closest('.pane')!.id as App;
    entries.push({
      name: item.dataset.name!,
      type: id === 'oss' ? 'GitHub ↗' : apps[id].title,
      keywords: (item.dataset.keywords ?? '') + ' ' + item.textContent,
      open() {
        if (id === 'oss' && item instanceof HTMLAnchorElement) item.click();
        else {
          show(id);
          item.focus();
          item.scrollIntoView({ block: 'nearest' });
        }
      },
    });
  });

  let matches: Entry[] = [];
  let index = 0;
  function select(next: number, scroll = true) {
    if (!matches.length) return;
    results.children[index]?.setAttribute('aria-selected', 'false');
    index = (next + matches.length) % matches.length;
    const active = results.children[index];
    active.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', active.id);
    if (scroll) active.scrollIntoView({ block: 'nearest' });
  }
  function open(entry: Entry) {
    dialog.close();
    entry.open();
  }
  function render() {
    const query = input.value.toLowerCase().trim();
    const words = query.split(/\s+/);
    matches = entries
      .filter((entry) => {
        const text = (entry.name + ' ' + entry.keywords).toLowerCase();
        return words.every((word) => text.includes(word));
      })
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase().startsWith(query)) -
          Number(a.name.toLowerCase().startsWith(query)),
      );
    results.replaceChildren();
    input.removeAttribute('aria-activedescendant');
    matches.forEach((entry, i) => {
      const row = document.createElement('div');
      row.setAttribute('role', 'option');
      row.id = 'result-' + i;
      const detail = document.createElement('small');
      detail.textContent = entry.type;
      row.append(entry.name, detail);
      row.onpointermove = () => select(i, false);
      row.onclick = () => open(entry);
      results.append(row);
    });
    if (!matches.length) results.textContent = 'No results found.';
    select(0);
  }
  input.oninput = render;
  input.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      select(index + (e.key === 'ArrowUp' ? -1 : 1));
    }
    if (e.key === 'Enter' && matches[index]) open(matches[index]);
  };
  dialog.querySelector('button')!.onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  return () => {
    if (dialog.open) return dialog.close();
    if (document.querySelector('dialog[open]')) return;
    input.value = '';
    dialog.showModal();
    render();
    input.focus();
  };
}
