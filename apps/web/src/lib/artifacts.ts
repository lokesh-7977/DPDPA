/** Download URL of an API artifact (served by routes/api/orgs/$orgId/artifacts/$artifactId.ts). */
export const artifactHref = (orgId: string, artifactId: string): string =>
  `/api/orgs/${encodeURIComponent(orgId)}/artifacts/${encodeURIComponent(artifactId)}`;
