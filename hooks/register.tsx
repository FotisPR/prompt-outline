import { atom, read, update } from 'claude-code'
import type { Engine, Register } from 'claude-code'

import type { Prompt } from '../types'

const PANE = 'prompt-outline'
const CHUNK = 4 * 1024 * 1024
const prompts = atom({ plugin: 'prompt-outline', key: 'prompts' } as const, [], { shape: 'prompts-3' })
// bytes of the transcript file already parsed, so each refresh reads only what was appended
const seen = atom({ plugin: 'prompt-outline', key: 'seen' } as const, 0, { shape: 'seen-1' })

const clean = (text: string) =>
  text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').replace(/\s+/g, ' ').trim()

// One transcript line -> the prompt it holds, if it is one the person typed.
export const toPrompt = (line: string): Prompt | undefined => {
  if (!line.includes('"type":"user"')) return
  let o: any
  try { o = JSON.parse(line) } catch { return }
  if (o.type !== 'user' || o.isMeta || o.isCompactSummary || o.isSidechain) return
  const c = o.message?.content
  const raw = typeof c === 'string' ? c
    : Array.isArray(c) && !c.some((b: any) => b.type === 'tool_result')
      ? c.filter((b: any) => b.type === 'text').map((b: any) => b.text).join(' ') : ''
  const t = clean(raw)
  if (!t || t.startsWith('<') || t.startsWith('[Request interrupted') || t.startsWith('This session is being continued')) return
  return { id: o.uuid, preview: t.length > 90 ? t.slice(0, 89) + '…' : t }
}

async function refresh($: Engine) {
  const { transcriptPath } = await $.session.info()
  if (!transcriptPath) return
  const { size } = await $.fs.stat(transcriptPath)
  let offset = await read($, seen)
  if (size < offset) offset = 0
  const found: Prompt[] = []
  while (offset < size) {
    const text = await $.fs.read(transcriptPath, { offset, length: Math.min(CHUNK, size - offset) })
    const end = text.lastIndexOf('\n')
    if (end < 0) {
      // shortcut: a single line over 4 MiB (a huge tool result) is skipped whole, never a typed prompt in practice
      if (size - offset > CHUNK) { offset += CHUNK; continue }
      break // last line still being written
    }
    for (const line of text.slice(0, end).split('\n')) {
      const p = toPrompt(line)
      if (p) found.push(p)
    }
    offset += new TextEncoder().encode(text.slice(0, end + 1)).length
  }
  const start = await read($, seen)
  await update($, seen, () => offset)
  if (found.length) await update($, prompts, list => (offset > start && start > 0 ? [...list, ...found] : found))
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
              if (!('deny' in r)) return
              // this surface can't scroll its transcript for a plugin: hand over the text instead
              await $.ui.copy({ text: p.preview.replace(/…$/, '') })
              $.ui.toast(`Can't jump on this surface (${r.deny}). Prompt ${i + 1} copied.`)
            }}
          />
        ))}
      </Box>
    )
  })
}
