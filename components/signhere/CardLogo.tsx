/** The mark of the card game: a credit card with the blue pen signing the strip on the back. */
export default function CardLogo({ title = "Plastic" }: { title?: string }) {
  return <svg className="sg-logo" viewBox="0 0 650 400" role="img" aria-label={title}><g transform="rotate(-5 325 200)">
    <path d="M52 34H598q24 0 24 24V342q0 24-24 24H52q-24 0-24-24V58q0-24 24-24Z" fill="#c8361d" /><path d="M28 74H622V134H28Z" fill="#1b1c1e" />
    <path d="M62 168H470V246H62Z" fill="#fffdf8" /><path d="M62 181H470M62 194H470M62 207H470M62 220H470M62 233H470" stroke="#e7dcc4" strokeWidth="3" /><path d="M482 168H584V246H482Z" fill="#ffc930" /><text x="533" y="224" className="cc-no" fill="#1b1c1e" textAnchor="middle">019</text>
    <path className="pen" pathLength={1} d="M84 226C110 160 140 168 120 214S150 200 164 190 170 232 190 210 204 180 214 204 232 222 246 196 262 176 270 212 300 204 312 188 320 226 344 206 380 196 440 200" fill="none" stroke="#1d3fa8" strokeWidth="9" strokeLinecap="round" /><text x="62" y="334" fill="#fffdf8" className="cc-name">Credit Card</text></g></svg>;
}
