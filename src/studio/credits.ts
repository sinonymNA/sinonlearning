// Where a picture came from, for the clip label and the credits file.
import { itemOf } from "./media.ts";
import { cutoutOf } from "./pack.ts";

export const creditOf = (url: string | undefined) => itemOf(url)?.credit ?? cutoutOf(url)?.credit;
