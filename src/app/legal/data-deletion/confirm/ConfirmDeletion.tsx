"use client";

import ApiForm from "@/components/ApiForm";

export default function ConfirmDeletion({ token }: { token: string }) {
  return (
    <ApiForm path="/data-deletion" method="PATCH" submitLabel="Delete my account and data" toBody={() => ({ t: token })}>
      {() => null}
    </ApiForm>
  );
}
