/** The mark of "One life": a birthday cake with a candle for every year from 17 to 25, each burned down a little less, and the icing in pen. */
export default function LifeLogo({ title = "One Life" }: { title?: string }) {
  const at = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return <svg className="sg-logo" viewBox="0 0 650 400" role="img" aria-label={title}>
    {at.map((i) => { const x = 93 + i * 58, top = 112 - i * 9; return <g key={i}><path d={`M${x} 170V${top}`} stroke={["#1d3fa8", "#8b9199", "#c8351b"][i % 3]} strokeWidth="17" /><path d={`M${x} ${top - 44}C${x + 15} ${top - 24} ${x + 12} ${top - 8} ${x} ${top - 8}S${x - 15} ${top - 24} ${x} ${top - 44}Z`} fill="#f59a16" /></g>; })}
    <path d="M44 166H606V358H44Z" fill="#c8351b" /><path d="M18 352H632V378H18Z" fill="#8b9199" />
    <text x="325" y="318" textAnchor="middle" fill="#fffdf8">One Life</text>
    <path d="M44 160H606V196C588 226 566 226 548 198C530 226 508 226 490 198C472 226 450 226 432 198C414 226 392 226 374 198C356 226 334 226 316 198C298 226 276 226 258 198C240 226 218 226 200 198C182 226 160 226 142 198C124 226 102 226 84 198C74 216 56 216 44 196Z" fill="#ffe08a" />
    <path className="pen" pathLength={1} d="M52 186C66 212 76 208 84 190C102 216 124 216 142 190C160 216 182 216 200 190C218 216 240 216 258 190C276 216 298 216 316 190C334 216 356 216 374 190C392 216 414 216 432 190C450 216 472 216 490 190C508 216 530 216 548 190C566 216 588 212 598 186" fill="none" stroke="#1d3fa8" strokeWidth="9" strokeLinecap="round" /></svg>;
}
