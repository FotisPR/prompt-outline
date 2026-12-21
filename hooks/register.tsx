import { atom, read, update } from 'claude-code'
import type { Engine, Register } from 'claude-code'

import type { Prompt } from '../types'

const PANE = 'prompt-outline'
const prompts = atom({ plugin: 'prompt-outline', key: 'prompts' } as const, [], { shape: 'prompts-2' })

const clean = (text: string) =>
  text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').replace(/\s+/g, ' ').trim()

export const toPrompts = (
  msgs: readonly { role: string; text: string; uuid?: string; toolResults?: unknown[] }[],
): Prompt[] =>
  msgs
    .filter(m => m.role === 'user' && !m.toolResults?.length)
    .map(m => ({ id: m.uuid, t: clean(m.text) }))
    .filter(({ t }) => t !== '' && !t.startsWith('<') && !t.startsWith('This session is being continued'))
    .map(({ id, t }) => ({ id, preview: t.length > 90 ? t.slice(0, 89) + '…' : t }))

async function refresh($: Engine) {
  // shortcut: newest 4096 messages only; page with `after` if sessions get longer
  const msgs = await $.session.messages({ last: 4096 })
  if (!Array.isArray(msgs)) return
  const list = toPrompts(msgs)
  if (JSON.stringify(await read($, prompts)) !== JSON.stringify(list)) await update($, prompts, () => list)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const out = await next(e)
    await $.command.register({ name: 'outline', description: 'Open the prompt outline pane' })
    void $.ui.open({ id: PANE, title: 'Prompts' })
    await refresh($)
    return out
  })

  on('command.run', { command: 'outline' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Prompts' })
    await refresh($)
    return { text: 'Prompt outline opened.' }
  })

  on('prompt.submit', async ($, e, next) => {
    const out = await next(e)
    await refresh($)
    return out
  })

  on('turn.complete', async ($, e, next) => {
    const out = await next(e)
    await refresh($)
    return out
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, prompts)

    return (
      <Box flexDirection="column" gap="xs">
        {list.length === 0 && <Text dimColor>No prompts yet.</Text>}
        {list.map((p, i) => (
          <Button
            key={`p${i}`}
            label={`${i + 1}. ${p.preview}`}
            onPress={async () => {
              const r = p.id ? await $.ui.scroll({ to: { requestId: p.id }, block: 'start' }) : { deny: 'no id' }
              if ('deny' in r) $.ui.toast(`Can't scroll there: ${r.deny}`)
            }}
          />
        ))}
      </Box>
    )
  })
}
