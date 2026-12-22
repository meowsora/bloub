import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BloubBot, defaultCycle } from '@meowsora/bloub-react'
import type { BloubBotRef, StateId } from '@meowsora/bloub-react'

const { blocks } = defaultCycle()

function FlatAvatar() {
  const avatar = useRef<BloubBotRef>(null)
  const [state, setState] = useState<StateId>('idle')

  return (
    <>
      <BloubBot
        ref={avatar}
        shape="ghost"
        size={96}
        follow
        cycle={blocks}
        onBlockChange={(position) => setState(position.state)}
      />
      <button onClick={() => avatar.current?.seek(state === 'idle' ? 1 : 0)}>Toggle thinking</button>
      <output>{state}</output>
    </>
  )
}

createRoot(document.getElementById('app')!).render(<FlatAvatar />)
