// Setting up YouTube, once: the studio talks to it as the author's own app.
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { button, lime, note, TextField } from "../fields";
import { Copy } from "../panels";
import * as youtube from "../../publish/youtube";

const at = (path: string) => `https://console.cloud.google.com/${path}`;
const Go = ({ to, children }: { to: string; children: string }) => <a href={at(to)} target="_blank" rel="noreferrer" className={button + " mt-1.5"}>{children} <ExternalLink size={13} /></a>;
export function SetUp({ client, onClient, onClose }: { client: string; onClient: (id: string) => void; onClose: () => void }) {
  const [id, setId] = useState(client), good = youtube.goodClient(id), [said, setSaid] = useState("");
  const steps = [
    <>Make a project. Any name will do. Sign in with the Google account that owns your channel.<br /><Go to="projectcreate">New project</Go></>,
    <>Switch on two things in it: one sends videos, the other brings back the graph of who stayed.<br /><span className="flex flex-wrap gap-2"><Go to="apis/library/youtube.googleapis.com">YouTube Data API</Go><Go to="apis/library/youtubeanalytics.googleapis.com">YouTube Analytics API</Go></span></>,
    <>Give it a name and your email, choose External, and add yourself as a test user.<br /><Go to="auth/audience">Who may use it</Go></>,
    <>Create a client. Choose Web application, and add this address under Authorized JavaScript origins.<br /><span className="mt-1.5 flex flex-wrap items-center gap-2"><Copy label={location.origin} text={location.origin} /><Go to="auth/clients/create">Create a client</Go></span></>,
    <>Copy the Client ID it shows you and paste it here. It is not a secret. The secret beside it stays with Google.</>,
  ];
  return (
    <div className="space-y-4">
      <h2 className="display text-[26px] leading-tight">Set up YouTube once</h2>
      <p className="text-[14px] leading-relaxed text-[var(--ink-2)]">Google wants every program that sends videos to belong to somebody. This makes the studio yours. After it, sending is one press.</p>
      <ol className="space-y-4">{steps.map((s, i) => <li key={i} className="flex gap-3 text-[14px] leading-relaxed"><span aria-hidden className="display flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--sunk-2)] text-[15px]">{i + 1}</span><div className="min-w-0 flex-1">{s}</div></li>)}</ol>
      <TextField label="Client ID" value={id} placeholder="1234-abc.apps.googleusercontent.com" onChange={(v) => { setId(v); setSaid(""); }} />
      {id.trim() && !good && <p className="text-[13px] text-[var(--warn)]">It ends in .apps.googleusercontent.com. This looks like something else.</p>}
      {said && <p role="status" className="text-[13px] font-semibold">{said}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={lime} disabled={!good} onClick={() => { onClient(id); void youtube.readySignIn().then(() => youtube.signIn()).then(() => setSaid("Connected. You can send films now."), (e: Error) => setSaid(e.message)); }}>Save and sign in</button>
        <button type="button" className={button} onClick={onClose}>Back</button>
        {client && <button type="button" className={button} onClick={() => { youtube.signOut(); setSaid("Signed out."); }}>Sign out</button>}
      </div>
      <p className={note}>The first time, Google says it has not checked this app. It means your own studio: choose Continue. You can take this permission back at any time in your <a className="underline" href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">Google account</a>. How Google handles your data is in its <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">privacy policy</a>.</p>
    </div>
  );
}
