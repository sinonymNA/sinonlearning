/** The mark of the job game: a name tag, filled in with the same blue pen as the signature. */
export default function JobLogo({ title = "First Job" }: { title?: string }) {
  return <svg className="sg-logo" viewBox="0 0 650 400" role="img" aria-label={title}>
    <path d="M290 10h70v46h-70z" fill="#8d9298" /><path d="M276 40h98v22h-98z" fill="#5f646a" />
    <path d="M34 66H616V376H34Z" fill="#c8361d" stroke="#c8361d" strokeWidth="24" strokeLinejoin="round" /><path d="M34 160H616V340H34Z" fill="#fffdf8" /><path d="M22 340H628V376H22Z" fill="#ffc930" stroke="#ffc930" strokeWidth="16" strokeLinejoin="round" />
    <text className="jo-hi" x="325" y="130" fill="#fffdf8" textAnchor="middle">HELLO, IT’S MY</text><text className="jo-pen" x="325" y="290" fill="#1d3fa8" textAnchor="middle" transform="rotate(-3 325 250)">First Job</text></svg>;
}
