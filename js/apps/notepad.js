// Notepad: the one editor for text files. New notes go to My Documents on C:.
(function (root) {
  'use strict';

  const A = root.Arcade;
  A.apps = A.apps || {};

  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);

  function view(box, env) {
    const drive = A.drive;
    const tools = el('div', { className: 'row tools' });
    const list = el('select', { className: 'btn' });
    const area = el('textarea', { className: 'notepad', spellcheck: false });
    const status = el('div', { className: 'files-status' });
    list.setAttribute('aria-label', 'Open a note');
    area.setAttribute('aria-label', 'Note');
    const wrap = el('div', { className: 'explorer' });
    wrap.append(tools, area, status);
    box.append(wrap);

    let note = null; // the saved file, or null for a note not saved yet
    let saved = '';

    const say = text => { status.textContent = text; };
    const fail = error => say(error && error.message ? error.message : 'The note could not be saved.');

    const changed = () => root.dispatchEvent(new root.Event('arcade-files'));

    async function documents() {
      await drive.start();
      const found = (await drive.list('C:')).find(n => n.type === 'folder' && n.name === 'My Documents');
      return found || drive.add({ parent: 'C:', name: 'My Documents', type: 'folder' });
    }

    async function refresh() {
      const folder = await documents();
      const notes = (await drive.list(folder.id)).filter(n => n.type === 'file' && /\.(txt|md)$/i.test(n.name));
      list.replaceChildren(new Option('Open...', ''), ...notes.map(n => new Option(n.name, n.id)));
    }

    async function save() {
      const text = area.value;
      if (text === saved) return;
      try {
        if (note) {
          await drive.write(note.id, text);
        } else {
          const folder = await documents();
          note = await drive.add({ parent: folder.id, name: 'Note.txt', mime: 'text/plain', data: text });
          await refresh();
          // Only a new file changes folder lists. Redrawing them on every save
          // would swallow the click that took the focus away from the note.
          changed();
        }
        saved = text;
        say(`Saved ${note.name}`);
      } catch (error) {
        fail(error);
      }
    }

    async function load(next) {
      await save();
      note = next;
      area.value = saved = next ? (typeof next.data === 'string' ? next.data : await next.data.text()) : '';
      say(next ? next.name : 'New note');
      area.focus();
    }

    // Opens a file by its id, or a blank note for 'new'.
    async function openFile(id) {
      try {
        await load(id && id !== 'new' ? await drive.get(id) : null);
      } catch (error) {
        fail(error);
      }
    }

    async function rename() {
      await save();
      if (!note) return;
      const name = root.prompt('New name', note.name);
      if (!name) return;
      await drive.rename(note.id, name);
      note = await drive.get(note.id);
      say(note.name);
      changed();
      await refresh();
    }

    async function remove() {
      if (!note || !root.confirm(`Delete "${note.name}"? This cannot be undone.`)) return;
      await drive.remove(note.id);
      note = null;
      area.value = saved = '';
      say('New note');
      changed();
      await refresh();
    }

    const button = (label, act) => {
      const b = el('button', { type: 'button', className: 'btn', textContent: label });
      b.addEventListener('click', act);
      return b;
    };
    tools.append(
      button('New', () => load(null)),
      button('Save', save),
      list,
      button('Download', () => {
        const url = root.URL.createObjectURL(new root.Blob([area.value], { type: 'text/plain' }));
        el('a', { href: url, download: note ? note.name : 'Note.txt' }).click();
        root.setTimeout(() => root.URL.revokeObjectURL(url), 1000);
      }),
      button('Rename', () => rename().catch(fail)),
      button('Delete', () => remove().catch(fail))
    );
    list.addEventListener('change', async () => {
      const next = list.value && await drive.get(list.value);
      list.value = '';
      if (next) load(next);
    });
    const onHide = () => { if (document.hidden) save(); };
    document.addEventListener('visibilitychange', onHide);
    area.addEventListener('blur', save);

    refresh().catch(fail);
    openFile(env.page);

    return {
      show: openFile,
      pause: save,
      update() {},
      destroy() {
        save();
        document.removeEventListener('visibilitychange', onHide);
      }
    };
  }

  A.apps.notepad = { id: 'notepad', title: 'Notepad', icon: 'textfile', app: true, view };
})(window);
