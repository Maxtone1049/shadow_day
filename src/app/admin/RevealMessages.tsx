"use client";

import { useState } from "react";
import MessageThread from "@/components/MessageThread";

// Staff open a conversation deliberately (each opening is audited).
export default function RevealMessages({ bookingId }: { bookingId: string }) {
  const [open, setOpen] = useState(false);
  return open ? <MessageThread bookingId={bookingId} /> : <button type="button" className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(true)}>Show messages</button>;
}
