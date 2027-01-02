# Night Shift Arcade

Small hospital night shift games on an old-style desktop. Plain HTML, CSS and
JavaScript with no build step. Made by Arvin Zaker.

Live: https://arvinzaker.github.io/night_shift_arcade/

## Games

| Game | File | Goal |
|---|---|---|
| Pager Rush | `js/games/pagers.js` | Answer each page once it reaches the lit zone. |
| ECG Rhythm | `js/games/ecg.js` | Tap as each spike crosses the line while the heart turns slow, fast or into torsades. |
| Arrhythmia Simulator | `js/games/reader.js` | Watch sinus rhythm, AFib, flutter, 1st, Mobitz I, Mobitz II and 3rd degree block, sick sinus, torsades or a mix. A slider sets the flutter and Mobitz ratios. The Electrolytes tab shows high and low potassium and calcium, with a slider for the level. **Play it** opens a game: press P, QRS and T on the line, with keys A S D, P Q T or 1 2 3. |
| Night Hallway Dash | `js/games/dash.js` | Slip between carts and wet floor signs. |
| Germ Defense | `js/games/defense.js` | Keep germs out of the ward for 20 waves. Bacteria, spores, viruses, prions and superbugs each resist different tools, and each kind of germ grows resistant to drugs the more it is hit. |
| Biohazard Sweeper | `js/games/minesweeper.js` | Open every square without a germ. |
| Find Hospital Parking | `js/games/parking.js` | Drive a foggy parkade and into a stall tonight's sign allows before 19:00, ahead of other cars. Bumping with the gas down is a crash. |

No patients are shown or harmed in any game.

## ECG sources

- Wave shapes: ECGSYN, McSharry PE, Clifford GD, Tarassenko L, Smith LA. IEEE Trans Biomed Eng 2003;50:289-294. https://physionet.org/content/ecgsyn/
- Fibrillation and flutter waves: Stridh M, Sörnmo L, 2001, as written in https://physionet.org/content/ecg-ppg-simulator-arrhythmia/ (Petrėnas and colleagues).
- Rates and intervals: https://litfl.com/ecg-library/
- Electrolytes: https://litfl.com/hyperkalaemia-ecg-library/ , hypokalaemia, hypercalcaemia and hypocalcaemia pages there, and Bussuri L and colleagues, F1000Research 2026 (ECGSim-Advanced).
- Set here, with no published model behind them: how large each electrolyte change is at each slider step between the published levels, the winding of torsades and its rate of 200, flutter wave size, the wide escape beat of 3rd degree block and the spread of AFib beat timing.

Each game has an **i** button with how to play, the pieces, the controls and, for the ECG games, the references (`js/guide.js`). It opens by itself on a first visit.

## Desktop

- **Notepad** keeps notes in My Documents.
- Drag on the desktop to select icons, right click for the desktop menu, and drag a window's edge or corner to resize it.
- **My Computer** has C: and D: drives saved in the browser (IndexedDB) on the visitor's device: folders, notes, uploads, downloads and pictures.
- **Control Panel** has Display (wallpapers, your own picture, colour scheme), Screen saver, Sounds and About.
- A **night shift clock** runs from 19:00 to 07:00 while you play (5, 10 or 15 minutes, set in Display). The sky goes from night to dawn and the shift ends.
- The **call room cat** lives on the taskbar; click to pet it.
- **Recycle Bin** is an Explorer window: deleted files go there and can be restored. Explorer has Back, Forward and Up, with its own navigation click. **NightGuard** also finds good things.
- The look is flat Windows XP (Luna blue frames, taskbar, green Start) over a hills wallpaper, without Aero shine.
- After 90 quiet seconds a bubble screen saver starts and pauses the front game. Any key or pointer move ends it.

## Code

- `js/kit.js`: the shared ready, playing, paused and over cycle, text and particles.
- `js/sprites.js`: all pixel art.
- `js/art.js`: shaded germs, tools and ward furniture for Germ Defense.
- `js/screensaver.js`: the bubbles.
- `js/app.js`: the desktop, windows, taskbar and saved scores.
- `js/drive.js`, `js/settings.js`, `js/sound.js`: storage, display and sound settings.
- `js/apps/`: My Computer, Control Panel and the antivirus Easter egg.
- The CRT effect is shelved: `js/settings.js` forces it off. The code below is kept for later.
- `js/crt.js` with `vendor/crt-lottes.glsl`: the CRT shader.
- `js/glass.js` with `vendor/html2canvas.min.js` (MIT, version 1.4.1): the whole desktop through the CRT shader.
- `assets/icons/`: desktop icons (see `LICENSE.txt` there).
- Each game only holds its own rules and drawing.

## Run and test

```bash
python3 -m http.server 8000
node tests/test.js
```

Raise the `?v=` number in `index.html` after changing a script or the stylesheet.
