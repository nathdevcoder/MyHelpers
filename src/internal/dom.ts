/** Anything that can point at elements: a CSS selector, an element, or a list of elements. */
export type Target = string | Element | Iterable<Element | null | undefined> | ArrayLike<Element | null | undefined> | null | undefined

/** Which of the matched elements to keep. */
export type Pick = 'all' | 'first' | 'last'

export interface ResolveOptions {
  /** Which matches to keep. Default `'all'`. */
  pick?: Pick
  /** Where a selector is searched. Default `document`. */
  root?: ParentNode | null
}

export const isElement = (value: unknown): value is Element =>
  typeof value === 'object' && value !== null && (value as Node).nodeType === 1

export function pickFrom<T>(items: readonly T[], pick: Pick = 'all'): T[] {
  if (pick === 'first') return items.length ? [items[0] as T] : []
  if (pick === 'last') return items.length ? [items[items.length - 1] as T] : []
  return [...items]
}

/** Turns any {@link Target} into a plain array of elements. Missing or non-element entries are dropped. */
export function resolve(target: Target, { pick = 'all', root }: ResolveOptions = {}): Element[] {
  if (target == null) return []
  let found: Element[]
  if (typeof target === 'string') {
    const scope = root ?? document
    found = target.trim() ? Array.from(scope.querySelectorAll(target)) : []
  } else if (isElement(target)) {
    found = [target]
  } else {
    found = Array.from(target as ArrayLike<Element | null | undefined>).filter(isElement)
  }
  return pickFrom(found, pick)
}

/** Resolves a root given as a selector or a node. */
export function resolveRoot(root: string | ParentNode | null | undefined): ParentNode | null {
  if (root == null) return null
  if (typeof root === 'string') return document.querySelector(root)
  return root
}
