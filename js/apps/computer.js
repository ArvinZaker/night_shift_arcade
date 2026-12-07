// My Computer: browse C: and D:, make folders and notes, add files from the
// device, download them again, and view pictures.
(function (root) {
  'use strict';

  const A = root.Arcade;
  A.apps = A.apps || {};

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const button = (label, onClick, icon) => {
    const b = el('button', { type: 'button', className: 'btn' });
    if (icon) b.append(A.icon(icon, 18));
    b.append(label);
    b.addEventListener('click', onClick);
    return b;
  };

  const sizeText = bytes => (bytes < 1024 ? `${bytes} bytes` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

  const isText = node => node.type === 'file' && (node.mime.startsWith('text/') || /\.(txt|md|csv|json|log)$/i.test(node.name));
  const isPicture = node => node.type === 'file' && node.mime.startsWith('image/');
  const isSound = node => node.type === 'file' && node.mime.startsWith('audio/');
  const iconFor = node => (node.type === 'folder' ? 'folder' : isPicture(node) ? 'picture' : 'textfile');

  // Files placed in a folder the first time it is made.
  const STARTERS = {
    'Call Room': [
      ['Pager survival tips.txt', '1. Charge it.\n2. Never say the word quiet.\n3. Eat before it knows you are eating.\n'],
      ['Coffee log.txt', '23:10 first cup\n01:45 second cup\n03:30 regret\n05:00 third cup anyway\n']
    ]
  };

  // An icon-only toolbar button with a name for screen readers and a tooltip.
  function icons(name, label, onClick) {
    const b = el('button', { type: 'button', className: 'btn icon-only', title: label });
    b.setAttribute('aria-label', label);
    b.append(A.icon(name, 22));
    b.addEventListener('click', onClick);
    return b;
  }

  function view(box, env) {
    const drive = A.drive;
    const address = el('div', { className: 'address' });
    const tools = el('div', { className: 'row tools' });
    const main = el('div', { className: 'files' });
    const status = el('div', { className: 'files-status' });
    const picker = el('input', { type: 'file', multiple: true, hidden: true });
    box.append(el('div', { className: 'explorer' }, address, tools, main, status, picker));

    let here = null; // null is the list of drives, else a drive or folder id
    let selected = null;
    let editor = null; // the open note: { node, area, saved }
    let urls = [];

    function say(text) {
      status.textContent = text;
    }

    function fail(error) {
      A.sfx('error');
      say(error && error.message ? error.message : 'That did not work. The storage may be full or turned off.');
    }

    // Run a change, then show the folder again.
    const act = work => async () => {
      try {
        await work();
        await show();
      } catch (error) {
        fail(error);
      }
    };

    function forget() {
      urls.forEach(url => root.URL.revokeObjectURL(url));
      urls = [];
    }

    const urlFor = node => {
      const blob = typeof node.data === 'string' ? new root.Blob([node.data], { type: 'text/plain' }) : node.data;
      const url = root.URL.createObjectURL(blob);
      urls.push(url);
      return url;
    };

    async function save() {
      if (!editor || editor.area.value === editor.saved) return;
      const text = editor.area.value;
      try {
        await drive.write(editor.node.id, text);
        editor.saved = text;
        say(`Saved ${editor.node.name}`);
      } catch (error) {
        fail(error);
      }
    }

    function download(node) {
      const link = el('a', { href: urlFor(node), download: node.name });
      link.click();
    }

    async function addressText(id) {
      if (!id) return 'My Computer';
      const { drive: letter, chain } = await drive.path(id);
      return `${letter}\\${chain.map(n => n.name).join('\\')}`;
    }

    async function goUp() {
      await save();
      if (editor) {
        editor = null;
      } else if (A.DRIVES.includes(here)) {
        here = null;
      } else if (here) {
        const node = await drive.get(here);
        here = node ? node.parent : null;
      }
      selected = null;
      await show();
    }

    async function openNode(node) {
      selected = null;
      if (node.type === 'folder') {
        here = node.id;
        await show();
      } else if (isText(node)) {
        await openNote(node);
      } else if (isPicture(node) || isSound(node)) {
        forget();
        const media = isPicture(node)
          ? el('img', { src: urlFor(node), alt: node.name, className: 'preview' })
          : el('audio', { src: urlFor(node), controls: true, autoplay: true });
        const actions = [button('Back', show), button('Download', () => download(node))];
        if (isPicture(node)) {
          actions.push(button('Set as wallpaper', () => {
            env.settings.set({ wallpaper: 'custom', picture: node.id });
            say('Wallpaper changed.');
          }));
        }
        tools.replaceChildren(...actions);
        main.replaceChildren(media);
        say(node.name);
      } else {
        download(node);
        say(`${node.name} cannot be opened here, so it was downloaded.`);
      }
    }

    async function openNote(node) {
      const text = typeof node.data === 'string' ? node.data : await node.data.text();
      const area = el('textarea', { value: text, spellcheck: false, className: 'notepad' });
      area.setAttribute('aria-label', node.name);
      editor = { node, area, saved: text };
      tools.replaceChildren(button('Save', save), button('Back', goUp), button('Download', async () => {
        await save();
        download({ ...node, data: area.value });
      }), button('Rename', act(async () => {
        const name = root.prompt('New name', node.name);
        if (!name) return;
        await save();
        await drive.rename(node.id, name);
        editor = null;
      })), button('Delete', act(async () => {
        if (!root.confirm(`Delete "${node.name}"? This cannot be undone.`)) return;
        editor = null;
        await drive.remove(node.id);
      })));
      main.replaceChildren(area);
      address.textContent = `${await addressText(node.parent)}\\${node.name}`.replace('\\\\', '\\');
      say('Notepad');
      area.focus();
    }

    function item(label, icon, note, onSelect, onOpen) {
      const b = el('button', { type: 'button', className: 'file' }, A.icon(icon, 36), el('span', { textContent: label }));
      if (note) b.append(el('small', { textContent: note }));
      // Notes open with one click. Other files and folders: click selects, a second click opens.
      const opensAtOnce = icon === 'textfile';
      b.addEventListener('click', e => {
        if (opensAtOnce || b.getAttribute('aria-pressed') === 'true' || e.detail === 0) onOpen();
        else {
          main.querySelectorAll('.file').forEach(f => f.setAttribute('aria-pressed', 'false'));
          b.setAttribute('aria-pressed', 'true');
          onSelect();
        }
      });
      b.setAttribute('aria-pressed', 'false');
      return b;
    }

    function folderTools() {
      if (!here) return [];
      const list = [icons('up', 'Up one level', goUp)];
      list.push(
        icons('newfolder', 'New folder', act(async () => {
          const name = root.prompt('Folder name', 'New folder');
          if (name) await drive.add({ parent: here, name, type: 'folder' });
        })),
        icons('newnote', 'New note', async () => {
          const name = root.prompt('File name', 'New note.txt');
          if (!name) return;
          try {
            const node = await drive.add({ parent: here, name: name.includes('.') ? name : `${name}.txt`, mime: 'text/plain', data: '' });
            await openNote(node);
          } catch (error) {
            fail(error);
          }
        }),
        icons('paperclip', 'Add files from this device', () => picker.click())
      );
      if (selected) {
        const node = selected;
        list.push(
          button('Open', () => openNode(node)),
          button('Rename', act(async () => {
            const name = root.prompt('New name', node.name);
            if (name) await drive.rename(node.id, name);
          })),
          button('Delete', act(async () => {
            if (root.confirm(`Delete "${node.name}"${node.type === 'folder' ? ' and everything in it' : ''}? This cannot be undone.`)) {
              await drive.remove(node.id);
              selected = null;
            }
          }))
        );
        if (node.type === 'file') list.push(button('Download', () => download(node)));
      }
      return list;
    }

    async function show() {
      forget();
      editor = null;
      try {
        await drive.start();
        address.textContent = await addressText(here);
        if (!here) {
          const drives = await Promise.all(A.DRIVES.map(async letter => {
            const used = await drive.used(letter);
            const open = () => { here = letter; selected = null; show(); };
            const b = item(`Local Disk (${letter})`, 'disk', `${sizeText(used)} used`, () => say(`Click again to open ${letter}`), open);
            return b;
          }));
          tools.replaceChildren();
          main.replaceChildren(...drives);
          say('Saved in this browser, on this device.');
          return;
        }
        const nodes = await drive.list(here);
        if (selected) selected = nodes.find(n => n.id === selected.id) || null;
        main.replaceChildren(...nodes.map(node => {
          const b = item(node.name, iconFor(node), node.type === 'file' ? sizeText(node.size) : '', () => {
            selected = node;
            tools.replaceChildren(...folderTools());
          }, () => openNode(node));
          if (selected && selected.id === node.id) b.setAttribute('aria-pressed', 'true');
          return b;
        }));
        if (!nodes.length) main.append(el('p', { className: 'empty', textContent: 'This folder is empty.' }));
        tools.replaceChildren(...folderTools());
        say(`${nodes.length} item${nodes.length === 1 ? '' : 's'}`);
      } catch (error) {
        fail(error);
      }
    }

    picker.addEventListener('change', act(async () => {
      for (const file of picker.files) {
        await drive.add({ parent: here, name: file.name, mime: file.type, data: file });
      }
      picker.value = '';
    }));
    const onHide = () => { if (document.hidden) save(); };
    document.addEventListener('visibilitychange', onHide);

    // Opens a folder on C:, making it first if needed. Used by the desktop folders.
    async function goTo(name) {
      try {
        await save();
        await drive.start();
        let folder = (await drive.list('C:')).find(n => n.type === 'folder' && n.name === name);
        if (!folder) {
          folder = await drive.add({ parent: 'C:', name, type: 'folder' });
          for (const [file, text] of STARTERS[name] || []) {
            await drive.add({ parent: folder.id, name: file, mime: 'text/plain', data: text });
          }
        }
        here = folder.id;
        selected = null;
        await show();
      } catch (error) {
        fail(error);
      }
    }

    if (env.page) goTo(env.page);
    else show();
    return {
      show: goTo,
      pause: save,
      update() {},
      destroy() {
        save();
        forget();
        document.removeEventListener('visibilitychange', onHide);
      }
    };
  }

  A.apps.computer = { id: 'computer', title: 'My Computer', icon: 'computer', app: true, view };
})(window);
