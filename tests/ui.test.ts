import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { fixture } from './http.ts'
import { readBank } from '../server/bank.ts'
import type { State } from '../shared/game.ts'
const { JSDOM } = createRequire(import.meta.url)('jsdom')
const html = readFileSync('dist/index.html', 'utf8')
const sc = readFileSync('dist' + html.match(/src="(.+?\.js)"/)![1], 'utf8')
const css = readFileSync('dist' + html.match(/href="(.+?\.css)"/)![1], 'utf8')
const guestKey = 'preplab.guest.v1'
async function waitFor(predicate: () => unknown, message: string) {
  for (let i = 0; i < 120; i++) {
    if (predicate()) return
    await delay(10)
  }
  throw Error('Timed out waiting for ' + message)
}
async function browser(
  width: number,
  post?: Awaited<ReturnType<typeof fixture>>['post'],
  storage?: string,
  hash = '',
) {
  let cookie = ''
  const doc = post
    ? html.replace(/<script.*?<\/script>/, '').replace(/<link.+?>/, '<style>' + css + '</style>')
    : readFileSync('Practice.html', 'utf8')
  const dom = new JSDOM(doc, {
    url: 'http://localhost/' + hash,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  })
  const w = dom.window
  w.innerWidth = width
  w.scrollTo = () => {}
  w.crypto = crypto
  w.HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  w.HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
  if (storage) w.localStorage.setItem(guestKey, storage)
  if (post)
    w.fetch = async (url: string, init: { body: string }) => {
      const result = await post(url.slice(5), cookie, JSON.parse(init.body))
      if (result.cookie) cookie = result.cookie.split(';')[0]
      return { ok: result.status === 200, status: result.status, json: async () => result.body }
    }
  const d: Document = w.document
  w.eval(post ? sc : d.querySelector('script')!.textContent)
  const all = (query: string) => Array.from(d.querySelectorAll<HTMLElement>(query))
  const find = (query: string) => d.querySelector<HTMLElement>(query)
  const text = () => find('#root')!.textContent!
  const ready = async () => {
    await delay(15)
    await waitFor(() => find('main[aria-busy="false"]'), 'autosave')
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
  await waitFor(() => find('main[aria-busy="false"]'), 'application')
  return { all, find, text, ready, click, button, key, go, state, w, close: () => w.close() }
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
    b = await browser(width, undefined, saved, url)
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
test('signed-in UI keeps guest session separate, sign-in resumes a saved question and sign-out restores guest', async (t) => {
  const { db, post } = await fixture()
  t.after(() => db.close())
  const b = await browser(360, post)
  t.after(() => b.close())
  await b.button('Start priority round')
  await b.click('[aria-label="Bookmark"]')
  const guest = b.state()
  const sign = async (register: boolean) => {
    await b.click('.signIn')
    if (register) await b.button('Create an account')
    ;(b.find('input[name=username]') as HTMLInputElement).value = 'tester'
    ;(b.find('input[name=password]') as HTMLInputElement).value = 'example-password'
    await b.click('form .primary')
    await waitFor(() => b.text().includes('tester'), 'account')
    await b.ready()
  }
  await sign(true)
  assert.match(b.text(), /Bookmarks0/)
  await b.go('topic/G')
  await b.button('Start quiz')
  await b.button('Skip')
  const state = b.find('#stem')?.textContent
  await b.click('.profile')
  await b.button('Sign out')
  await waitFor(() => b.find('.signIn'), 'sign-out')
  assert.deepEqual(b.state(), guest)
  assert.match(b.text(), /Bookmarks1/)
  await sign(false)
  assert.equal(b.find('#stem')?.textContent, state)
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
  b = await browser(360, undefined, JSON.stringify(saved), hash)
  await b.ready()
  assert.match(b.text(), /Auto-submitted/)
  assert.match(b.text(), /30m 0s/)
  assert.equal(b.all('.reviewItem').length, 30)
  const result = b.state()
  assert.equal(result.attempts.length, 1)
  assert.equal(result.attempts[0].end, a.deadline)
  b.close()
  b = await browser(360, undefined, JSON.stringify(result), hash)
  assert.deepEqual(b.state(), result)
})
