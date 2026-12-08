# Setter

Breakpoints, element selection, styles and visibility.

```js
import { Setter } from 'helpersmodule'
const setter = new Setter()
```

<script setup>
import { media, elements } from '../demos/setter'
</script>

## Breakpoints

The defaults match Bootstrap and the SCSS helpers: `sm 576`, `md 768`, `lg 992`, `xl 1200`, `xxl 1400`.
Change them with `setter.setBreakpoints({ lg: 1024 })`.

A plain function runs once if the range matches now. With `{ enter, leave, watch: true }` it keeps reacting.
It uses `matchMedia`, so nothing runs on every resize event, only when a breakpoint is crossed.

<DemoFrame :demo="media" title="Store header: resize your browser window" />

<<< @/demos/setter.ts#media{ts}

| Range | Matches |
| --- | --- |
| `'min:lg'` / `{ min: 'lg' }` | 992px and up |
| `'max:md'` / `{ max: 'md' }` | below 768px |
| `'between:md:xl'` | 768px up to 1199.98px |
| `'around:md:xl'` / `{ min: 'md', max: 'xl', outside: true }` | below 768px, or 1200px and up |
| `{ min: 900 }` | any number of pixels |

## Elements

`select` finds elements and can save them under a key. A string is a CSS selector, or an instruction when its second
part is a pick: `'box:all:.demo-box'` selects and saves, `'box:_all'` reads the saved ones.

<DemoFrame :demo="elements" title="Variant picker: try the sold-out color" />

<<< @/demos/setter.ts#elements{ts}

## API

| Method | Does |
| --- | --- |
| `media(range, run \| { enter, leave, watch })` | Runs code for a width range. Returns a stop function. |
| `matches(range, width?)` / `toMediaQuery(range)` | Test a width / get the CSS media query. |
| `select(target, { pick, root, key })` | Finds (and optionally saves) elements. |
| `get(key, pick?)` / `forget(key)` / `keys()` | Read and drop saved elements. |
| `set(target, fn)` | Runs `fn(element, index)` on each. |
| `style(target, styles)` | Inline styles: camelCase, kebab-case and `--custom` properties. |
| `display(target, 'show' \| 'hide' \| 'toggle' \| value)` | `show` restores the display an element had before `hide`. |
| `swapClass(target, from, to, { toggle })` | Replaces a class, and back again with `toggle` (default). |
