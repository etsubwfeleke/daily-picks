// Reading and writing the JSON files the site is built from. Paths are
// relative to the data folder (docs/data, or preview/data for a dry run).

import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export function createStore(root) {
  const full = (path) => join(root, path);

  return {
    async read(path, fallback = null) {
      try {
        return JSON.parse(await readFile(full(path), 'utf8'));
      } catch {
        return fallback;
      }
    },
    async write(path, data) {
      await mkdir(dirname(full(path)), { recursive: true });
      await writeFile(full(path), `${JSON.stringify(data, null, 2)}\n`);
    },
    async exists(path) {
      return (await this.read(path)) !== null;
    },
    async list(dir) {
      return readdir(full(dir)).catch(() => []);
    },
    async remove(path) {
      await rm(full(path), { force: true });
    },
  };
}
