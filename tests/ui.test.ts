import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { readBank } from '../scripts/bank.ts'
import type { State } from '../shared/game.ts'
const { JSDOM } = createRequire(import.meta.url)('jsdom')
const html = readFileSync('index.html', 'utf8')
const pagesURL = 'https://ashmit-singh-gogia.github.io/AIML_PREP/'
const guestKey = 'preplab.guest.v1'
async function waitFor(predicate: () => unknown, message: string) {
  for (let i = 0; i < 120; i++) {
    if (predicate()) return
    await delay(10)
  }
  throw Error('Timed out waiting for ' + message)
}
async function browser(width: number, storage?: string, hash = '', url = pagesURL) {
  const requests: string[] = []
  const dom = new JSDOM(html, {
    url: url + hash,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(w: any) {
      w.innerWidth = width
      w.scrollTo = () => {}
      w.crypto = crypto
      w.structuredClone = structuredClone
      w.fetch = (resource: string) => {
        requests.push(resource)
        throw Error('Network request from static page')
      }
      w.XMLHttpRequest.prototype.open = (_method: string, resource: string) => {
        requests.push(resource)
        throw Error('Network request from static page')
      }
      w.HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '')
      }
      w.HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open')
      }
      if (storage) w.localStorage.setItem(guestKey, storage)
    },
  })
  const w = dom.window
  const d: Document = w.document
  const all = (query: string) => Array.from(d.querySelectorAll<HTMLElement>(query))
  const find = (query: string) => d.querySelector<HTMLElement>(query)
  const text = () => find('#root')!.textContent!
  const ready = async () => {
    await delay(15)
    await waitFor(() => find('main.wrap'), 'autosave')
  }
  const click = async (selector: string) => {
    const el = find(selector)
    assert.ok(el, selector + ' missing from ' + text().slice(0, 400))
    el.click()
    await ready()
  }
  const button = async (name: string) => {
    const el = all('button').find((el) => el.textContent?.trim() === name)
    assert.ok(el, name + ' missing from ' + text().slice(0, 400))
    el.click()
    await ready()
  }
  const key = async (key: string) => {
    w.dispatchEvent(new w.KeyboardEvent('keydown', { key }))
    await ready()
  }
  const go = async (hash: string) => {
    w.location.hash = hash
    await ready()
  }
  const state = (): State => JSON.parse(w.localStorage.getItem(guestKey))
  await waitFor(() => find('main.wrap'), 'application')
  return {
    all,
    find,
    text,
    ready,
    click,
    button,
    key,
    go,
    state,
    w,
    close: () => {
      w.close()
      assert.deepEqual(requests, [])
    },
  }
}
for (const width of [360, 1440])
  test('guest DOM flow at innerWidth ' + width + ' (no layout engine)', async (t) => {
    let b = await browser(width)
    t.after(() => b.close())
    assert.equal(b.all('.rowLink').length, 10)
    await b.button('Start priority round')
    assert.equal(b.all('input[type=radio]').length, 4)
    assert.ok(!b.find('.feedback'))
    await b.click('.underOptions input')
    await b.click('[aria-label="Bookmark"]')
    await b.key('1')
    await b.key('Enter')
    assert.ok(b.find('.feedback'))
    assert.ok(b.all('input[type=radio]').every((e) => (e as HTMLInputElement).disabled))
    await b.button('Next')
    await b.button('Skip')
    assert.equal(b.state().attempts[0].pos, 2)
    const url = b.w.location.hash,
      saved = b.w.localStorage.getItem(guestKey)
    b.close()
    b = await browser(width, saved, url)
    assert.match(b.text(), /Question 3 of 25/)
    await b.button('All questions')
    await b.click('[aria-label="Question 2, skipped"]')
    await b.click('.option')
    await b.button('Check answer')
    await b.button('Finish quiz')
    assert.match(b.text(), /23 unanswered/)
    await b.button('Submit answers')
    assert.equal(b.all('.reviewItem').length, 25)
    await b.button('Guessed 1')
    assert.equal(b.all('.reviewItem').length, 1)
    await b.button('Blank 23')
    assert.equal(b.all('.reviewItem').length, 23)
    await b.go('bookmarks')
    assert.equal(b.all('.collection').length, 1)
    await b.click('[aria-label="Remove bookmark"]')
    assert.equal(b.state().bookmarks.length, 0)
    await b.go('topic/R')
    await b.click('summary')
    await b.button('Start quiz')
    const a = b.state().attempts[0]
    for (const id of ['R08', 'R13']) {
      await b.button('All questions')
      await b.click('[aria-label="Question ' + (a.items.findIndex((x) => x.id === id) + 1) + '"]')
      assert.equal(b.find('#stem')?.textContent, readBank().find((q) => q.id === id)?.stem)
    }
    await b.go('formulas')
    assert.equal(b.all('.math').length, 7)
    await b.go('mock')
    await b.button('Start mock')
    assert.equal(b.all('.feedback').length, 0)
    await b.key('1')
    await b.button('Flag')
    await b.key('3')
    await b.button('Clear choice')
    assert.equal(b.state().attempts[0].pos, 0)
    assert.equal(b.state().attempts[0].items[0].choice, undefined)
    await b.key('4')
    await b.button('Next')
    assert.ok(!b.find('.feedback'))
    await b.go('formulas')
    assert.ok(!b.find('.math'))
    await b.click('.primary')
    await b.button('Submit mock')
    assert.match(b.text(), /29 unanswered/)
    await b.button('Submit answers')
    assert.equal(b.all('.reviewItem').length, 30)
    await b.button('Flagged 1')
    assert.equal(b.all('.reviewItem').length, 1)
    await b.click('.profile')
    await b.button('New guest session')
    await b.button('Clear progress')
    assert.equal(b.state().attempts.length, 0)
  })
