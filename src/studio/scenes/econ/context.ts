import { createContext } from "react";
import type { Econ } from "../../econ/schema";
// The episode's numbers, for any scene that draws from them.
export const EconContext = createContext<Econ | undefined>(undefined);
