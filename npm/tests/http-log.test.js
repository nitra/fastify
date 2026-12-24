import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const indexUrl = new URL('../src/index.js', import.meta.url).href

// Запускаємо пакет в окремому процесі, бо HTTP_LOG читається під час імпорту
const script = `
  const { app } = await import(${JSON.stringify(indexUrl)})
  app.get('/ok', () => ({ ok: true }))
  app.get('/bad', (req, reply) => reply.code(404).send({ error: true }))
  app.get('/err', () => { throw new Error('boom') })
  for (const url of ['/ok', '/bad', '/err']) await app.inject(url)
  await app.close()
`

/**
 * Запускає пакет в окремому процесі з заданим HTTP_LOG і повертає його вивід.
 * @param {string} [httpLog] значення HTTP_LOG; без аргументу змінна не задається
 * @returns {string} stdout + stderr процесу
 */
function run(httpLog) {
  // JSON-режим (OTLP): без нього pretty-формат розгортає весь об'єкт req і вивід стає величезним
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    OTEL_RESOURCE_ATTRIBUTES: 'service.name=test',
    OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: '127.0.0.1:4317'
  }
  delete env.HTTP_LOG
  if (httpLog) env.HTTP_LOG = httpLog
  const res = spawnSync(process.execPath, ['-e', script], { cwd: fileURLToPath(new URL('..', import.meta.url)), env, encoding: 'utf8' })
  if (res.status !== 0) throw new Error(res.stderr)
  return res.stdout + res.stderr
}

const count = (text, needle) => text.split(needle).length - 1

describe('HTTP_LOG', () => {
  test('без HTTP_LOG логуються всі запити, як раніше', () => {
    const out = run()
    expect(count(out, 'incoming request')).toBe(3)
    expect(count(out, 'request completed')).toBe(3)
  })

  test('HTTP_LOG=errors лишає лише відповіді 4xx/5xx', () => {
    const out = run('errors')
    expect(count(out, 'incoming request')).toBe(0)
    expect(count(out, 'request completed')).toBe(2)
    expect(out).toContain('/bad')
    expect(out).toContain('/err')
    expect(out).not.toContain('/ok')
    expect(count(out, '"level":40')).toBe(2)
  })

  test('HTTP_LOG=off вимикає access-логи повністю', () => {
    const out = run('off')
    expect(count(out, 'incoming request')).toBe(0)
    expect(count(out, 'request completed')).toBe(0)
  })
})
