# prompt-outline

A Claude Code mod that adds a "Prompts" side pane: every prompt you have sent in the session, in order, as a numbered one-line preview. Click an entry to scroll the transcript to that message. The list refreshes as you send prompts and as each turn completes. Run `/outline` to reopen the pane.

## Install

At the prompt of a terminal session:

```
/plugin install prompt-outline --marketplace FotisPR/prompt-outline
```

Answer `y` to add the marketplace, then pick a scope.

From a shell:

```
claude plugin install prompt-outline --marketplace FotisPR/prompt-outline
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `FotisPR/prompt-outline`, then Add plugin.

## Limits

Reads prompts from the session's transcript file, so prompts from before a compaction are listed too. Tool results, system notices and task notifications are not listed.

In the Claude desktop app a click copies the prompt instead of jumping to it: the app does not let mods scroll its transcript. In a terminal session the click scrolls to the message.
