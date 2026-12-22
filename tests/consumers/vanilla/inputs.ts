import { BloubBot } from '@meowsora/bloub'
import type { ExpressionId } from '@meowsora/bloub'
import { PlushBot } from '@meowsora/bloub/plush'

declare const target: Element
declare const expression: ExpressionId | undefined
const props = { expression, size: undefined, color: undefined }
const flat = new BloubBot({ target, ...props })
const plush = new PlushBot({ target, ...props })

BloubBot.renderToString(props)
PlushBot.renderToString(props)
flat.update({ frozenAt: undefined, cycle: undefined })
flat.update({ cycle: [{ state: 'idle', duration: 1 }], state: undefined, playing: true })
plush.update({ frozenAt: undefined, character: undefined })
plush.retry()

// @ts-expect-error Mounting requires a target.
new BloubBot({ target: undefined })
// @ts-expect-error Cycle blocks still require a duration.
flat.update({ cycle: [{ state: 'idle' }] })
// @ts-expect-error A state and a cycle exclude each other.
new BloubBot({ target, state: 'idle', cycle: [{ state: 'idle', duration: 1 }] })
