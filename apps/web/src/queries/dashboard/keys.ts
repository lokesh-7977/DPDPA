export const dashboardKeys = {
  all: ["dashboard"] as const,
  overview: (orgId: string) => [...dashboardKeys.all, orgId, "overview"] as const,
};
