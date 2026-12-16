import { writeFile, rename } from 'node:fs/promises';

// Match jy.gh's public sources. The static site builds from the last good snapshot.
const sources = ['users/jyoungblood/repos?type=owner', 'orgs/vergekit/repos?type=all'];

async function list(source) {
  const items = [];
  for (let page = 1; ; page++) {
    const response = await fetch(`https://api.github.com/${source}&per_page=100&page=${page}`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`${source} returned HTTP ${response.status}`);
    const batch = await response.json();
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

const records = (await Promise.all(sources.map(list))).flat();
const repos = new Map();
for (const r of records) {
  if (r.visibility !== 'public' || r.fork || r.archived || r.name === '.github') continue;
  repos.set(r.full_name, {
    id: r.full_name,
    name: r.name,
    description: r.description,
    language: r.language,
    url: r.html_url,
    createdAt: r.created_at,
  });
}
if (!repos.size) throw new Error('Empty response. Keeping the existing snapshot.');
const sorted = [...repos.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const output = new URL('../src/content/repositories.json', import.meta.url);
const temp = new URL(output.href + '.tmp');
await writeFile(temp, JSON.stringify(sorted, null, 2) + '\n');
await rename(temp, output);
console.log(`Synced ${repos.size} public repositories.`);
