import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { jsxRuntime, load } from './helpers/load.mjs';

const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');

const THEMES = [
  { value: 'aurora', label: 'Aurora' },
  { value: 'blocky', label: 'Blocky' },
  { value: 'fjord', label: 'Fjord' },
  { value: 'forge', label: 'Forge', note: 'Pro' },
];

// The menu with just enough of React to click and type in it: state lives between renders, effects do not run.
async function mount(props) {
  const cells = [];
  let at = 0;
  let dirty = false;
  const chosen = [];
  const react = {
    useState(initial) {
      const i = at++;
      if (!(i in cells)) cells[i] = initial;
      return [cells[i], (value) => {
        if (cells[i] !== value) dirty = true;
        cells[i] = value;
      }];
    },
    useRef: (initial) => (cells[at] ??= { current: initial }, cells[at++]),
    useId: () => 'id',
    useEffect: () => {},
    useLayoutEffect: () => {},
  };
  const { default: SelectMenu } = await load('components/ui/SelectMenu.js', {
    jsx: true,
    globals: { document: {}, window: {} },
    mocks: { 'react/jsx-runtime': jsxRuntime(), react },
  });
  const all = (match) => {
    const found = [];
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== 'object') return;
      if (typeof node.type === 'function') return walk(node.type(node.props));
      if (match(node)) found.push(node);
      walk(node.props?.children);
    };
    let tree;
    do {
      dirty = false;
      at = 0;
      tree = SelectMenu({ options: THEMES, label: 'Theme', onChange: (value) => chosen.push(value), ...props });
    } while (dirty);
    walk(tree);
    return found;
  };
  const list = () => all((node) => node.props.role === 'listbox')[0];
  const button = () => all((node) => node.type === 'button')[0];
  let clock = 10_000;
  return {
    chosen,
    list,
    button,
    options: () => all((node) => node.props.role === 'option'),
    isOpen: () => button().props['aria-expanded'],
    active: () => THEMES[Number(list().props['aria-activedescendant'].replace('id-', ''))].value,
    press(key, { after = 1000, on = list(), ...extra } = {}) {
      clock += after;
      const event = { key, timeStamp: clock, prevented: false, preventDefault: () => (event.prevented = true), ...extra };
      on.props.onKeyDown(event);
      return event;
    },
  };
}

test('the button names the chosen option and opens a listbox with it selected', async () => {
  const menu = await mount({ value: 'fjord' });
  assert.equal(menu.button().props['aria-label'], 'Theme: Fjord');
  assert.equal(menu.button().props['aria-haspopup'], 'listbox');
  assert.equal(menu.list(), undefined);
  menu.button().props.onClick();
  assert.equal(menu.isOpen(), true);
  assert.equal(menu.active(), 'fjord');
  assert.deepEqual(menu.options().map((option) => option.props['aria-selected']), [false, false, true, false]);
});

test('a click reports the choice once and closes; the chosen option again changes nothing', async () => {
  const menu = await mount({ value: 'aurora' });
  menu.button().props.onClick();
  menu.options()[1].props.onClick();
  assert.deepEqual(menu.chosen, ['blocky']);
  assert.equal(menu.isOpen(), false);
  menu.button().props.onClick();
  menu.options()[0].props.onClick();
  assert.deepEqual(menu.chosen, ['blocky']);
});

test('the keys of a native select work: arrows, Home, End, Enter, Space and Tab', async () => {
  const menu = await mount({ value: 'aurora' });
  assert.equal(menu.press('ArrowDown', { on: menu.button() }).prevented, true);
  assert.equal(menu.isOpen(), true);
  menu.press('ArrowUp');
  assert.equal(menu.active(), 'aurora');
  menu.press('End');
  assert.equal(menu.active(), 'forge');
  menu.press('ArrowDown');
  assert.equal(menu.active(), 'forge');
  menu.press('Home');
  menu.press('ArrowDown');
  assert.equal(menu.press('Enter').prevented, true);
  assert.deepEqual(menu.chosen, ['blocky']);
  menu.button().props.onClick();
  menu.press('End');
  menu.press(' ');
  assert.deepEqual(menu.chosen, ['blocky', 'forge']);
  menu.button().props.onClick();
  menu.press('End');
  assert.equal(menu.press('Tab').prevented, false);
  assert.equal(menu.isOpen(), false);
  assert.deepEqual(menu.chosen, ['blocky', 'forge']);
});

test('letters find an option: a word typed quickly, or the same letter to go through them', async () => {
  const menu = await mount({ value: 'aurora' });
  menu.button().props.onClick();
  menu.press('f');
  assert.equal(menu.active(), 'fjord');
  menu.press('f');
  assert.equal(menu.active(), 'forge');
  menu.press('b');
  assert.equal(menu.active(), 'blocky');
  menu.press('f');
  menu.press('o', { after: 100 });
  assert.equal(menu.active(), 'forge');
  assert.equal(menu.press('a', { metaKey: true }).prevented, false);
  assert.equal(menu.active(), 'forge');
});

test('the homepage has no native select, and a press inside the demo store closes an open menu', async () => {
  const files = (await readdir(new URL('../src/components/home/', import.meta.url), { recursive: true })).filter((file) => file.endsWith('.js'));
  assert.ok(files.length > 5);
  for (const file of files) assert.doesNotMatch(await read(`components/home/${file}`), /<select\b/, file);
  const menu = await read('components/ui/menu.js');
  assert.match(menu, /activeElement\?\.tagName === "IFRAME"/);
  assert.match(menu, /window\.removeEventListener\("blur", onBlur\)/);
});
