import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const css = await load('lib/theme-css.js');
const check = (source, options) => css.checkCustomCss(source, options);

function rejects(source, pattern, options) {
  const result = check(source, options);
  assert.equal(result.ok, false, `expected rejection: ${String(source).slice(0, 80)}`);
  assert.equal(result.css, '');
  if (pattern) assert.ok(result.errors.some((error) => pattern.test(error)), `${String(source).slice(0, 60)} => ${result.errors.join(' | ')}`);
}

test('scoped custom CSS from the contract passes and comes back normalised', () => {
  const source = `
    /* signature */
    .qs-store{--qs-bg:#070f0d;background:radial-gradient(760px 360px at 12% -120px,rgba(13,148,136,.34),transparent 62%),#070f0d}
    .qs-store[data-hero="gradient"]   .qs-title{background:linear-gradient(92deg,#2dd4bf,#e8fff8 62%);-webkit-background-clip:text;background-clip:text;color:transparent}
    .qs-store .qs-header::after{content:"";position:absolute;inset:-40px 0 auto;z-index:0;pointer-events:none}
    .qs-store .qs-grid > .qs-card:nth-child(2n+1):hover{transform:translateY(calc(-1 * var(--qs-lift, 4px)))}
    @media (max-width: 640px) and (prefers-reduced-motion:reduce){.qs-store .qs-card{transition:none}}
  `;
  const result = check(source);
  assert.deepEqual([...result.errors], []);
  assert.equal(result.ok, true);
  assert.ok(result.css.includes('.qs-store[data-hero="gradient"] .qs-title{'));
  assert.ok(result.css.includes('.qs-store .qs-grid>.qs-card:nth-child(2n+1):hover{'));
  assert.ok(result.css.includes('@media (max-width:640px) and (prefers-reduced-motion:reduce){.qs-store .qs-card{transition:none}}'));
  assert.ok(!result.css.includes('signature'));
  assert.equal(check('').ok, true);
  assert.equal(check(undefined).css, '');
});

test('selectors must start with .qs-store and use only contract classes', () => {
  rejects('body{display:none}', /must start with \.qs-store|element selector body/);
  rejects('.qs-card{color:red}', /must start with \.qs-store/);
  rejects('html .qs-store{color:red}', /must start with \.qs-store|not allowed/);
  rejects('.qs-store .evil{color:red}', /not part of the storefront DOM contract/);
  rejects('.qs-store, body{color:red}', /element selector body/);
  rejects('.qs-store, .qs-card{color:red}', /must start with \.qs-store/);
  rejects('.qs-store *{color:red}', /universal/);
  rejects('.qs-store #root{color:red}', /id selectors/);
  rejects('.qs-store div{color:red}', /element selector div/);
  rejects('.qs-store .qs-card::selection{color:red}', /pseudo-element/);
  rejects('.qs-store .qs-card::after .qs-btn{color:red}', /pseudo-element must be the last/);
  rejects('.qs-store:root{color:red}', /not allowed/);
});

test(':is(), :where(), :not() and :has() cannot smuggle an unscoped selector', () => {
  rejects(':is(.qs-store, body) .qs-card{color:red}', /functional or global pseudo-class/);
  rejects('.qs-store :where(body){color:red}', /functional or global pseudo-class/);
  rejects('.qs-store .qs-card:not(.x){color:red}', /functional or global pseudo-class/);
  rejects('.qs-store:has(input){color:red}', /functional or global pseudo-class/);
  rejects('.qs-store .qs-card:-webkit-any(.a){color:red}', /functional or global pseudo-class/);
  rejects('.qs-store .qs-card:nth-child(n of .x){color:red}', /not allowed/);
});

test('attribute selectors are limited to contract data attributes and values', () => {
  rejects('.qs-store input[value^="a"]{background:red}', /attribute selector/);
  rejects('.qs-store a[href*="stripe"]{color:red}', /attribute selector/);
  rejects('.qs-store [data-x="1"]{color:red}', /not part of the storefront DOM contract/);
  rejects('.qs-store[data-hero="evil"]{color:red}', /not allowed for data-hero/);
  rejects('.qs-store[data-hero~="gradient"]{color:red}', /attribute selector/);
  rejects('.qs-store[data-hero="a"],[data-hero="b"]{color:red}', /not allowed for data-hero|must start/);
  assert.equal(check('.qs-store [data-section="topBuyers"] .qs-top-card{border-radius:4px}').ok, true);
});

