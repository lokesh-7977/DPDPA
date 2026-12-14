import type { ApiRightsRequest } from "../../types/api.ts";

export type { ApiRightsRequest };

/**
 * Queue row: no requester name / email / identifier / details / response text. Contact data
 * appears only on the request's own page, for the person working it.
 */
export const toRightsRow = (r: ApiRightsRequest) => ({
  id: r.id,
  reference: r.reference,
  type: r.type,
  channel: r.channel,
  status: r.status,
  dueAt: r.dueAt,
  overdue: r.overdue,
  assigneeUserId: r.assigneeUserId,
  principalLinked: r.principalId !== null,
  createdAt: r.createdAt,
});
export type RightsRow = ReturnType<typeof toRightsRow>;
