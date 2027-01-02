/** The mark of the car game: the paper tag a dealer ties to a key. */
export default function CarLogo({ title = "Used Car" }: { title?: string }) {
  return <svg className="sg-logo" viewBox="0 0 650 400" role="img" aria-label={title}>
    <path d="M150 62H628V338H150L62 250V150Z" fill="#ffc930" stroke="#ffc930" strokeWidth="20" strokeLinejoin="round" /><circle cx="128" cy="200" r="21" fill="#fffdf8" stroke="#1b1c1e" strokeWidth="7" />
    <path className="pen" pathLength="1" d="M128 200C96 120 30 96 22 150C14 206 92 232 128 200C100 262 62 300 24 372" fill="none" stroke="#1d3fa8" strokeWidth="8" strokeLinecap="round" />
    <text x="196" y="184" fill="#1b1c1e">Used</text><text x="196" y="292" fill="#1b1c1e">Car</text></svg>;
}
