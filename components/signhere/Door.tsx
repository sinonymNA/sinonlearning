import Link from "next/link";
import Logo from "./Logo";

export default function Door() {
  return <div className="sg-door"><h1><Logo /></h1><p className="lead">Buy a used car using the same forms you would sign at a real dealer.</p><Link className="btn" href="/signhere/car">Start</Link></div>;
}
