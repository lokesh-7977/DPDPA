export const usersKeys = {
  all: ["users"] as const,
  org: (orgId: string) => [...usersKeys.all, orgId] as const,
  list: (orgId: string) => [...usersKeys.org(orgId), "list"] as const,
};
