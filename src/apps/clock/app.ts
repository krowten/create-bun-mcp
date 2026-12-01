/// <reference lib="dom" />
// Runs in the browser, inside the host's sandboxed iframe. `src/apps/clock/index.ts` bundles it into the page.
import { App } from '@modelcontextprotocol/ext-apps'

const time = document.querySelector<HTMLElement>('#time')
const refresh = document.querySelector<HTMLButtonElement>('#refresh')
if (!time || !refresh) throw new Error('The clock page is missing its #time or #refresh element')

const app = new App({ name: 'Clock', version: '1.0.0' })

const show = (result: { content?: { type: string; text?: string }[] }) => {
  time.textContent = result.content?.find((block) => block.type === 'text')?.text ?? 'No time in the result'
}

// The result of the tool call that opened this UI. Set before connect() so the first result is not missed.
app.ontoolresult = show

// The UI can call the server's tools itself, through the host
refresh.addEventListener('click', async () => show(await app.callServerTool({ name: 'show-time', arguments: {} })))

await app.connect()
