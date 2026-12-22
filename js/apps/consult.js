// Quick Consult: name the diagnosis, the sooner the better. The patients are
// made up; each answer and teaching line follows the published source shown.
(function (root) {
  'use strict';

  const A = root.Arcade;
  A.apps = A.apps || {};

  // options[0] is the answer; they are shuffled on screen.
  const CASES = [
    {
      clues: [
        'Throbbing one-sided headache.',
        'Six attacks, about a day each.',
        'Nausea. Normal exam.'
      ],
      options: ['Migraine without aura', 'Tension-type headache', 'Cluster headache', 'Medication-overuse headache'],
      why: 'Five or more attacks of 4 to 72 hours, with typical pain plus nausea or light and sound sensitivity.',
      source: 'ICHD-3, 1.1 Migraine without aura',
      url: 'https://ichd-3.org/1-migraine/1-1-migraine-without-aura/'
    },
    {
      clues: [
        'Sudden big toe pain overnight.',
        'Red and swollen.',
        'Urate 520 micromol/L.'
      ],
      options: ['Gout', 'Septic arthritis', 'Calcium pyrophosphate disease', 'Cellulitis'],
      why: 'Urate of 360 micromol/L (6 mg/dL) or more confirms the clinical picture.',
      source: 'NICE NG219, Gout: diagnosis and management (2022)',
      url: 'https://www.nice.org.uk/guidance/ng219'
    },
    {
      clues: [
        'Type 1 diabetes, vomiting.',
        'Missed insulin, deep breathing.',
        'Glucose 24, ketones 5.2, pH 7.18.'
      ],
      options: ['Diabetic ketoacidosis', 'Hyperosmolar hyperglycaemic state', 'Gastroenteritis', 'Alcoholic ketoacidosis'],
      why: 'High glucose or diabetes, plus ketones, plus acidosis.',
      source: 'ADA/EASD/JBDS/AACE/DTS consensus on hyperglycaemic crises (2024)',
      url: 'https://doi.org/10.2337/dci24-0032'
    },
    {
      clues: [
        'Pain moved from navel to lower right.',
        'Rebound tenderness.',
        'Fever, raised white cells and CRP.'
      ],
      options: ['Acute appendicitis', 'Gastroenteritis', 'Kidney stone', 'Crohn\u2019s disease flare'],
      why: 'Score the risk (AIR or AAS); image if intermediate.',
      source: 'WSES Jerusalem guidelines on acute appendicitis (2020 update)',
      url: 'https://doi.org/10.1186/s13017-020-00306-3'
    },
    {
      clues: [
        'Brief spinning on rolling over in bed.',
        'Hearing unchanged.',
        'Dix-Hallpike: torsional, upbeating nystagmus.'
      ],
      options: ['Benign paroxysmal positional vertigo', 'Vestibular neuritis', 'M\u00e9ni\u00e8re\u2019s disease', 'Posterior circulation stroke'],
      why: 'That nystagmus on Dix-Hallpike means posterior canal BPPV.',
      source: 'AAO-HNSF guideline on BPPV (2017 update)',
      url: 'https://doi.org/10.1177/0194599816689667'
    }
  ];

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const shuffle = list => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const points = n => `${n} point${n === 1 ? '' : 's'}`;

  function view(box) {
    const root = el('div', { className: 'consult' });
    box.append(root);
    let cases, number, score;

    function start() {
      cases = shuffle(CASES);
      number = 0;
      score = 0;
      show();
    }

    function show() {
      const item = cases[number];
      let shown = 1;
      const clues = el('ol', { className: 'consult-clues' }, el('li', { textContent: item.clues[0] }));
      const more = el('button', { type: 'button', className: 'btn consult-more' });
      const label = () => { more.textContent = `Another clue (now worth ${points(4 - shown)})`; };
      const answers = el('div', { className: 'consult-answers' });
      const after = el('div', { className: 'consult-after' });
      after.setAttribute('aria-live', 'polite');
      label();
      const top = el('p', { className: 'consult-top' });
      const tally = () => { top.textContent = `Patient ${number + 1} of ${cases.length} \u00b7 ${points(score)}`; };
      tally();

      more.addEventListener('click', () => {
        clues.append(el('li', { textContent: item.clues[shown] }));
        shown += 1;
        label();
        more.hidden = shown === item.clues.length;
      });

      for (const option of shuffle(item.options)) {
        const button = el('button', { type: 'button', className: 'btn', textContent: option });
        button.addEventListener('click', () => {
          const right = option === item.options[0];
          const won = right ? 4 - shown : 0;
          score += won;
          tally();
          more.hidden = true;
          for (const other of answers.children) {
            other.disabled = true;
            if (other.textContent === item.options[0]) other.classList.add('is-right');
          }
          if (!right) button.classList.add('is-wrong');
          A.sfx(right ? 'good' : 'error');
          const next = el('button', { type: 'button', className: 'btn primary', textContent: number + 1 < cases.length ? 'Next patient' : 'Finish round' });
          next.addEventListener('click', () => {
            number += 1;
            if (number < cases.length) show(); else finish();
          });
          after.append(
            el('p', {}, el('strong', { textContent: right ? `Yes, ${points(won)}.` : `It was ${item.options[0].charAt(0).toLowerCase()}${item.options[0].slice(1)}.` })),
            el('p', { textContent: item.why }),
            el('p', { className: 'consult-source' }, 'Source: ', el('a', { href: item.url, target: '_blank', rel: 'noopener', textContent: item.source })),
            next);
          next.scrollIntoView({ block: 'nearest' });
        });
        answers.append(button);
      }

      root.replaceChildren(
        top, clues, more, answers, after);
      root.scrollIntoView({ block: 'start' });
    }

    function finish() {
      const again = el('button', { type: 'button', className: 'btn primary', textContent: 'New round' });
      again.addEventListener('click', start);
      root.replaceChildren(
        el('h2', { textContent: `${score} of ${cases.length * 3} points` }),
        el('p', { textContent: 'Every patient was seen. Go and have some water.' }),
        again);
    }

    root.append(
      el('h2', { textContent: 'Quick Consult' }),
      el('p', { textContent: 'Five patients. Name the diagnosis: the fewer clues you need, the more points.' }),
      el('p', { className: 'consult-source', textContent: 'The patients are made up. This is for fun and learning, not medical advice.' }));
    const go = el('button', { type: 'button', className: 'btn primary', textContent: 'See first patient' });
    go.addEventListener('click', start);
    root.append(go);

    return { pause() {}, update() {} };
  }

  A.apps.consult = { id: 'consult', title: 'Quick Consult', icon: 'consult', app: true, view, cases: CASES };
})(window);
