import { ROLE_LABELS } from "../../../lib/constants/index.ts";
import { ORG_ROLES } from "../../../lib/validation/index.ts";

/** Options for role pickers, in privilege order. Built once at module load. */
export const ROLE_OPTIONS = ORG_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }));
