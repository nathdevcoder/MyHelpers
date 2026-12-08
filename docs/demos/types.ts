/** A live demo: `html` is put in the demo box, then `setup` runs. Return a cleanup function. */
export interface Demo {
  html: string
  setup: (root: HTMLElement, log: (message: string) => void) => void | (() => void)
}
