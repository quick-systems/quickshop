import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');
const { LOCALES, LOCALE_CODES } = await load('lib/locales.js');

// The picker with just enough of React to click and type in it: state lives between renders, effects do not run.
async function mount(props, { href = 'https://quickshop.test/docs' } = {}) {
  const cells = [];
  let at = 0;
  let dirty = false;
  const calls = [];
  const globals = {
    document: { cookie: '' },
    window: { location: { protocol: 'https:', href } },
  };
  const react = {
    useState(initial) {
      const i = at++;
      if (!(i in cells)) cells[i] = initial;
      return [cells[i], (value) => {
        if (cells[i] !== value) dirty = true;
        cells[i] = value;
      }];
    },
    useRef: () => (cells[at] ??= { current: null }, cells[at++]),
    useId: () => 'id',
    useEffect: () => {},
    useLayoutEffect: () => {},
    useOptimistic: (value) => [value, (next) => calls.push(['show', next])],
    useTransition: () => [false, (run) => run()],
  };
  const { default: LanguagePicker } = await load('components/i18n/LanguagePicker.js', {
    jsx: true,
    globals,
    mocks: {
      'react/jsx-runtime': jsxRuntime(),
      react,
      'next/navigation': { useRouter: () => ({ refresh: () => calls.push(['refresh']), replace: (to) => calls.push(['replace', to]) }) },
      '@/components/dash/ui': { focusRing: '' },
    },
  });
  const render = () => {
    let tree;
    do {
      dirty = false;
      at = 0;
      tree = LanguagePicker(props);
    } while (dirty);
    return tree;
  };
  const all = (match) => {
    const found = [];
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== 'object') return;
      if (typeof node.type === 'function') return walk(node.type(node.props));
      if (match(node)) found.push(node);
      walk(node.props?.children);
    };
    walk(render());
    return found;
  };
  const role = (name) => all((node) => node.props.role === name);
  const picker = {
    calls,
    globals,
    all,
    button: () => all((node) => node.type === 'button')[0],
    options: () => role('option'),
    names: () => role('option').map((option) => option.props.id.replace('id-', '')),
    filter: () => role('combobox')[0],
    active: () => role('combobox')[0].props['aria-activedescendant']?.replace('id-', ''),
    list: () => role('listbox')[0],
    status: () => role('status')[0],
    open: () => picker.button().props.onClick(),
    type: (value) => picker.filter().props.onChange({ target: { value } }),
    press: (key, extra = {}) => {
      const event = { key, target: {}, prevented: false, preventDefault: () => (event.prevented = true), ...extra };
      all((node) => node.props.popover === 'manual')[0].props.onKeyDown(event);
      return event;
    },
  };
  return picker;
}

const text = (node) => (Array.isArray(node) ? node.map(text).join('') : typeof node === 'string' ? node : node?.props ? text(node.props.children) : '');

test('one picker everywhere: the homepage header, the docs, the dashboard menu and the store language', async () => {
  const header = await read('components/Header.js');
  assert.equal(header.match(/<LanguagePicker value=\{lang\} label=\{copy\.language\} /g)?.length, 2, 'desktop header and mobile menu');
  assert.match(await read('components/HeaderDash.js'), /<LanguagePicker value=\{t\.lang\} label=\{t\("Dashboard language"\)\}/);
  assert.match(await read('components/docs/DocsShell.js'), /<LanguagePicker value=\{lang\} label=\{ui\.language\}/);
  assert.match(await read('app/app/shop/[id]/setup/page.js'), /<LanguagePicker value=\{draft\.locale\} onChange=\{update\("locale"\)\} label=\{t\("Store language"\)\} variant="field"/);
  assert.match(await read('app/app/new/page.js'), /<LanguagePicker value=\{locale\} onChange=\{pickLocale\} label=\{t\("Store language"\)\} variant="field"/);
  for (const path of ['components/home/LanguageSelect.js', 'components/home/LanguageToggle.js', 'components/LanguageSelect.js']) {
    await assert.rejects(stat(new URL(`../src/${path}`, import.meta.url)), path);
  }
  // The cookie is written in one place.
  for (const path of ['components/i18n/LanguagePicker.js', 'components/docs/DocsShell.js', 'components/Header.js', 'components/HeaderDash.js']) {
    assert.doesNotMatch(await read(path), /document\.cookie/, path);
  }
});

