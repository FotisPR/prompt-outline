import { test, expect } from 'claude-code/testing'
import { toPrompts } from './register'

test('keeps typed prompts, drops tool results and system rows', async () => {
  const out = toPrompts([
    { role: 'user', uuid: 'u1', text: 'check my mails <system-reminder>x</system-reminder>' },
    { role: 'user', text: '', toolResults: [{}] },
    { role: 'user', text: '<task-notification>done</task-notification>' },
    { role: 'assistant', text: 'ok' },
    { role: 'user', text: 'a'.repeat(200) },
  ])
  expect(out.length).toBe(2)
  expect(out[0]).toEqual({ id: 'u1', preview: 'check my mails' })
  expect(out[1].preview.length).toBe(90)
})
