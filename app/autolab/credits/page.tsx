import Link from "next/link";
import notices from "./notices.json";

export const metadata = { title: "Credits and licenses · AutoLab · Sinon Labs" };

export default function Credits() {
  const link = { color: "#78baff", textDecoration: "underline", textUnderlineOffset: "4px" };
  return (
    <main style={{ minHeight: "100dvh", background: "#10161f", color: "#edf3fa", padding: "40px 6vw", lineHeight: 1.65 }}>
      <div style={{ maxWidth: 760, margin: "auto" }}>
        <Link style={link} href="/autolab">← Back to AutoLab</Link>
        <h1 style={{ fontSize: "clamp(26px, 5vw, 38px)", fontWeight: 650, margin: "24px 0 8px" }}>
          Credits and licenses
        </h1>
        <p style={{ color: "#bbcadc", marginBottom: 24 }}>
          Sinon Labs created the vehicle and engine models for AutoLab. Your browser
          builds each part from its dimensions. This fictional vehicle is for training
          only. For work on a real car, use the manufacturer’s service information.
        </p>
        {notices.map(({ name, url, notice }) => (
          <details key={name} style={{ borderTop: "1px solid #344357", padding: "14px 0" }}>
            <summary style={{ cursor: "pointer", fontWeight: 600, padding: "6px 0" }}>{name}</summary>
            <a style={link} href={url}>Visit {name} website</a>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", marginTop: 16, color: "#c8d5e6", fontSize: 14 }}>
              {notice}
            </pre>
          </details>
        ))}
      </div>
    </main>
  );
}
