import { Lightbulb, LightbulbOff } from "lucide-react";
import type { Lights } from "./lights";
import { iconButton } from "./fields";
export function Lamp({ lights, onClick }: { lights: Lights; onClick: () => void }) {
  const Icon = lights === "day" ? LightbulbOff : Lightbulb, name = lights === "day" ? "Turn the lights down" : "Turn the lights up";
  return <button type="button" className={iconButton} aria-label={name} title={name} onClick={onClick}><Icon size={18} /></button>;
}
