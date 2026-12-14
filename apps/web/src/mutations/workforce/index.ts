import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import { adminKeys } from "../../queries/admin/index.ts";
import { controlsKeys } from "../../queries/controls/index.ts";
import { usersKeys } from "../../queries/users/keys.ts";
import { accessReviewKeys, trainingKeys } from "../../queries/workforce/index.ts";
import {
  assignCourse,
  completeAccessReview,
  completeAssignment,
  decideAccessItem,
  saveCourse,
  startAccessReview,
} from "../../server/functions/workforce/index.ts";

type DataOf<F extends (arg: { data: never }) => unknown> = Parameters<F>[0]["data"];

/** Training and access reviews feed DPDP-SEC-01. */
const refreshTraining = (client: QueryClient, orgId: string) =>
  Promise.all([client.invalidateQueries({ queryKey: trainingKeys.all(orgId) }), client.invalidateQueries({ queryKey: controlsKeys.all(orgId) })]);

export const saveCourseMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof saveCourse>, "orgId">) => saveCourse({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refreshTraining(client, orgId),
  });

export const assignCourseMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof assignCourse>, "orgId">) => assignCourse({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refreshTraining(client, orgId),
  });

export const completeAssignmentMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (assignmentId: string) => completeAssignment({ data: { orgId, assignmentId } }),
    onSuccess: (_d, _v, _r, { client }) => refreshTraining(client, orgId),
  });

export const startAccessReviewMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (dueDate: string | null) => startAccessReview({ data: { orgId, dueDate } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: accessReviewKeys.all(orgId) }),
  });

export const decideAccessItemMutation = (orgId: string, reviewId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof decideAccessItem>, "orgId" | "reviewId">) => decideAccessItem({ data: { orgId, reviewId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: accessReviewKeys.detail(orgId, reviewId) }),
  });

/** Completing applies the decisions: members, roles and API keys change. */
export const completeAccessReviewMutation = (orgId: string, reviewId: string) =>
  mutationOptions({
    mutationFn: () => completeAccessReview({ data: { orgId, reviewId } }),
    onSuccess: (_d, _v, _r, { client }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: accessReviewKeys.all(orgId) }),
        client.invalidateQueries({ queryKey: usersKeys.org(orgId) }),
        client.invalidateQueries({ queryKey: adminKeys.apiKeys(orgId) }),
        client.invalidateQueries({ queryKey: controlsKeys.all(orgId) }),
      ]),
  });