test('Pages files are self-contained, with no external assets or account endpoints', () => {
  for (const file of ['docs/index.html', 'Practice.html']) assert.equal(readFileSync(file, 'utf8'), html)
  const { window } = new JSDOM(html)
  assert.equal(window.document.querySelectorAll('script[src],link[href],img[src],iframe').length, 0)
  assert.doesNotMatch(html, /\/api\/|\/src\/main|@import\s|Sign in|Create account/)
  assert.deepEqual(JSON.parse(window.document.getElementById('questions').textContent), readBank())
  window.close()
})
test('shared topic link opens independent local progress for two browsers', async (t) => {
  const a = await browser(360, undefined, '#topic/G')
  const b = await browser(1440, undefined, '#topic/G')
  t.after(() => {
    a.close()
    b.close()
  })
  await a.button('Start quiz')
  await a.click('[aria-label="Bookmark"]')
  await a.button('Skip')
  await b.button('Start quiz')
  assert.match(a.text(), /Question 2 of 25/)
  assert.match(b.text(), /Question 1 of 25/)
  assert.equal(b.state().bookmarks.length, 0)
  assert.equal(a.state().bookmarks.length, 1)
  assert.notEqual(a.state().last, b.state().last)
})
test('opening the HTML file with blocked storage supports in-tab practice', async (t) => {
  const b = await browser(360, undefined, '', 'file:///quiz/index.html')
  t.after(() => b.close())
  assert.match(b.text(), /only in this tab/)
  await b.button('Start priority round')
  await b.click('.option')
  await b.button('Check answer')
  assert.ok(b.find('.feedback'))
  await b.button('Next')
  assert.match(b.text(), /Question 2 of 25/)
})
test('two perfect priority sets through the guest UI lead to a mock, with 50 unique questions', async (t) => {
  const b = await browser(360)
  t.after(() => b.close())
  const questions = new Map(readBank().map((q) => [q.id, q]))
  const used = new Set<string>()
  await b.button('Start priority round')
  for (const set of [1, 2]) {
    for (let i = 0; i < 25; i++) {
      const a = b.state().attempts[0]
      assert.equal(a.mode, 'set' + set)
      assert.equal(a.pos, i)
      const q = a.items[i]
      assert.ok(!used.has(q.id))
      used.add(q.id)
      const correct = questions.get(q.id)!.answer
      const choice = q.order.indexOf(correct) + 1
      await b.key(String(choice))
      await b.key('Enter')
      assert.match(b.find('.feedback')?.textContent || '', /Correct/)
      await b.key('Enter')
    }
    await b.button('Submit answers')
    assert.match(b.text(), /All answers correct/)
    assert.equal(b.state().seen.length, set * 25)
    if (set === 1) await b.button('Priority set 2')
  }
  assert.equal(used.size, 50)
  await b.click('.results .primary')
  assert.match(b.text(), /Start mock/)
  await b.go('home')
  assert.match(b.text(), /50 \/ 50/)
  assert.match(b.text(), /20%/)
})
test('guest deadline on reload locks choices and produces exactly one result', async (t) => {
  let b = await browser(1440)
  t.after(() => b.close())
  await b.go('mock')
  await b.button('Start mock')
  await b.key('2')
  const saved = b.state()
  const hash = b.w.location.hash
  const a = saved.attempts[0]
  a.deadline = Date.now() - 100
  a.start = a.deadline - 1800000
  b.close()
  b = await browser(360, JSON.stringify(saved), hash)
  await b.ready()
  assert.match(b.text(), /Auto-submitted/)
  assert.match(b.text(), /30m 0s/)
  assert.equal(b.all('.reviewItem').length, 30)
  const result = b.state()
  assert.equal(result.attempts.length, 1)
  assert.equal(result.attempts[0].end, a.deadline)
  b.close()
  b = await browser(360, JSON.stringify(result), hash)
  assert.deepEqual(b.state(), result)
})

test('a cleared browser store starts a fresh usable session', async (t) => {
  const b = await browser(360)
  t.after(() => b.close())
  await b.button('Start priority round')
  await b.click('[aria-label="Bookmark"]')
  await b.go('home')
  b.w.localStorage.clear()
  b.w.dispatchEvent(new b.w.StorageEvent('storage', { key: null }))
  await b.ready()
  assert.equal(b.state().bookmarks.length, 0)
  await b.button('Start priority round')
  assert.equal(b.state().attempts.length, 1)
  assert.match(b.text(), /Question 1 of 25/)
})
