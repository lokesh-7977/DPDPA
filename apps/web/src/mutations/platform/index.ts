import { mutationOptions } from "@tanstack/react-query";
import { platformKeys } from "../../queries/platform/index.ts";
import { addRestriction, createPlatformOrg, endBreakGlass, liftRestriction, setPlatformOrgStatus, startBreakGlass } from "../../server/functions/platform/index.ts";

type DataOf<F extends (arg: { data: never }) => unknown> = Parameters<F>[0]["data"];

export const createOrgMutation = () =>
  mutationOptions({
    mutationFn: (input: DataOf<typeof createPlatformOrg>) => createPlatformOrg({ data: input }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: platformKeys.orgs() }),
  });

export const orgStatusMutation = () =>
  mutationOptions({
    mutationFn: (input: DataOf<typeof setPlatformOrgStatus>) => setPlatformOrgStatus({ data: input }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: platformKeys.orgs() }),
  });

export const breakGlassMutation = () => mutationOptions({ mutationFn: (input: DataOf<typeof startBreakGlass>) => startBreakGlass({ data: input }) });
export const endBreakGlassMutation = () => mutationOptions({ mutationFn: (input: DataOf<typeof endBreakGlass>) => endBreakGlass({ data: input }) });

export const addRestrictionMutation = () =>
  mutationOptions({
    mutationFn: (input: DataOf<typeof addRestriction>) => addRestriction({ data: input }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: platformKeys.all }),
  });

export const liftRestrictionMutation = () =>
  mutationOptions({
    mutationFn: (input: DataOf<typeof liftRestriction>) => liftRestriction({ data: input }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: platformKeys.all }),
  });
