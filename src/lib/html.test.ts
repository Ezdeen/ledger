import test from 'node:test'
import assert from 'node:assert/strict'
import { escapeHtml, escapeDeep, safeFileName, attachmentHeader } from './html.ts'

test('escapeHtml neutralises tags and attribute breakouts', () => {
  assert.equal(
    escapeHtml(`<img src=x onerror="fetch('http://169.254.169.254/')">`),
    '&lt;img src=x onerror=&quot;fetch(&#39;http://169.254.169.254/&#39;)&quot;&gt;',
  )
  assert.equal(escapeHtml(null), '')
  assert.equal(escapeHtml(undefined), '')
  assert.equal(escapeHtml(42), '42')
  assert.equal(escapeHtml('A & B'), 'A &amp; B')
})

test('escapeDeep escapes nested strings but keeps numbers, dates, null and Date objects', () => {
  const when = new Date('2026-01-01T00:00:00Z')
  const input = {
    n: 5,
    nothing: null,
    when,
    project: { name: '<script>alert(1)</script>', tags: ['<b>', 'ok'] },
    list: [{ note: '"quoted"' }],
  }
  const out = escapeDeep(input)
  assert.equal(out.n, 5)
  assert.equal(out.nothing, null)
  assert.strictEqual(out.when, when)
  assert.equal(out.project.name, '&lt;script&gt;alert(1)&lt;/script&gt;')
  assert.deepEqual(out.project.tags, ['&lt;b&gt;', 'ok'])
  assert.equal(out.list[0].note, '&quot;quoted&quot;')
  // الأصل لا يتغيّر
  assert.equal(input.project.name, '<script>alert(1)</script>')
})

test('escapeDeep skipKeys applies to top-level keys only (avoids double escaping)', () => {
  const out = escapeDeep({ bankSummary: { label: '<b>' }, other: { bankSummary: '<b>' } }, ['bankSummary'])
  assert.equal(out.bankSummary.label, '<b>')
  assert.equal(out.other.bankSummary, '&lt;b&gt;')
})

test('safeFileName blocks path traversal and header injection', () => {
  for (const evil of ['../../etc/passwd', '..\\..\\win', 'a/b', 'x"; rm -rf /', 'a\r\nSet-Cookie: x=1', '....//....//x']) {
    const name = safeFileName(evil)
    assert.match(name, /^[A-Za-z0-9._-]+$/, `unsafe chars in: ${name}`)
    assert.ok(!name.includes('..'), `contains .. : ${name}`)
    assert.ok(!name.includes('/') && !name.includes('\\'))
  }
})

test('safeFileName keeps normal project codes and falls back for non-latin/empty', () => {
  assert.equal(safeFileName('RYD-P1-report-2026-01-01'), 'RYD-P1-report-2026-01-01')
  assert.equal(safeFileName('مشروع'), 'report')
  assert.equal(safeFileName(''), 'report')
  assert.equal(safeFileName(null, 'x'), 'x')
  assert.ok(safeFileName('a'.repeat(500)).length <= 80)
})

test('attachmentHeader never contains characters that could break the header', () => {
  const header = attachmentHeader('evil"\r\nX-Injected: 1/../..', 'pdf')
  assert.match(header, /^attachment; filename="[A-Za-z0-9._-]+\.pdf"$/)
  assert.ok(!/[\r\n]/.test(header))
})
