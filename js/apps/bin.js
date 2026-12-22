// The Recycle Bin: the same Explorer window as My Computer, opened on the
// deleted files.
(function (root) {
  'use strict';

  const A = root.Arcade;
  A.apps.bin = { id: 'bin', title: 'Recycle Bin', icon: 'trash', app: true, view: (box, env) => A.explorer(box, { ...env, start: 'bin', page: undefined }) };
})(window);
