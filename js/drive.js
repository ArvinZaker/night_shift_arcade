// The C: and D: drives. Files live in this browser's own storage (IndexedDB),
// so they stay on the visitor's device and are never uploaded anywhere.
(function (root) {
  'use strict';

  const A = root.Arcade = root.Arcade || { games: {} };
  const DRIVES = ['C:', 'D:'];
  const BIN = 'bin';
  // Left in the Recycle Bin the first time, as real files.
  const DISCARDED = [
    ['sleep_schedule.txt', 'Column A: bedtime. Column B: what really happened. Column B is much longer.'],
    ['meal_prep_plan.txt', 'Monday: quinoa bowl. Tuesday: quinoa bowl. Wednesday to Sunday: crackers from the ward kitchen.'],
    ['inbox_zero.txt', 'Day 1: 4 unread. Day 2: 212 unread. This file was not opened again.'],
    ['gym_membership.txt', 'Visits this year: 1. It was to use the shower.'],
    ['one_quiet_night.txt', 'Do not say the word. You know the word.'],
    ['note_to_self.txt', 'You are doing better than you think. Eat something.']
  ];
  const MAX_FILE = 25 * 1024 * 1024;

  // Used when there is no IndexedDB (tests, or storage turned off).
  function memory() {
    const nodes = new Map();
    return {
      all: async () => [...nodes.values()],
      put: async node => void nodes.set(node.id, node),
      del: async id => void nodes.delete(id)
    };
  }

  function indexed() {
    let opening;
    const open = () => opening || (opening = new Promise((resolve, reject) => {
      const request = root.indexedDB.open('night_shift_arcade_drives', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('nodes', { keyPath: 'id' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));
    const run = async (mode, work) => {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('nodes', mode);
        const request = work(tx.objectStore('nodes'));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    };
    return {
      all: () => run('readonly', store => store.getAll()),
      put: node => run('readwrite', store => store.put(node)),
      del: id => run('readwrite', store => store.delete(id))
    };
  }

  const sizeOf = data => (data == null ? 0 : typeof data === 'string' ? new TextEncoder().encode(data).length : data.size);

  function createDrive(backend) {
    let serial = 0;
    const newId = () => `${Date.now().toString(36)}-${(serial++).toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

    const list = async parent => (await backend.all())
      .filter(n => n.parent === parent)
      .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1));

    const get = async id => (await backend.all()).find(n => n.id === id) || null;

    // "photo.png" becomes "photo (2).png" if the folder already has one.
    async function freeName(parent, wanted, self) {
      const name = wanted.replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 80) || 'Untitled';
      const taken = new Set((await list(parent)).filter(n => n.id !== self).map(n => n.name.toLowerCase()));
      const dot = name.lastIndexOf('.');
      const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
      let candidate = name;
      for (let i = 2; taken.has(candidate.toLowerCase()); i++) candidate = `${stem} (${i})${ext}`;
      return candidate;
    }

    async function add({ parent, name, type = 'file', data = null, mime = '' }) {
      if (sizeOf(data) > MAX_FILE) throw new Error('That file is over 25 MB.');
      const node = {
        id: newId(), parent, type, mime, data,
        name: await freeName(parent, name),
        size: sizeOf(data),
        modified: Date.now()
      };
      await backend.put(node);
      return node;
    }

    async function write(id, data) {
      const node = await get(id);
      if (!node) throw new Error('That file no longer exists.');
      await backend.put({ ...node, data, size: sizeOf(data), modified: Date.now() });
    }

    async function rename(id, name) {
      const node = await get(id);
      if (node) await backend.put({ ...node, name: await freeName(node.parent, name, id) });
    }

    async function remove(id) {
      for (const child of await list(id)) await remove(child.id);
      await backend.del(id);
    }

    // Deleting sends a file to the Recycle Bin and remembers where it was.
    async function recycle(id) {
      const node = await get(id);
      if (node && node.parent !== BIN) await backend.put({ ...node, from: node.parent, parent: BIN, name: await freeName(BIN, node.name, id) });
    }

    // Back to its old folder, or to C: if that folder is gone or deleted too.
    async function restore(id) {
      const node = await get(id);
      if (!node || node.parent !== BIN) return;
      const { drive } = await path(node.from);
      const parent = DRIVES.includes(drive) ? node.from : 'C:';
      const { from, ...rest } = node;
      await backend.put({ ...rest, parent, name: await freeName(parent, node.name, id) });
    }

    async function empty() {
      for (const node of await list(BIN)) await remove(node.id);
    }

    // The chain of folders from the drive down to `id`.
    async function path(id) {
      const chain = [];
      let current = id;
      while (current && !DRIVES.includes(current)) {
        const node = await get(current);
        if (!node) break;
        chain.unshift(node);
        current = node.parent;
      }
      return { drive: current, chain };
    }

    async function used(drive) {
      let total = 0;
      for (const node of await list(drive)) {
        total += node.type === 'folder' ? await used(node.id) : node.size;
      }
      return total;
    }

    // Starting folders, added only to a brand new computer.
    async function seed() {
      if ((await backend.all()).length) return;
      const documents = await add({ parent: 'C:', name: 'My Documents', type: 'folder' });
      await add({ parent: 'C:', name: 'My Pictures', type: 'folder' });
      await add({
        parent: documents.id,
        name: 'Read me.txt',
        mime: 'text/plain',
        data: 'Welcome to your night shift computer.\n\nFiles on C: and D: are saved in this browser, on this device.\nClearing the browser\'s site data erases them, so download anything you want to keep.\n'
      });
    }

    // Once only, so an emptied bin stays empty.
    async function fillBin() {
      if (await get('bin-filled')) return;
      await backend.put({ id: 'bin-filled', parent: null, type: 'marker', name: '' });
      for (const [name, data] of DISCARDED) await add({ parent: BIN, name, mime: 'text/plain', data });
    }

    // Earlier visitors got some of these under other endings: they are plain text.
    async function fixEndings() {
      for (const node of await backend.all()) {
        const old = node.name.match(/^(.*)\.(xls|doc|pdf|tmp)$/);
        if (old && DISCARDED.some(([name, data]) => name === old[1] + '.txt' && data === node.data)) {
          await rename(node.id, old[1] + '.txt');
        }
      }
    }

    let ready = null;
    const start = () => ready || (ready = seed().then(fillBin).then(fixEndings));

    return { start, list, get, add, write, rename, remove, recycle, restore, empty, path, used };
  }

  A.createDrive = createDrive;
  A.memoryStore = memory;
  A.DRIVES = DRIVES;
  A.drive = createDrive(root.indexedDB ? indexed() : memory());

  if (typeof module !== 'undefined') module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
