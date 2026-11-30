// Browser check for Raul's WCAG 2.2 QC (v1.30.4, Required change 1): the weight
// unit select (lb / kg) has its own VISIBLE label "Unit", linked with for/id, and
// no aria-label (so the spoken name matches the visible one). "Weight *" stays on
// the number box, and the box + select stay on one line on a phone and on desktop.
//
// Self-contained: no WordPress, no PHP. The page, the plugin's JS/CSS (read from
// disk) and every API answer are served through request interception.
// Run from the plugin root:
//   NODE_PATH=<dir with puppeteer-core> node tests/weight-unit-e2e.js
// AXE_JS=<path to axe.min.js> also runs axe on each form.
const puppeteer = require('puppeteer-core')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const BASE = 'http://vsps.test'
const AXE = process.env.AXE_JS && fs.existsSync(process.env.AXE_JS) ? fs.readFileSync(process.env.AXE_JS, 'utf8') : ''
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let pass = 0, fail = 0
const check = (label, ok, detail) => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + label + (ok || detail === undefined ? '' : '  -- ' + JSON.stringify(detail))) }

const iso = (d) => d.toISOString().slice(0, 10)
const days = []
for (let i = 0; i < 7; i++) {
  const d = new Date(Date.now() + (i + 2) * 86400000)
  days.push({ date: iso(d), slots: [{ time: '09:00', providerId: '1', scheduleId: null, provider: { id: '1', name: 'Dr. Test' } }] })
}
const TYPES = { types: [{ id: '11', name: 'Wellness Exam', duration: 20, canBookOnline: true }, { id: '12', name: 'Follow Up', duration: 20, canBookOnline: true }] }
// Weight shown and required; the rest of the optional fields hidden.
const CONFIG = { locationId: 1, typeIds: [], days: 7, mode: 'book', linkUrl: '', layout: 'bar', fields: { weight: 2, reason: 1 } }
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Weight unit test</title><link rel="stylesheet" href="/assets/css/scheduler.css"></head>
<body style="font-family:system-ui,sans-serif;background:#f4f6f5;padding:16px;"><main>
<script>window.vspsConfig={restUrl:'${BASE}/wp-json/vetspire/v1',analytics:0};</script>
<div class="vsps-widget" style="--vsps-primary:#2f6f4f;" data-vsps-config='${JSON.stringify(CONFIG)}'>
<h2 class="vsps-title">Book an Appointment</h2><div class="vsps-body"><p class="vsps-loading">Loading…</p></div></div>
<script src="/assets/js/scheduler.js"></script></main></body></html>`

async function serve(page) {
  await page.setRequestInterception(true)
  page.on('request', (req) => {
    const u = new URL(req.url())
    const json = (body, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.origin !== BASE) return req.abort()
    if (u.pathname === '/') return req.respond({ status: 200, contentType: 'text/html', body: PAGE })
    if (u.pathname.startsWith('/assets/')) {
      const file = path.join(ROOT, u.pathname)
      const type = file.endsWith('.css') ? 'text/css' : 'application/javascript'
      return req.respond({ status: 200, contentType: type, body: fs.readFileSync(file, 'utf8') })
    }
    if (u.pathname.includes('/vetspire/v1/types')) return json(TYPES)
    if (u.pathname.includes('/vetspire/v1/availability')) return json({ days })
    if (u.pathname.includes('/vetspire/v1/location-info')) return json({ name: 'Test Clinic', address: '', phone: '', hours: [] })
    if (u.pathname.includes('/vetspire/v1/events')) return json({ ok: true })
    if (u.pathname.includes('/vetspire/v1/lookup')) return json({ found: true, pets: ['TestPet'] })
    return json({ code: 'not_mocked', message: 'not mocked' }, 404)
  })
}

/** Click the first visible button inside `scope` whose text matches `re`. */
async function clickText(page, scope, re) {
  const ok = await page.evaluate((scope, src) => {
    const re = new RegExp(src)
    const b = [...document.querySelectorAll(scope + ' button')].find((x) => re.test(x.textContent) && x.getBoundingClientRect().height > 0)
    if (b) b.click()
    return !!b
  }, scope, re.source)
  await sleep(700)
  return ok
}

/** Open the bar's first quick time and confirm its type: lands on "Have you visited us before?". */
async function toChoice(page) {
  await page.goto(BASE + '/', { waitUntil: 'networkidle0' })
  await page.waitForSelector('.vsps-bar-chip', { timeout: 15000 })
  await page.evaluate(() => document.querySelector('.vsps-bar-chip').click())
  await sleep(700)
  await clickText(page, '.vsps-overlay', /^Yes, book/)
}

/** Weight row audit in the open popup's form. */
function auditWeight(page) {
  return page.evaluate(() => {
    const form = document.querySelector('.vsps-overlay:last-of-type form.vsps-form')
    const sel = form && form.querySelector('select[name="weight_unit"]')
    const num = form && form.querySelector('input[name="weight"]')
    if (!sel || !num) return { missing: true }
    const unitLabel = sel.id ? document.querySelector(`label[for="${CSS.escape(sel.id)}"]`) : null
    const weightLabel = num.id ? document.querySelector(`label[for="${CSS.escape(num.id)}"]`) : null
    const s = sel.getBoundingClientRect(), n = num.getBoundingClientRect()
    const mid = s.top + s.height / 2
    return {
      selId: sel.id,
      unitText: unitLabel ? unitLabel.textContent.trim() : null,
      unitVisible: !!(unitLabel && unitLabel.offsetWidth && unitLabel.offsetHeight),
      unitStar: !!(unitLabel && unitLabel.textContent.indexOf('*') !== -1),
      selAriaLabel: sel.getAttribute('aria-label'),
      weightText: weightLabel ? weightLabel.textContent.replace(/\s+/g, ' ').trim() : null,
      sameLine: mid >= n.top && mid <= n.bottom,
      numWidth: Math.round(n.width),
      idUnique: !!sel.id && document.querySelectorAll('#' + CSS.escape(sel.id)).length === 1,
      selInsideField: s.right <= form.getBoundingClientRect().right + 0.5,
    }
  })
}

async function axeScan(page, label) {
  if (!AXE) return
  await page.evaluate(AXE)
  const res = await page.evaluate(async () => {
    const r = await axe.run(document.querySelector('.vsps-overlay:last-of-type'),
      { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
    return r.violations.filter((v) => v.id !== 'color-contrast').map((v) => ({ id: v.id, sample: v.nodes[0] && v.nodes[0].target.join(' ') }))
  })
  check(`axe: no WCAG A/AA violations — ${label}`, res.length === 0, res)
}

function checkWeight(label, a) {
  if (a.missing) { check(`${label}: weight row present`, false, a); return }
  check(`${label}: unit select has a visible label "Unit" linked by for/id`, a.unitText === 'Unit' && a.unitVisible, a)
  check(`${label}: unit select has no aria-label (name = visible label)`, a.selAriaLabel === null, a.selAriaLabel)
  check(`${label}: no asterisk on Unit`, !a.unitStar)
  check(`${label}: "Weight *" still labels the number box`, a.weightText === 'Weight *', a.weightText)
  check(`${label}: number box and unit select on one line, inside the form`, a.sameLine && a.selInsideField, a)
  check(`${label}: number box keeps a usable width (>= 80px)`, a.numWidth >= 80, a.numWidth)
  check(`${label}: unit select id is unique in the page`, a.idUnique, a.selId)
}

;(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' })
  const errors = []
  for (const vp of [{ name: 'phone 360', width: 360, height: 740, isMobile: true, hasTouch: true }, { name: 'half-width row 520', width: 520, height: 800 }, { name: 'desktop 1280', width: 1280, height: 900 }]) {
    const p = await b.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    await p.setViewport(vp)
    await serve(p)

    // New-client form.
    await toChoice(p)
    check(`${vp.name}: reached "Have you visited us before?"`, await clickText(p, '.vsps-overlay', /new client/))
    const a = await auditWeight(p)
    checkWeight(`${vp.name} new client`, a)
    if (process.env.SHOT_DIR) { // optional picture of the weight row for a visual check
      const row = await p.$('.vsps-overlay:last-of-type .vsps-weight')
      if (row) await (await row.evaluateHandle((x) => x.closest('.vsps-row') || x.closest('.vsps-field'))).screenshot({ path: path.join(process.env.SHOT_DIR, `weight-${vp.width}.png`) })
    }
    await axeScan(p, `${vp.name} new client`)

    // Add-a-pet form (returning client → email → "A new pet").
    await toChoice(p)
    await clickText(p, '.vsps-overlay', /returning client/)
    await p.evaluate(() => {
      const f = document.querySelector('.vsps-overlay:last-of-type [name="lookup_email"]')
      f.value = 'zz-test@example.com'
      f.closest('form').requestSubmit()
    })
    await sleep(900)
    check(`${vp.name}: reached the pet chips`, await clickText(p, '.vsps-overlay', /new pet/i))
    const c = await auditWeight(p)
    checkWeight(`${vp.name} add a pet`, c)
    await axeScan(p, `${vp.name} add a pet`)
    await p.close()
  }
  check('no page errors', errors.length === 0, errors)
  await b.close()
  console.log(`\n${pass} passed, ${fail} failed`)
  process.exit(fail ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
