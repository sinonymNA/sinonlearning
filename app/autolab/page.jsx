import { getArcadeUser } from '@/lib/arcadeAuth'
import Lab from './Lab'
import './lab.css'
export const metadata = {
  title: 'AutoLab · Sinon Labs',
  description: 'Interactive mechanical training laboratory',
}
export default async function Page() {
  const user = await getArcadeUser()
  return <Lab owner={user ? (user.kind || 'arcade') + ':' + user.id : 'guest'} />
}
