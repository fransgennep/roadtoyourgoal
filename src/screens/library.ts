import { errorText, openDialog, toast } from '../app/dialog';
import { h } from '../app/dom';
import { field, options, simpleForm } from '../app/form';
import type { Session } from '../app/session';
import { addRun, addVideo, removeRun, removeVideo, setRunEnabled } from '../data/actions';
import { applyLibrary } from '../data/apply-library';
import type { UserDocument } from '../data/document';
import { RUN_TYPE, addCustomExercise, exerciseCount, hasExercises, libraryItems, loadLibrary, removeCustomExercise, saveSelection, youtubeId, type LibraryItem, type RunType } from '../data/library';
import { allFeedback, getCurrentWeek, getProfile, getWeek } from '../data/read';
import { effortText, formatPaceRange, qualityWorkout, repetitionTime } from '../domain/pace';
import { today } from '../domain/calendar';
import { CATEGORIES, categoryInfo, type Category } from '../domain/categories';
import { exerciseImage } from './exercise-image';

const GROUPS: Record<string, string> = { 'leg-core': 'Benen en billen', 'chest-arm': 'Bovenlichaam', core: 'Buik en rug', plyometrisch: 'Sprongen', own: 'Eigen oefeningen' };
const NAMES: Partial<Record<Category, string>> = { kracht: 'oefening', plyometrisch: 'oefening', thuisvideo: 'video' };
const TYPES = CATEGORIES.filter((c) => c.id !== 'rust');

let opened: Category | null = null;

