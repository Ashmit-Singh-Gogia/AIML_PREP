// Optional real rendering check. The app and probes run inside local Chrome,
// using a fresh temporary profile so existing guest progress is untouched.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
const chrome =
  process.env.CHROME_BIN ||
  [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].find((file) => existsSync(file))
if (!chrome) throw Error('Set CHROME_BIN to the local Chrome or Chromium executable')

async function probe(width: number) {
  const pause = () => new Promise((r) => setTimeout(r, 80))
  const frame = document.createElement('iframe')
  frame.width = String(width)
  frame.height = width < 600 ? '800' : '1000'
  document.body.appendChild(frame)
  frame.srcdoc = document.querySelector('template')!.innerHTML
  await new Promise((r) => (frame.onload = r))
  await pause()
  const doc = frame.contentDocument!,
    win = frame.contentWindow!
  const check = (selector: string) => {
    const el = doc.querySelector(selector)
    if (!el || !el.getBoundingClientRect().width) throw Error('Missing ' + selector)
    if (doc.documentElement.scrollWidth > width) throw Error('Horizontal overflow at ' + selector)
    for (const el of doc.querySelectorAll('button,h1,h2,h3,.option,.rowLink,.math')) {
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 2)
        throw Error('Clipped text ' + el.textContent?.slice(0, 75))
    }
  }
  const click = async (selector: string) => {
    const el = doc.querySelector<HTMLElement>(selector)
    if (!el) throw Error('Cannot click ' + selector)
    el.click()
    await pause()
  }
  const go = async (hash: string) => {
    win.location.hash = hash
    await pause()
  }
  check('.hero')
  await click('.hero .primary')
  check('#stem')
  await click('.option')
  await click('.quizActions .primary')
  check('.feedback')
  await click('.quizTitle button')
  await click('dialog .primary')
  check('.results')
  await go('topic/E')
  await click('summary')
  check('details li')
  await click('.padLarge .primary')
  const state = JSON.parse(win.localStorage.getItem('preplab.guest.v1')!)
  const n = state.attempts[0].items.findIndex((i: { id: string }) => i.id === 'E25')
  await click('.questionCount')
  await click('.questionGrid button:nth-child(' + (n + 1) + ')')
  check('#stem')
  await go('formulas')
  check('.math')
  await go('mock')
  await click('.padLarge .primary')
  check('.timer')
  await click('.option')
  await click('.tools button')
  await click('.quizTitle button')
  check('dialog')
  await click('dialog .primary')
  check('.reviewItem')
  frame.remove()
}
const temp = mkdtempSync(join(tmpdir(), 'preplab-layout-'))
try {
  const page = readFileSync('Practice.html', 'utf8')
  for (const width of [360, 1440]) {
    const file = join(temp, 'check-' + width + '.html')
    const src =
      '<!DOCTYPE html><body><template>' +
      page +
      '</template><script>(' +
      probe.toString() +
      ')(' +
      width +
      ').then(()=>document.body.innerText="PASS").catch(e=>document.body.innerText=e.message)</script>'
    writeFileSync(file, src)
    const check = spawnSync(
      chrome,
      [
        '--headless',
        '--disable-background-networking',
        '--no-first-run',
        '--no-default-browser-check',
        '--user-data-dir=' + join(temp, 'profile' + width),
        '--virtual-time-budget=15000',
        '--dump-dom',
        pathToFileURL(file).href,
      ],
      { encoding: 'utf8', timeout: 40000, maxBuffer: 3000000 },
    )
    if (!check.stdout?.includes('<body>PASS</body>'))
      throw Error(
        'Chrome layout check at ' +
          width +
          'px failed. ' +
          [check.signal, check.error, check.stderr?.slice(-300), check.stdout?.slice(-300)]
            .filter(Boolean)
            .join(' '),
      )
    console.log('Chrome layout passed at ' + width + ' px')
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
}
