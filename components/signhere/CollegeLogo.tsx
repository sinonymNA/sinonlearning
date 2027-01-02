/** The mark of the college game: a felt pennant on a stick, stitched by hand. */
export default function CollegeLogo({ title = "College Offers" }: { title?: string }) {
  return <svg className="sg-logo" viewBox="0 0 650 400" role="img" aria-label={title}>
    <path d="M70 62C230 78 430 138 622 200C430 262 230 322 70 338Z" fill="#ffc930" stroke="#ffc930" strokeWidth="20" strokeLinejoin="round" /><path d="M60 52H118V348H60Z" fill="#c8361d" />
    <path className="pen" pathLength="1" d="M42 24C46 140 38 260 44 384" fill="none" stroke="#1d3fa8" strokeWidth="15" strokeLinecap="round" /><path d="M44 92l22 -7M44 142l22 -6M44 258l22 6M44 308l22 7" stroke="#1d3fa8" strokeWidth="8" strokeLinecap="round" />
    <text x="138" y="196" fill="#1b1c1e">College</text><text className="co-small" x="140" y="262" fill="#1b1c1e">Offers</text></svg>;
}