test('only @media with allowlisted features is accepted and it cannot nest', () => {
  for (const source of [
    '@import "https://evil.example/x.css";',
    '@import url(//evil.example/x.css);',
    '@font-face{font-family:x;src:local(x)}',
    '@keyframes spin{from{opacity:0}to{opacity:1}}',
    '@supports (display:grid){.qs-store{color:red}}',
    '@namespace svg url(http://www.w3.org/2000/svg);',
    '@charset "utf-8";',
    '@layer x{.qs-store{color:red}}',
    '@container (min-width:1px){.qs-store{color:red}}',
  ]) rejects(source, /at-rule|not allowed/);
  rejects('@media (min-width:1px){@media (max-width:2px){.qs-store{color:red}}}', /nested at-rules/);
  rejects('@media (min-width:1px){@supports (x:y){.qs-store{color:red}}}', /nested at-rules|not allowed/);
  rejects('@media print{.qs-store{color:red}}', /not allowed/);
  rejects('@media (min-resolution:2dppx){.qs-store{color:red}}', /not allowed/);
  rejects('@media (max-width:99999px){.qs-store{color:red}}', /pixel value/);
  rejects('@media screen{.qs-store{color:red}', /missing its closing/);
  rejects('.qs-store{color:red}}', /unexpected \}/);
  rejects('.qs-store{.qs-card{color:red}}', /nested blocks/);
});

test('values cannot load resources, run script or break out of the style element', () => {
  for (const [source, pattern] of [
    ['.qs-store{background:url(https://evil.example/t.png)}', /url/],
    ['.qs-store{background:URL( "//evil.example/t" )}', /quoted strings|url/],
    ['.qs-store{background-image:image-set("x.png" 1x)}', /quoted|image-set/],
    ['.qs-store{background-image:-webkit-image-set(x 1x)}', /image-set/],
    ['.qs-store{background:image(red)}', /image/],
    ['.qs-store{background:element(#x)}', /element/],
    ['.qs-store{background:cross-fade(red,blue)}', /cross-fade/],
    ['.qs-store .qs-card{width:expression(alert(1))}', /expression/],
    ['.qs-store .qs-card::before{content:attr(data-x)}', /content may only/],
    ['.qs-store .qs-title{color:attr(data-c color)}', /attr/],
    ['.qs-store{color:javascript:alert(1)}', /characters|javascript/],
    ['.qs-store{behavior:url(x.htc)}', /property behavior/],
    ['.qs-store{-moz-binding:url(x.xml#x)}', /property -moz-binding/],
    ['.qs-store{color:red!important}', /important/],
    ['.qs-store{color:red}</style><script>alert(1)</script>', /</],
    ['.qs-store{padding:env(safe-area-inset-top)}', /env/],
    ['.qs-store{font-family:x}', /property font-family/],
    ['.qs-store{color:red;src:local(x)}', /property src/],
  ]) rejects(source, pattern);
});

test('comments, escapes and unicode cannot hide a forbidden token', () => {
  rejects('.qs-store{background:ur/**/l(https://evil.example/t)}', /not allowed/);
  rejects('.qs-store .qs-card{background:ur/**/l(x)}', /function l\(\) is not allowed/);
  rejects('.qs-store{background:u/* x */rl(x)}', /not allowed/);
  rejects('.qs-store{background:\\75 rl(https://evil.example/t)}', /backslash/);
  rejects('.qs-store{background:\\000075rl(x)}', /backslash/);
  rejects('.qs-store{color:red} /* unterminated', /unterminated comment/);
  rejects('.qs-store{color:red} */', /stray/);
  rejects('.qs-store{background:ｕrl(x)}', /printable ASCII/);
  rejects('.qs-store{color:red}\u0000', /printable ASCII/);
  rejects('.qs-store{color:‮red}', /printable ASCII/);
  rejects('.qs-store/**/,/**/.qs-card{color:red}', /must start/);
  rejects('.qs-store .qs-card::before{content:"a"}', /content may only/);
  rejects('.qs-store .qs-card::after{content:"Pay at evil.example"}', /content may only/);
});

