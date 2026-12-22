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

    let here = null; // null is the list of drives, 'bin', else a drive or folder id
    const past = [];
    const ahead = [];
    let selected = null;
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

    function download(node) {
      const link = el('a', { href: urlFor(node), download: node.name });
      link.click();
    }

    // Every move between places goes through here, so Back and Forward work.
    function go(target) {
      if (target !== here) {
        past.push(here);
        ahead.length = 0;
      }
      return visit(target);
    }

    function visit(target) {
      here = target;
      selected = null;
      A.sfx('nav');
      return show();
    }

    function step(from, to) {
      if (!from.length) return;
      to.push(here);
      visit(from.pop());
    }

    function navigation() {
      const nav = (name, label, off, onClick) => {
        const b = icons(name, label, onClick);
        b.disabled = off;
        if (name === 'back') b.append(label);
        return b;
      };
      return [
        nav('back', 'Back', !past.length, () => step(past, ahead)),
        nav('forward', 'Forward', !ahead.length, () => step(ahead, past)),
        nav('up', 'Up one level', !here, goUp)
      ];
    }

    async function addressText(id) {
      if (!id) return 'My Computer';
      if (id === 'bin') return 'Recycle Bin';
      const { drive: letter, chain } = await drive.path(id);
      return `${letter}\\${chain.map(n => n.name).join('\\')}`;
    }

    async function goUp() {
      const node = here && here !== 'bin' && !A.DRIVES.includes(here) ? await drive.get(here) : null;
      await go(node ? node.parent : null);
    }

    async function openNode(node) {
      selected = null;
      if (node.type === 'folder' && here === 'bin') {
        say('Restore this folder to open it.');
      } else if (node.type === 'folder') {
        await go(node.id);
      } else if (isText(node)) {
        env.open('notepad', node.id);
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

    function item(label, icon, note, onSelect, onOpen) {
      const b = el('button', { type: 'button', className: 'file' }, A.icon(icon, 36), el('span', { textContent: label }));
      if (note) b.append(el('small', { textContent: note }));
      // Notes open with one click. Other files and folders: click selects, a second click opens.
      // In the Recycle Bin a click only selects, so the file can be restored.
      const binned = here === 'bin';
      const opensAtOnce = icon === 'textfile' && !binned;
      const select = () => {
        main.querySelectorAll('.file').forEach(f => f.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true');
        onSelect();
      };
      // iPhones send no right click, so holding a file does the same.
      let holding = 0;
      let held = false;
      b.addEventListener('pointerdown', e => {
        held = false;
        if (e.pointerType === 'touch') holding = root.setTimeout(() => { held = true; select(); }, 500);
      });
      for (const end of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(end, () => root.clearTimeout(holding));
      b.addEventListener('click', e => {
        if (held) { held = false; return; }
        if (opensAtOnce || b.getAttribute('aria-pressed') === 'true' || (e.detail === 0 && !binned)) onOpen();
        else select();
      });
      // Right click selects, so a note can be renamed or deleted without opening it.
      b.addEventListener('contextmenu', e => {
        e.preventDefault();
        e.stopPropagation();
        select();
      });
      b.setAttribute('aria-pressed', 'false');
      return b;
    }

    function folderTools() {
      const list = navigation();
      if (!here) return list;
      const node = selected;
      if (here === 'bin') {
        const emptyAll = button('Empty the Recycle Bin', act(async () => {
          if (!root.confirm('Permanently delete everything in the Recycle Bin?')) return;
          await drive.empty();
          selected = null;
          changed();
        }), 'trash');
        list.push(emptyAll);
        if (node) {
          list.push(
            button('Restore', act(async () => {
              await drive.restore(node.id);
              selected = null;
              changed();
            })),
            button('Delete', act(async () => {
              if (!root.confirm(`Permanently delete "${node.name}"?`)) return;
              await drive.remove(node.id);
              selected = null;
            })));
          if (node.type === 'file') list.push(button('Open', () => openNode(node)));
        }
        return list;
      }
      list.push(
        icons('newfolder', 'New folder', act(async () => {
          const name = root.prompt('Folder name', 'New folder');
          if (name) await drive.add({ parent: here, name, type: 'folder' });
        })),
        icons('newnote', 'New note', async () => {
          const name = root.prompt('File name', 'New note.txt');
          if (!name) return;
          try {
            const made = await drive.add({ parent: here, name: name.includes('.') ? name : `${name}.txt`, mime: 'text/plain', data: '' });
            await show();
            env.open('notepad', made.id);
          } catch (error) {
            fail(error);
          }
        }),
        icons('paperclip', 'Add files from this device', () => picker.click())
      );
      if (node) {
        list.push(
          button('Open', () => openNode(node)),
          button('Rename', act(async () => {
            const name = root.prompt('New name', node.name);
            if (name) await drive.rename(node.id, name);
          })),
          button('Delete', act(async () => {
            if (root.confirm(`Send "${node.name}" to the Recycle Bin?`)) {
              await drive.recycle(node.id);
              selected = null;
              changed();
            }
          }))
        );
        if (node.type === 'file') list.push(button('Download', () => download(node)));
      }
      return list;
    }

    // Lets the other windows, such as the Recycle Bin, list their files again.
    const changed = () => root.dispatchEvent(new root.Event('arcade-files'));

    async function show() {
      forget();
      try {
        await drive.start();
        address.textContent = await addressText(here);
        if (!here) {
          const drives = await Promise.all(A.DRIVES.map(async letter => {
            const used = await drive.used(letter);
            const open = () => go(letter);
            const b = item(`Local Disk (${letter})`, 'disk', `${sizeText(used)} used`, () => say(`Click again to open ${letter}`), open);
            return b;
          }));
          const folders = ['My Documents', 'My Pictures', 'Call Room'].map(name =>
            item(name, 'folder', '', () => say(`Click again to open ${name}`), () => goTo(name)));
          tools.replaceChildren(...folderTools());
          const heading = text => el('h4', { textContent: text });
          main.classList.add('root');
          main.replaceChildren(heading('Hard disk drives'), ...drives, heading('Folders'), ...folders);
          say('Saved in this browser, on this device.');
          return;
        }
        main.classList.remove('root');
        // The folder being shown may have been deleted from another window.
        if (here !== 'bin' && !A.DRIVES.includes((await drive.path(here)).drive)) {
          here = null;
          return show();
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
        if (!nodes.length) main.append(el('p', { className: 'empty', textContent: here === 'bin' ? 'The Recycle Bin is empty.' : 'This folder is empty.' }));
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
    // Notepad saved, renamed or deleted something: list the folder again.
    const onFiles = () => { if (!main.querySelector('.preview, audio')) show(); };
    root.addEventListener('arcade-files', onFiles);

    // Opens a folder on C:, making it first if needed. Used by the desktop folders.
    async function goTo(name) {
      try {
        await drive.start();
        let folder = (await drive.list('C:')).find(n => n.type === 'folder' && n.name === name);
        if (!folder) {
          folder = await drive.add({ parent: 'C:', name, type: 'folder' });
          for (const [file, text] of STARTERS[name] || []) {
            await drive.add({ parent: folder.id, name: file, mime: 'text/plain', data: text });
          }
        }
        await go(folder.id);
      } catch (error) {
        fail(error);
      }
    }

    if (env.start) {
      here = env.start;
      show();
    } else if (env.page) {
      goTo(env.page);
    } else {
      show();
    }
    return {
      show: goTo,
      pause() {},
      update() {},
      destroy() {
        forget();
        root.removeEventListener('arcade-files', onFiles);
      }
    };
  }

  A.apps.computer = { id: 'computer', title: 'My Computer', icon: 'computer', app: true, view };
  A.explorer = view;
})(window);
