import { queryOptions } from "@tanstack/react-query";
import { getAccessReview, getMyTraining, getTraining, listAccessReviews } from "../../server/functions/workforce/index.ts";

export const trainingKeys = {
  all: (orgId: string) => ["training", orgId] as const,
  overview: (orgId: string) => [...trainingKeys.all(orgId), "overview"] as const,
  mine: (orgId: string) => [...trainingKeys.all(orgId), "mine"] as const,
};
export const accessReviewKeys = {
  all: (orgId: string) => ["access-reviews", orgId] as const,
  list: (orgId: string) => [...accessReviewKeys.all(orgId), "list"] as const,
  detail: (orgId: string, id: string) => [...accessReviewKeys.all(orgId), "detail", id] as const,
};

export const trainingQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: trainingKeys.overview(orgId), queryFn: () => getTraining({ data: { orgId } }) });
export const myTrainingQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: trainingKeys.mine(orgId), queryFn: () => getMyTraining({ data: { orgId } }) });
export const accessReviewsQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: accessReviewKeys.list(orgId), queryFn: () => listAccessReviews({ data: { orgId } }) });
export const accessReviewQueryOptions = (orgId: string, reviewId: string) =>
  queryOptions({ queryKey: accessReviewKeys.detail(orgId, reviewId), queryFn: () => getAccessReview({ data: { orgId, reviewId } }) });
