/** Topics added after the first release, one module per week, merged by content/raw.ts. */
import type { ExtraWeek } from "./types";
import { w01 } from "./w01";
import { w02 } from "./w02";
import { w03 } from "./w03";
import { w04 } from "./w04";
import { w05 } from "./w05";
import { w06 } from "./w06";
import { w07 } from "./w07";
import { w08 } from "./w08";
import { w09 } from "./w09";
import { w10 } from "./w10";
import { w11 } from "./w11";
import { w12 } from "./w12";
import { w13 } from "./w13";
import { w14 } from "./w14";
import { w15 } from "./w15";
import { w16 } from "./w16";
import { researchWeeks } from "./research";

export const extraWeeks: ExtraWeek[] = [w01, w02, w03, w04, w05, w06, w07, w08, w09, w10, w11, w12, w13, w14, w15, w16, ...researchWeeks];
