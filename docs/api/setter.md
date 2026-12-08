# Setter

Breakpoints, element selection, styles and visibility.

```js
import { Setter } from '@nathdevcoder/myhelpers'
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

Every method takes a CSS selector. Name a group once, then use `@name` wherever a selector would go.

```js
setter.select('cards: .product-card')     // find and save as "cards"
setter.display('@cards', 'hide')          // use the saved ones
```

| String | Means |
| --- | --- |
| `'.card'` | Every `.card` |
| `'cards: .card'` | Every `.card`, saved as `cards` (the space matters) |
| `'@cards'` | The saved ones |
| `'cards:first:.card'` | Save only one: `first`, `last` or `all` |
| `'cards:_last'` | One of the saved ones |

Saved elements are the ones found at that moment. After a section re-renders, find them again with `refresh`:

```js
setter.refresh('cards')
```

<DemoFrame :demo="elements" title="Variant picker: try the sold-out color" />

<<< @/demos/setter.ts#elements{ts}

## API

| Method | Does |
| --- | --- |
| `media(range, run \| { enter, leave, watch })` | Runs code for a width range. Returns a stop function. |
| `matches(range, width?)` / `toMediaQuery(range)` | Test a width / get the CSS media query. |
| `select(target, { pick, root, key })` | Finds (and optionally saves) elements. |
| `get(key, pick?)` / `forget(key)` / `keys()` | Read and drop saved elements. |
| `refresh(key)` | Finds a saved group again with the selector it was saved with. |
| `set(target, fn)` | Runs `fn(element, index)` on each. |
| `text(target, value)` | Sets the text (never read as HTML). |
| `toggleClass(target, name, force?)` | `true` adds, `false` removes, leave it out to flip. |
| `attr(target, name, value)` | Sets an attribute; `null` removes. `false` removes `disabled` and the like, but `aria-*` and `data-*` keep `"false"`. |
| `style(target, styles)` | Inline styles: camelCase, kebab-case and `--custom` properties. |
| `display(target, 'show' \| 'hide' \| 'toggle' \| value)` | `show` restores the display an element had before `hide`. |
| `swapClass(target, from, to, { toggle })` | Replaces a class, and back again with `toggle` (default). |
