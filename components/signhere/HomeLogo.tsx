/** The mark of the apartment game: a doormat with the new key lying on it. */
export default function HomeLogo({ title = "First Place" }: { title?: string }) {
  return <svg className="sg-logo" viewBox="0 0 650 400" role="img" aria-label={title}>
    <path d="M22 66l16-10-16-10 18 2V352l-18 2 16-10-16-10 0-34 18 2M22 100l18-6M22 134l18-6M22 168l18-6M22 202l18-6M22 236l18-6M22 270l18-6M628 66l-16-10 16-10M628 100l-18-6M628 134l-18-6M628 168l-18-6M628 202l-18-6M628 236l-18-6M628 270l-18-6M628 304l-18-6M628 338l-18-6" stroke="#9a6526" strokeWidth="7" fill="none" strokeLinecap="round" />
    <path d="M36 36H614V364H36Z" fill="#cf9443" /><path d="M58 58H592V342H58Z" fill="none" stroke="#1b1c1e" strokeWidth="14" />
    <text x="92" y="182" fill="#1b1c1e">First</text><text x="92" y="290" fill="#1b1c1e">Place</text>
    <g transform="rotate(-28 480 210)"><circle cx="480" cy="128" r="44" fill="none" stroke="#fffdf8" strokeWidth="24" /><path d="M480 170V306M480 296H520M480 256H512" stroke="#fffdf8" strokeWidth="24" fill="none" /></g>
    <path className="pen" pathLength={1} d="M462 84C430 20 520 2 560 34S610 120 566 130" fill="none" stroke="#1d3fa8" strokeWidth="9" strokeLinecap="round" /></svg>;
}
