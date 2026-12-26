import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Mail } from "lucide-react";
import { adminGet } from "@/lib/adminApi";
import { dateTime } from "@/lib/admin/format";
import { DeleteButton } from "@/components/admin/DeleteButton";
import { MessageRead } from "@/components/admin/MessageRead";

export const metadata = { title: "Message" };

/** One message from the contact page. Opening it marks it as read. */
export default async function MessagePage({ params }) {
    const { id } = await params;
    if (!/^\d+$/.test(id)) notFound();
    const { data: message } = await adminGet(`messages/${id}`);

    const subject = `Your message to Noor Banu${message.topic ? `: ${message.topic}` : ""}`;
    const quoted = message.message.split("\n").map((line) => `> ${line}`).join("\n");
    const reply = `mailto:${message.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Hello ${message.name},\n\n\n\n${quoted}`)}`;

    return (
        <div className="space-y-5 max-w-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-serif text-3xl text-emerald-royal break-words min-w-0">{message.name}</h1>
                <Link href="/admin/messages" className="admin-btn"><ChevronLeft size={16} /> All messages</Link>
            </div>

            <section className="admin-card p-5 space-y-5">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                    <div><dt className="text-stone-500">Email</dt><dd className="font-bold break-words">{message.email}</dd></div>
                    <div><dt className="text-stone-500">Phone</dt><dd>{message.phone ? <a href={`tel:${message.phone.replace(/[^\d+]/g, "")}`} className="font-bold hover:underline">{message.phone}</a> : "—"}</dd></div>
                    <div><dt className="text-stone-500">About</dt><dd>{message.topic || "—"}</dd></div>
                    <div><dt className="text-stone-500">Received</dt><dd>{dateTime(message.created_at)}</dd></div>
                </dl>
                <p className="border-t border-stone-100 pt-5 whitespace-pre-line break-words text-stone-900">{message.message}</p>
            </section>

            <div className="flex flex-wrap gap-2">
                <a href={reply} className="admin-btn-primary"><Mail size={16} /> Reply by email</a>
                <MessageRead id={message.id} isRead={message.is_read} />
                <DeleteButton resource="messages" id={message.id} label={`the message from ${message.name}`} redirectTo="/admin/messages" />
            </div>
        </div>
    );
}
