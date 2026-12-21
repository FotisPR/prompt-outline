import { test, expect } from 'claude-code/testing'
import { toPrompt } from './register'

const u = (content: unknown, extra = {}) => JSON.stringify({ type: 'user', uuid: 'u1', message: { role: 'user', content }, ...extra })

test('keeps typed prompts, drops tool results, meta and system rows', async () => {
  expect(toPrompt(u('check my mails <system-reminder>x</system-reminder>'))).toEqual({ id: 'u1', preview: 'check my mails' })
  expect(toPrompt(u([{ type: 'text', text: 'see image' }, { type: 'image' }]))?.preview).toBe('see image')
  expect(toPrompt(u([{ type: 'tool_result', content: 'x' }]))).toBeUndefined()
  expect(toPrompt(u('hi', { isMeta: true }))).toBeUndefined()
  expect(toPrompt(u('<task-notification>done</task-notification>'))).toBeUndefined()
  expect(toPrompt(u('[Request interrupted by user]'))).toBeUndefined()
  expect(toPrompt('{"type":"assistant"}')).toBeUndefined()
  expect(toPrompt(u('a'.repeat(200)))?.preview.length).toBe(90)
})
