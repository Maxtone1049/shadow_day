"use client";

import { useRouter } from "next/navigation";
import { apiCall } from "@/lib/client/api";

export default function SignOut() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-secondary"
      onClick={async () => {
        await apiCall("/auth/logout", { method: "POST", body: {} });
        router.replace("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
