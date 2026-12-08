import { Formatter, Keeper, Listener, Observer, Setter } from '../src'

const listener = new Listener()
const setter = new Setter()
const observer = new Observer()
const keeper = new Keeper<{ note: string }>({ name: 'playground' })
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!

// Listener: delegation + custom events
let clicks = 0
listener.on({
  key: 'rows',
  on: 'click',
  target: '.row-item',
  delegate: true,
  root: '#rows',
  handler: (_event, row) => {
    $('#clicks').textContent = Formatter.plural(++clicks, 'click')
    console.log('clicked', row.textContent)
  },
})
listener.on('rows:ping:delegate:.row-item', (event, row) => {
  row.classList.add('pinged')
  console.log('ping', event.detail)
})
listener.on(':click:first:#add-row', () => {
  const li = document.createElement('li')
  li.className = 'row-item'
  li.textContent = `Row ${$('#rows').children.length + 1}`
  $('#rows').append(li)
})
listener.on(':click:first:#ping', () => listener.emit('rows:ping', { at: new Date().toISOString() }))

// Setter: media watching, display, classes
const sizes = ['xxl', 'xl', 'lg', 'md', 'sm'] as const
const showViewport = () => {
  const name = sizes.find((bp) => setter.matches({ min: bp })) ?? 'xs'
  $('#viewport').textContent = `${name} (${window.innerWidth}px)`
}
showViewport()
sizes.forEach((bp) => setter.media({ min: bp }, { enter: showViewport, leave: showViewport, watch: true }))
listener.on(':click:first:#toggle-box', () => setter.display('.box', 'toggle'))
listener.on(':click:first:#swap-box', () => setter.swapClass('.box', 'off', 'on'))

// Observer: reveal once
$('#cards').innerHTML = Array.from({ length: 8 }, (_, i) => `<div class="card">Card ${i + 1}</div>`).join('')
observer.observe({
  type: 'intersection',
  target: '.card',
  once: true,
  options: { threshold: 0.3 },
  callback: (entry) => entry.isIntersecting && entry.target.classList.add('in'),
})

// Keeper: persisted + cross-tab
const showNote = (note?: string) => ($('#kept').textContent = note || '—')
showNote(keeper.get('note'))
$<HTMLInputElement>('#note').value = keeper.get('note') ?? ''
keeper.subscribe('note', showNote)
listener.on<'input'>({ on: 'input', target: '#note', handler: (event) => keeper.keep('note', (event.target as HTMLInputElement).value) })

// Formatter
$('#formats').textContent = [
  `money(1999, { cents: true })          → ${Formatter.money(1999, { cents: true })}`,
  `shopifyMoney(249900)                  → ${Formatter.shopifyMoney(249900)}`,
  `shopifyMoney(249900, '{{amount_with_comma_separator}} €') → ${Formatter.shopifyMoney(249900, '{{amount_with_comma_separator}} €')}`,
  `percent(0.256)                        → ${Formatter.percent(0.256)}`,
  `date(new Date(), 'long')              → ${Formatter.date(new Date(), 'long')}`,
  `relativeTime(Date.now() - 3_600_000)  → ${Formatter.relativeTime(Date.now() - 3_600_000)}`,
  `handleize('Men\\'s 2" Ball Mount!')    → ${Formatter.handleize(`Men's 2" Ball Mount!`)}`,
  `truncate('Heavy duty ball mount', 16) → ${Formatter.truncate('Heavy duty ball mount', 16)}`,
].join('\n')
