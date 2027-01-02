import Link from "next/link";
import CarLogo from "./CarLogo";
import Logo from "./Logo";
import TaxLogo from "./TaxLogo";

export default function Door() {
  return <div className="sg-door"><h1><Logo /></h1><p className="lead">Practice the paperwork of real life, using the real forms and a made-up name.</p><div className="sg-games"><Link href="/signhere/car"><CarLogo /><span>Buy a car</span></Link><Link href="/signhere/taxes"><TaxLogo /><span>File your taxes</span></Link></div></div>;
}
