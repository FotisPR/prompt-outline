export type Prompt = { id?: string; preview: string }

declare module 'claude-code' {
  interface PluginState {
    'prompt-outline': { prompts: Shaped<Prompt[]>; seen: Shaped<number> }
  }
}
