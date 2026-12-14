/**
 * Cookie names on the web origin. `__Host-` binds a cookie to this exact origin (Secure,
 * Path=/, no Domain) and needs https, so production only. The auditor-room session has its own
 * cookie: an auditor is never a member, and a member's session never opens a room.
 */
export const sessionCookieNames = (prod: boolean) => {
  const p = prod ? "__Host-" : "";
  return { access: `${p}dpdpa_at`, refresh: `${p}dpdpa_rt`, org: `${p}dpdpa_org` };
};

export const auditorCookieName = (prod: boolean): string => `${prod ? "__Host-" : ""}dpdpa_aud`;
