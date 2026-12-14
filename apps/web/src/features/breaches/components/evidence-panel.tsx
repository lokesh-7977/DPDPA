import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Input, Label, TextField, linkClass } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDateTime } from "../../../lib/formatters/index.ts";
import { artifactHref } from "../../../lib/artifacts.ts";
import { checkUpload, EVIDENCE_TYPES } from "../../../lib/uploads.ts";
import { uploadBreachEvidenceMutationOptions } from "../../../mutations/breaches/index.ts";
import { breachEvidenceQueryOptions } from "../../../queries/breaches/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";

export function EvidencePanel({ orgId, breachId }: { orgId: string; breachId: string }) {
  const { data } = useSuspenseQuery(breachEvidenceQueryOptions(orgId, breachId));
  const canWrite = useCan("data.write");
  const upload = useMutation(uploadBreachEvidenceMutationOptions(orgId, breachId));
  const [problem, setProblem] = useState<string | null>(null);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setProblem("Choose a file");
      return;
    }
    // Checked before a byte is sent (the server checks again, the API checks the signature).
    const err = checkUpload(file, EVIDENCE_TYPES);
    setProblem(err);
    if (err) return;
    upload.mutate(form, { onSuccess: () => formEl.reset() });
  }

  return (
    <div className="flex flex-col gap-4">
      {data.length === 0 ? (
        <p className="text-sm text-muted">No evidence yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-separator text-sm">
          {data.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block truncate">{e.description ?? "Evidence file"}</span>
                <span className="text-xs text-muted">{formatDateTime(e.createdAt)}</span>
              </span>
              <a className={linkClass} href={artifactHref(orgId, e.artifactId)} download>
                Download
              </a>
            </li>
          ))}
        </ul>
      )}
      {canWrite ? (
        <form onSubmit={onSubmit} className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-4">
          <FormMessage error={problem ?? (upload.isError ? toErrorMessage(upload.error) : null)} success={upload.isSuccess ? "Uploaded" : null} />
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">File</span>
            <input
              name="file"
              type="file"
              accept={EVIDENCE_TYPES.join(",")}
              className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-default file:px-3 file:py-1.5"
            />
            <span className="text-xs text-muted">PDF, PNG, JPEG, text, CSV or JSON, up to 10 MB.</span>
          </label>
          <TextField name="description" fullWidth>
            <Label>Description</Label>
            <Input maxLength={1000} />
          </TextField>
          <Button type="submit" size="sm" variant="outline" isPending={upload.isPending} className="self-start">
            Upload evidence
          </Button>
        </form>
      ) : null}
    </div>
  );
}
