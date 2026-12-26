"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MailOpen } from "lucide-react";
import { adminFetch, firstError } from "./adminFetch";

const save = (id, is_read) => adminFetch(`/api/admin/messages/${id}`, { method: "PUT", body: { is_read } });

/** Marks the message as read when it is opened, and lets the admin mark it as unread again. */
export function MessageRead({ id, isRead }) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const opened = useRef(false);

    useEffect(() => {
        if (opened.current) return; // only on opening, not after "Mark as unread"
        opened.current = true;
        if (!isRead) save(id, true).then((res) => res.ok && router.refresh());
    }, [id, isRead, router]);

    async function markUnread() {
        setBusy(true);
        const res = await save(id, false);
        setBusy(false);
        if (!res.ok) return alert(firstError(res));
        router.push("/admin/messages");
        router.refresh();
    }

    return (
        <button type="button" onClick={markUnread} disabled={busy} className="admin-btn">
            <MailOpen size={16} /> Mark as unread
        </button>
    );
}