test('custom properties and var() cannot smuggle resources or read foreign variables', () => {
  rejects('.qs-store{--qs-bg:url(https://evil.example/x)}', /url/);
  rejects('.qs-store{--evil:red}', /must be named --qs-/);
  rejects('.qs-store{--qs-x:image-set(x 1x)}', /image-set/);
  rejects('.qs-store{color:var(--tw-color)}', /var\(\) may only read --qs-/);
  rejects('.qs-store{background:var(--qs-bg,url(x))}', /url/);
  rejects('.qs-store{--qs-a:u;--qs-b:rl(x)}', /function rl\(\)/);
  rejects('.qs-store{--qs-x:{}}', /nested blocks|unexpected/);
  rejects('.qs-store{--qs-x:"</style>"}', /</);
  rejects('.qs-store{--qs-x:a;b}', /is not a declaration/);
  assert.equal(check('.qs-store{--qs-glow-size:24px;box-shadow:0 0 var(--qs-glow-size) var(--qs-accent)}').ok, true);
});

test('fixed or sticky positioning, big z-index and protected elements are refused', () => {
  rejects('.qs-store .qs-card{position:fixed;inset:0}', /position may only|fixed/);
  rejects('.qs-store .qs-card{position:sticky}', /position may only|sticky/);
  rejects('.qs-store .qs-card{z-index:9999}', /z-index/);
  rejects('.qs-store .qs-card{z-index:11}', /z-index/);
  rejects('.qs-store .qs-footer{display:none}', /protected/);
  rejects('.qs-store .qs-footer-credit{visibility:hidden}', /protected/);
  rejects('.qs-store .qs-overlay{opacity:0}', /protected/);
  rejects('.qs-store .qs-modal{transform:scale(0)}', /protected/);
  rejects('.qs-store{display:none}', /protected/);
  rejects('.qs-store .qs-footer::after{content:""}', /protected/);
  assert.equal(check('.qs-store .qs-card{z-index:10;position:relative}').ok, true);
  assert.equal(check('.qs-store .qs-footer{color:#fff;border-top-color:red;padding:8px}').ok, true);
});

test('size, rule and declaration caps are enforced', () => {
  rejects('.qs-store{color:red}'.padEnd(64 * 1024 + 1, ' '), /64 KB/);
  rejects('.qs-store{color:red}\n'.repeat(401), /more than 400 rules/);
  rejects(`.qs-store{${'color:red;'.repeat(2001)}}`, /more than 2000 declarations/);
  rejects(`${Array.from({ length: 13 }, () => '.qs-store').join(',')}{color:red}`, /more than 12 selectors/);
  rejects(`.qs-store${' .qs-card'.repeat(40)}{color:red}`, /too long|too deep/);
  rejects(`.qs-store{background:${'#fff,'.repeat(200)}#fff}`, /too long/);
  rejects(42, /string/);
  const many = check('.qs-store .nope{color:red}\n'.repeat(50));
  assert.ok(many.errors.length <= 20);
});

test('legacy CSS is scoped under .qs-store instead of being rejected for a missing prefix', () => {
  const result = check('.qs-header::after{content:"";position:absolute}\n.qs-card:hover{box-shadow:0 0 4px red}\n.qs-store{--qs-bg:#000}', { legacy: true });
  assert.equal(result.ok, true);
  assert.equal(result.css, '.qs-store .qs-header::after{content:"";position:absolute}\n.qs-store .qs-card:hover{box-shadow:0 0 4px red}\n.qs-store{--qs-bg:#000}');
  rejects('body{display:none}', /element selector body/, { legacy: true });
  rejects('.qs-card{background:url(x)}', /url/, { legacy: true });
});

test('the DOM contract is exported and covers every class the storefront CSS uses', async () => {
  const { STOREFRONT_CSS } = await load('lib/storefront-css.js');
  const classes = new Set(css.STORE_CLASSES);
  assert.ok(classes.has('qs-store') && classes.has('qs-motd') && classes.has('qs-footer'));
  assert.ok(css.DOM_CONTRACT.reserved.includes('qs-motd'));
  for (const match of STOREFRONT_CSS.matchAll(/\.(qs-[a-zA-Z0-9-]+)/g)) assert.ok(classes.has(match[1]), match[1]);
  for (const name of Object.keys(css.DATA_ATTRIBUTES)) assert.match(name, /^data-[a-z-]+$/);
});
