/** The mark: the sticky flag that points at the line on a contract. */
export default function Logo({ title = "Sign Here" }: { title?: string }) {
  return <svg className="sg-logo" viewBox="0 0 650 250" role="img" aria-label={title}>
    <path d="M14 192H262" stroke="currentColor" strokeWidth="7" strokeLinecap="round" /><path d="M20 140l30 34M50 140l-30 34" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
    <path className="pen" pathLength="1" d="M78 176C104 150 128 92 118 78C106 66 92 128 104 166C112 188 128 150 138 142C146 138 138 172 150 170C162 166 164 136 174 140C182 146 168 174 182 172C198 168 204 110 214 112C222 118 204 172 218 170C230 168 238 156 250 150" fill="none" stroke="#1d3fa8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M296 125L374 24H626V226H374Z" fill="#ffc930" stroke="#ffc930" strokeWidth="20" strokeLinejoin="round" /><text x="390" y="112" fill="#1b1c1e">Sign</text><text x="390" y="208" fill="#1b1c1e">Here</text></svg>;
}