test('the picker lists the 19 languages with their code, their own name and their English name, the current one selected', async () => {
  const picker = await mount({ value: 'pl', label: 'Język' });
  assert.equal(picker.button().props['aria-label'], 'Język: Polski');
  assert.equal(picker.button().props['aria-expanded'], false);
  assert.equal(picker.options().length, 0);
  picker.open();
  assert.equal(picker.button().props['aria-expanded'], true);
  assert.deepEqual(picker.names(), [...LOCALE_CODES]);
  assert.deepEqual(picker.options().map(text), [...LOCALES].map((locale) => `${locale.code.toUpperCase()}${locale.label}${locale.code === 'en' ? '' : locale.english}`));
  assert.deepEqual(picker.options().filter((option) => option.props['aria-selected']).map((option) => option.props.id), ['id-pl']);
  assert.equal(picker.active(), 'pl', 'opens on the current language');
  assert.equal(picker.list().props['aria-activedescendant'], 'id-pl');
  assert.equal(picker.filter().props['aria-controls'], picker.list().props.id);
});

test('a choice of the site\'s language saves qs_lang for a year, drops ?lang= and renders the page again', async () => {
  const picker = await mount({ value: 'en', label: 'Language' }, { href: 'https://quickshop.test/docs?lang=en&x=1#plugin' });
  picker.open();
  picker.options().find((option) => option.props.id === 'id-de').props.onClick();
  assert.equal(picker.globals.document.cookie, 'qs_lang=de; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
  assert.deepEqual(picker.calls, [['show', 'de'], ['replace', '/docs?x=1#plugin'], ['refresh']]);
  assert.equal(picker.button().props['aria-expanded'], false, 'the list closes');

  const plain = await mount({ value: 'en', label: 'Language' });
  plain.open();
  plain.options()[0].props.onClick();
  assert.equal(plain.globals.document.cookie, '', 'the current language saves nothing');
  assert.deepEqual(plain.calls, []);
  plain.open();
  plain.options().at(-1).props.onClick();
  assert.deepEqual(plain.calls, [['show', 'ja'], ['refresh']]);
});

test('with onChange it is a form control: it reports the choice and touches neither the cookie nor the page', async () => {
  const chosen = [];
  const picker = await mount({ value: 'pl', label: 'Store language', variant: 'field', onChange: (code) => chosen.push(code) });
  assert.equal(text(picker.button()), 'PLPolski');
  picker.open();
  picker.press('ArrowDown');
  picker.press('Enter');
  assert.deepEqual(chosen, ['de']);
  assert.equal(picker.globals.document.cookie, '');
  assert.deepEqual(picker.calls, []);
  assert.equal((await mount({ value: 'pl', label: 'x', disabled: true })).button().props.disabled, true);
});

test('the keyboard walks the list, and Enter in the filter never submits the form around it', async () => {
  const chosen = [];
  const picker = await mount({ value: 'en', label: 'Language', onChange: (code) => chosen.push(code) });
  picker.button().props.onKeyDown({ key: 'ArrowDown', preventDefault() {} });
  assert.equal(picker.active(), 'en', 'an arrow opens the list');
  picker.press('ArrowUp');
  assert.equal(picker.active(), 'ja', 'wraps around');
  picker.press('ArrowDown');
  picker.press('End');
  assert.equal(picker.active(), 'ja');
  picker.press('Home');
  assert.equal(picker.active(), 'en');
  assert.equal(picker.press('Enter', { nativeEvent: { isComposing: true } }).prevented, false, 'Enter that ends an input method composition picks nothing');
  assert.equal(picker.press('Enter').prevented, true);
  assert.deepEqual(chosen, [], 'the current one changes nothing');
  assert.equal(picker.button().props['aria-expanded'], false);
  picker.open();
  assert.equal(picker.press('Tab').prevented, false, 'Tab closes the list and moves on');
  assert.equal(picker.button().props['aria-expanded'], false);
  picker.open();
  picker.type('zzz');
  assert.equal(picker.press('Enter').prevented, true);
  assert.deepEqual(chosen, []);
});

test('the filter finds a language by its own name, its English name or its code, accents or not', async () => {
  const picker = await mount({ value: 'pl', label: 'Language' });
  picker.open();
  for (const [query, names, active] of [
    ['cestina', ['cs'], 'cs'],
    ['CZE', ['cs'], 'cs'],
    ['Türk', ['tr'], 'tr'],
    ['turkce', ['tr'], 'tr'],
    ['日本', ['ja'], 'ja'],
    ['українська', ['uk'], 'uk'],
    ['brasil', ['pt'], 'pt'],
    ['romana', ['ro'], 'ro'],
  ]) {
    picker.type(query);
    assert.deepEqual(picker.names(), names, query);
    assert.equal(picker.active(), active, query);
  }
  // Several match "de": the exact code is the one Enter picks.
  picker.type('de');
  assert.ok(picker.names().length > 1);
  assert.equal(picker.active(), 'de');
  picker.type('sl');
  assert.equal(picker.active(), 'sk');
  picker.type('zzz');
  assert.deepEqual(picker.names(), []);
  assert.equal(picker.active(), undefined);
  assert.equal(picker.status().props.children, '0 / 19');
  picker.type('');
  assert.equal(picker.names().length, 19);
  assert.equal(picker.active(), 'pl', 'an empty filter is back on the current language');
});

test('inherit adds a first option with the value null', async () => {
  const chosen = [];
  const picker = await mount({ value: null, label: 'Language', variant: 'field', inherit: { label: 'Same as the store' }, onChange: (code) => chosen.push(code) });
  assert.equal(picker.button().props['aria-label'], 'Language: Same as the store');
  picker.open();
  assert.equal(picker.names().length, 20);
  assert.equal(picker.names()[0], 'inherit');
  assert.equal(picker.active(), 'inherit');
  assert.equal(picker.options()[0].props['aria-selected'], true);
  picker.type('store');
  assert.deepEqual(picker.names(), ['inherit']);
  assert.equal(picker.active(), 'inherit');
  picker.type('de');
  picker.press('Enter');
  const set = await mount({ value: 'de', label: 'Language', inherit: { label: 'Same as the store' }, onChange: (code) => chosen.push(code) });
  set.open();
  assert.equal(set.active(), 'de');
  set.options()[0].props.onClick();
  assert.deepEqual(chosen, ['de', null]);
});

test('the menu opens where there is room and stays on a 320px screen', async () => {
  const { menuPosition } = await load('lib/menu-position.js');
  const view = { top: 0, left: 0, right: 320, bottom: 568 };
  const rect = (left, top, width = 72, height = 36) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const at = (button, extra) => ({ ...menuPosition({ button, view, width: 288, height: 352, ...extra }) });
  assert.deepEqual(at(rect(200, 16), { align: 'right' }), { side: 'bottom', width: 288, left: 8, maxHeight: 352, edge: 60 });
  assert.deepEqual(at(rect(200, 500), { align: 'right' }), { side: 'top', width: 288, left: 8, maxHeight: 352, edge: 492 }, 'no room below');
  assert.equal(at(rect(200, 500), { placement: 'top' }).side, 'top');
  assert.equal(at(rect(200, 40), { placement: 'top' }).side, 'bottom', 'no room above');
  assert.equal(at(rect(16, 260)).maxHeight, 256, 'the list shrinks to the room there is');
  assert.equal(at(rect(16, 16, 400)).width, 288);
  assert.equal(at(rect(16, 16), { width: 400 }).width, 304);
  assert.equal(menuPosition({ button: rect(200, -60), view, width: 288, height: 352 }), null, 'scrolled away');
  assert.equal(menuPosition({ button: rect(0, 0, 0, 0), view, width: 288, height: 352 }), null, 'hidden');
});

test('the menu is a popover that keeps its scrolling to itself and stands still under reduced motion', async () => {
  const source = await read('components/i18n/LanguagePicker.js');
  assert.match(source, /popover="manual"/);
  assert.match(source, /overscroll-contain/);
  const css = await read('app/globals.css');
  const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) \{[^@]*\.qs-menu\[data-closing\][^@]*/)?.[0] ?? '';
  assert.match(reduced, /\.qs-menu \{ animation: none; \}/);
  assert.match(reduced, /visibility: hidden/);
});
