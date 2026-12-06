// Derives the shared sector identifier type from the approved sector list.
import type { SECTORS } from "../ValueList/Sectors";

export type Sector = (typeof SECTORS)[number];
