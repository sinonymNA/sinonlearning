import Link from "next/link";
import type { ComponentType } from "react";
import CarLogo from "./CarLogo";
import CardLogo from "./CardLogo";
import CollegeLogo from "./CollegeLogo";
import HomeLogo from "./HomeLogo";
import JobLogo from "./JobLogo";
import LifeLogo from "./LifeLogo";
import Logo from "./Logo";
import TaxLogo from "./TaxLogo";

const GAMES: [string, ComponentType, string][] = [["college", CollegeLogo, "Pay for college"], ["card", CardLogo, "Get a credit card"], ["job", JobLogo, "Start a job"], ["taxes", TaxLogo, "File your taxes"], ["car", CarLogo, "Buy a car"], ["apartment", HomeLogo, "Rent an apartment"]];
export default function Door() {
  return <div className="sg-door"><h1><Logo /></h1><p className="lead">Practice the paperwork of real life, using the real forms and a made-up name.</p><div className="sg-games">{GAMES.map(([id, Mark, name]) => <Link key={id} href={`/signhere/${id}`}><Mark /><span>{name}</span></Link>)}</div><Link className="li-door" href="/signhere/life"><LifeLogo /><span><b>Play one life</b> Sign all six for the same person, from 17 to 25, and see where she ends up.</span></Link></div>;
}