/** Mijn oefeningen: zelf bepalen wat er wel en niet in je trainingen komt. Elke keuze wordt direct bewaard. */
export function libraryScreen(session: Session, back: () => void, redraw: () => void): Node {
  const { store, library, libraryError } = session;
  const planned = getProfile(store.document)?.schedule ?? [];
  const category = (opened ??= TYPES.find((c) => planned.includes(c.id))?.id ?? 'kracht');
  const items = libraryItems(store.document, library, category), active = items.filter((x) => x.enabled);
  const word = NAMES[category] ?? 'training';

  const apply = (change: (doc: UserDocument) => UserDocument = (doc) => doc) => {
    const count = (doc: UserDocument) => replaced(doc, category);
    const before = count(store.document), now = today();
    store.update((doc) => applyLibrary(change(doc), session.library, now, new Date().toISOString()));
    const after = count(store.document);
    if (after > before) toast(`${after - before} ${after - before === 1 ? 'training' : 'trainingen'} in je schema vervangen door iets vergelijkbaars.`);
    else if (after < before) toast('De oorspronkelijke training staat weer in je schema.');
    redraw();
  };

  /** Zet een selectie op het scherm en in de database. Mislukt dat, dan gaat hij terug. */
  const select = async (enabled: string[], count = exerciseCount(library, category)) => {
    const previous = { ...session.library };
    session.library = { ...previous, enabled: { ...previous.enabled, [category]: enabled }, counts: { ...previous.counts, [category]: count } };
    apply();
    try {
      await saveSelection(session.client, session.userId, category, enabled, hasExercises(category) ? count : 1);
    } catch (error) {
      session.library = previous;
      apply();
      toast(errorText(error));
    }
  };
  const toggle = (x: LibraryItem) => {
    if (x.enabled && active.length === 1) {
      toast(`Laat minstens één ${word} aan. Wil je dit helemaal niet doen? Kies dan een andere soort in je profiel.`);
      return redraw();
    }
    if (RUN_TYPE[category]) apply((doc) => setRunEnabled(doc, x.key, !x.enabled));
    else void select(items.filter((y) => (y === x ? !y.enabled : y.enabled)).map((y) => y.key));
  };
  const setGroup = (group: LibraryItem[], enabled: boolean) => {
    const next = items.filter((x) => (group.includes(x) ? enabled : x.enabled));
    if (next.length) void select(next.map((x) => x.key));
    else toast(`Laat minstens één ${word} aan.`);
  };

  const groups = [...new Set(items.map((x) => x.group))];
  const count = exerciseCount(library, category);
  return h('div', {},
    h('button', { type: 'button', className: 'back', onclick: back }, '‹ Terug naar mijn week'),
    h('section', { className: 'card' }, h('h2', {}, '💪 Mijn oefeningen'), h('p', { className: 'muted' }, 'Zet uit wat je niet wilt doen. Je keuze wordt direct bewaard en geldt ook voor je huidige schema.'),
      h('div', { className: 'category-tabs' }, ...TYPES.map((c) => {
        const all = libraryItems(store.document, library, c.id);
        const button = h('button', { type: 'button', className: c.id === category ? 'active' : '', onclick: () => { opened = c.id; redraw(); } }, h('span', {}, c.icon), h('span', {}, c.label), h('small', {}, `${all.filter((x) => x.enabled).length} van ${all.length}`));
        button.setAttribute('aria-pressed', String(c.id === category));
        return button;
      }))),
    h('section', { className: 'card library' },
      h('h2', {}, `${categoryInfo(category).icon} ${categoryInfo(category).label}`),
      !!libraryError && !RUN_TYPE[category] ? h('div', {}, h('p', { role: 'alert' }, libraryError), h('button', { type: 'button', onclick: () => location.reload() }, 'Opnieuw proberen'))
        : h('div', {},
          category === 'duurloop' && h('p', { className: 'muted' }, 'De afstand van je geplande duurlopen berekent de app. Deze lijst gebruik je bij vervangen en extra trainingen.'),
          category === 'thuisvideo' && !active.length && h('p', { className: 'warning' }, 'Zet minstens één video aan om een Video Training te krijgen.'),
          hasExercises(category) && counter(count, active.length, (n) => void select(items.filter((x) => x.enabled).map((x) => x.key), n)),
          ...groups.map((name) => {
            const group = items.filter((x) => x.group === name), on = group.filter((x) => x.enabled).length;
            return h('section', { className: 'library-group' },
              !!name && h('div', { className: 'section-head' }, h('h3', {}, GROUPS[name] ?? name), h('button', { type: 'button', className: 'plain small', onclick: () => setGroup(group, on < group.length) }, on < group.length ? 'Alles aan' : 'Alles uit')),
              ...group.map((x) => row(x, category, () => toggle(x), () => openDetails(x))));
          }),
          h('button', { type: 'button', className: 'plain', onclick: () => openAdd() }, `＋ Eigen ${word} toevoegen`))),
  );

  function openDetails(x: LibraryItem) {
    const src = category === 'thuisvideo' ? '' : exerciseImage(x.image);
    const removable = x.own || category === 'thuisvideo';
    const remove = h('button', { type: 'button', className: 'plain' }, 'Verwijderen');
    const dialog = openDialog(x.name,
      ...(src ? [h('img', { className: 'detail-image', src, alt: '' })] : []),
      ...(x.detail ? [h('p', {}, h('strong', {}, x.detail))] : []),
      h('p', {}, x.description || 'Geen omschrijving.'),
      ...(x.tips.length ? [h('ul', {}, ...x.tips.map((tip) => h('li', {}, tip)))] : []),
      ...(category === 'thuisvideo' && x.image ? [h('a', { href: `https://www.youtube.com/watch?v=${x.image}`, target: '_blank', rel: 'noopener noreferrer' }, '▶ Bekijk op YouTube')] : []),
      ...(removable ? [remove] : []));
    remove.onclick = async () => {
      if (x.enabled && active.length === 1 && category !== 'thuisvideo') return toast(`Laat minstens één ${word} aan.`);
      remove.disabled = true;
      try {
        if (RUN_TYPE[category]) apply((doc) => removeRun(doc, x.key));
        else if (category === 'thuisvideo') {
          store.update((doc) => removeVideo(doc, x.image));
          await select(items.filter((y) => y.enabled && y !== x).map((y) => y.key));
        } else {
          await removeCustomExercise(session.client, session.userId, category, x.name);
          session.library = { ...session.library, custom: session.library.custom.filter((c) => c.category !== category || c.name !== x.name) };
          await select(items.filter((y) => y.enabled && y !== x).map((y) => y.key));
        }
        dialog.close();
      } catch (error) {
        remove.disabled = false;
        toast(errorText(error));
      }
    };
  }

  function openAdd() {
    const run = RUN_TYPE[category];
    if (run) return openAddRun(run);
    const name = h('input', { type: 'text', name: 'name', maxLength: 160 }), description = h('input', { type: 'text', name: 'description', maxLength: 300 }), url = h('input', { type: 'url', name: 'url', placeholder: 'https://www.youtube.com/watch?v=…' });
    const form = simpleForm('Toevoegen', [field('Naam', name, category === 'wandelen' || category === 'fietsen' ? 'Bijvoorbeeld: 50 min rustig door het bos.' : ''), ...(category === 'thuisvideo' ? [field('YouTube-link', url)] : []), field('Omschrijving (optioneel)', description)], () => {
      const title = name.value.trim(), video = youtubeId(url.value.trim());
      if (!title) throw new Error('Vul een naam in.');
      if (items.some((x) => x.name.toLowerCase() === title.toLowerCase())) throw new Error('Deze naam staat al in je lijst.');
      const enabled = active.map((x) => x.key);
      if (category === 'thuisvideo') {
        if (!video) throw new Error('Vul een geldige YouTube-link in.');
        store.update((doc) => addVideo(doc, video, title, description.value.trim()));
        dialog.close();
        void select([...enabled.filter((x) => x !== `video:personal-${video}`), `video:personal-${video}`]);
        return;
      }
      dialog.close();
      addCustomExercise(session.client, session.userId, category, title, description.value.trim())
        .then(async () => { session.library = await loadLibrary(session.client, session.userId); await select([...enabled, title]); })
        .catch((error) => toast(errorText(error)));
    });
    const dialog = openDialog(`Eigen ${word}`, form);
  }

  /** Losse velden in plaats van vrije tekst: zo kan de app er altijd een tempo en beoordeling bij maken. */
  function openAddRun(type: RunType) {
    const number = (name: string, value: string, step: string) => h('input', { type: 'number', name, min: '0', step, value, inputMode: 'decimal' });
    const repeats = number('repeats', type === 'interval' ? '6' : '1', '1'), amount = number('amount', type === 'interval' ? '3' : '20', '0.1');
    const unit = h('select', { name: 'unit' }, ...options([['min', 'minuten'], ['m', 'meter'], ['km', 'kilometer'], ['sec', 'seconden']]));
    const hill = h('input', { type: 'checkbox', name: 'hill' });
    const preview = h('p', { className: 'warning', role: 'status' });
    const show = () => {
      const profile = getProfile(store.document), title = titleOf();
      preview.hidden = !title || type === 'duurloop' || !profile;
      if (!title || type === 'duurloop' || !profile) return;
      const work = qualityWorkout(profile, getCurrentWeek(store.document, today()), type, allFeedback(store.document), title);
      preview.textContent = work.target ? `Jouw tempo: ${[formatPaceRange(work.target), repetitionTime(work)].filter(Boolean).join(', ofwel ')}` : effortText(work);
    };
    const form = simpleForm('Toevoegen', [...(type === 'duurloop' ? [] : [field('Aantal herhalingen', repeats)]), field('Hoe lang of hoe ver', amount), field('Eenheid', unit), ...(type === 'duurloop' ? [] : [h('label', { className: 'switch-row' }, hill, 'Heuvelop')]), preview], () => {
      const title = titleOf();
      if (!title) throw new Error('Vul geldige getallen in.');
      if (items.some((x) => x.name === title)) throw new Error('Deze training staat al in je lijst.');
      dialog.close();
      apply((doc) => addRun(doc, `personal-${crypto.randomUUID()}`, type, title));
    });
    form.oninput = show;
    show();
    const dialog = openDialog('Eigen training', form);

    function titleOf(): string | null {
      const n = type === 'duurloop' ? 1 : Number(repeats.value), size = Number(amount.value);
      if (!Number.isInteger(n) || n < 1 || n > 50 || !(size > 0) || size > 5000) return null;
      const length = `${String(size).replace('.', ',')} ${unit.value}`;
      return type === 'duurloop' ? `${length} rustige duurloop` : `${n > 1 ? `${n} × ${length}` : `${length}${type === 'tempo' ? ' tempo' : ''}`}${hill.checked ? ' heuvelop' : ''}`;
    }
  }
}

