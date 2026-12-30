import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';

test('motion styles keep book layout rules and reduced-motion fallback',()=>{
 const css=readFileSync('app/globals.css','utf8');
 assert.match(css,/\.phrase \{ display: inline-block; white-space: nowrap; \}/);
 assert.match(css,/\.entry-list li \.phrase \{ display: inline-block; white-space: nowrap; \}/);
 assert.match(css,/\.entry-list li \.muted, \.entry-list li \.close-paren, \.entry-list li \.num \{ display: inline; \}/);
 assert.match(css,/\.close-paren \{ margin-left: 0; \}/);
 assert.match(css,/\.close-paren\.is-tight \{ margin-left: -0\.75em; \}/);
 assert.match(css,/\.paren-note \{ overflow-wrap: break-word; word-break: normal; line-break: strict; \}/);
 assert.match(css,/\.compare-table \{ table-layout: fixed; min-width: 0; \}/);
 assert.match(css,/\.content-wrap\.compare-wrap \{ max-width: 1180px; \}/);
 assert.match(css,/\.compare-stack \{ display: none; min-width: 0; \}/);
 assert.match(css,/@media \(max-width: 800px\) \{[\s\S]*\.compare-stack \{ display: grid; gap: 8px; min-width: 0; \}/);
 assert.match(css,/@media \(max-width: 800px\) \{[\s\S]*\.compare-table-wrap \{ display: none; \}/);
 assert.match(css,/--ease-out: cubic-bezier\(0\.16, 1, 0\.3, 1\);/);
 assert.match(css,/\.nav-ink \{/);
 assert.match(css,/\.nav-group-label \{/);
 assert.match(css,/@media \(max-width: 800px\) \{[\s\S]*\.main-nav \{[\s\S]*overflow-x: auto;/);
 assert.match(css,/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*animation: none !important;/);
 assert.match(css,/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*transition: none !important;/);
 assert.match(css,/\.command-panel \{[\s\S]*box-shadow: none;/);
 assert.match(css,/\.command-mask \{[\s\S]*background: rgba\(28, 25, 21, 0\.28\);/);
 assert.doesNotMatch(css,/\.command-panel \{[\s\S]*backdrop-filter/);
});
