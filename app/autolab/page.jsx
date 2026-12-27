import { getArcadeUser } from '@/lib/arcadeAuth'
import Game from './Game'
import './game.css'
import './lab.css'
export const metadata = {
  title: 'AutoLab · Sinon Labs',
  description: 'Interactive mechanical training laboratory',
}
export default async function Page({ searchParams }) {
  const user = await getArcadeUser()
  return (
    <Game
      direct={(await searchParams).play === 'workshop'}
      owner={user ? (user.kind || 'arcade') + ':' + user.id : 'guest'}
    />
  )
}