/** Aantal dagen waarop de app zelf een uitgezette training heeft vervangen. */
function replaced(doc: UserDocument, category: Category): number {
  const profile = getProfile(doc);
  if (!profile) return 0;
  return Array.from({ length: profile.weeks }, (_, i) => getWeek(doc, i + 1, today())).flat().flatMap((d) => d.trainings).filter((t) => t.category === category && t.replaces !== null).length;
}

function counter(count: number, available: number, onChange: (n: number) => void): Node {
  const button = (text: string, label: string, n: number) => h('button', { type: 'button', className: 'icon-button', ariaLabel: label, disabled: n < 1 || n > 12, onclick: () => onChange(n) }, text);
  return h('div', {}, h('div', { className: 'counter' }, h('span', {}, h('strong', {}, 'Oefeningen per training'), h('small', {}, `Willekeurig gekozen uit de ${available} die aan staan.`)), button('−', 'Minder oefeningen', count - 1), h('output', {}, String(count)), button('+', 'Meer oefeningen', count + 1)),
    available < count && h('p', { className: 'warning' }, `Er staan er maar ${available} aan, dus je krijgt er ook maar ${available}.`));
}

function row(x: LibraryItem, category: Category, toggle: () => void, details: () => void): Node {
  const src = category === 'thuisvideo' ? x.image && `https://img.youtube.com/vi/${x.image}/default.jpg` : exerciseImage(x.image);
  const box = h('input', { type: 'checkbox', className: 'switch', checked: x.enabled, ariaLabel: `${x.name} gebruiken`, onchange: toggle });
  box.setAttribute('role', 'switch');
  const hasDetails = !!x.description || !!src || x.own;
  const text = h('span', {}, h('strong', {}, x.name), !!x.detail && h('small', {}, x.detail), x.own && h('small', {}, 'Zelf toegevoegd'));
  return h('div', { className: `library-row${x.enabled ? '' : ' is-off'}` },
    hasDetails ? h('button', { type: 'button', className: 'library-item', onclick: details }, !!src && h('img', { src, alt: '', loading: 'lazy' }), text) : h('div', { className: 'library-item' }, text), box);
}
