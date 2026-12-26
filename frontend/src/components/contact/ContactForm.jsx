"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Field } from "@/components/account/AuthForm";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const TOPICS = ["A product or a size", "My order or delivery", "A return or exchange", "Something made to order", "My account", "Something else"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClass =
    "w-full bg-white border border-emerald-royal/20 px-4 py-3.5 text-base md:text-sm text-emerald-royal outline-none focus:border-heritage-gold focus:ring-1 focus:ring-heritage-gold/40 placeholder:text-emerald-royal/60";

export function ContactForm() {
    const { user } = useAuth();
    const product = useSearchParams().get("product"); // from "Ask us about this piece" on a product page
    const [form, setForm] = useState({
        name: "", email: "", phone: "", topic: product ? TOPICS[0] : "", message: product ? `I have a question about "${product}": ` : "", website: "",
    });
    const [errors, setErrors] = useState({});
    const [problem, setProblem] = useState(null);
    const [sending, setSending] = useState(false);
    const [thanks, setThanks] = useState(null);

    // Fill in who is signed in, once their profile is there.
    const [prefilledFor, setPrefilledFor] = useState(null);
    if (user && prefilledFor !== user.id) {
        setPrefilledFor(user.id);
        setForm((f) => ({ ...f, name: f.name || user.name || "", email: f.email || user.email || "", phone: f.phone || user.phone || "" }));
    }

    const setField = (name) => (e) => {
        setForm((f) => ({ ...f, [name]: e.target.value }));
        if (errors[name]) setErrors((errs) => ({ ...errs, [name]: undefined }));
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        if (sending) return;
        const errs = {};
        if (!form.name.trim()) errs.name = "Please enter your name.";
        if (!form.email.trim()) errs.email = "Please enter your email address, so we can answer you.";
        else if (!EMAIL_RE.test(form.email.trim())) errs.email = "Please enter a valid email address.";
        if (!form.message.trim()) errs.message = "Please write your message.";
        setErrors(errs);
        setProblem(null);
        const first = Object.keys(errs)[0];
        if (first) {
            document.getElementById(first)?.focus();
            return;
        }

        setSending(true);
        const res = await api.sendMessage(form);
        setSending(false);
        if (res.ok) {
            setThanks(res.message);
            return;
        }
        const fieldErrors = Object.fromEntries(Object.entries(res.errors).map(([field, messages]) => [field, [messages].flat()[0]]));
        setErrors(fieldErrors);
        if (!Object.keys(fieldErrors).length) setProblem(res.message);
    };

    if (thanks) {
        return (
            <div role="status" className="text-center py-10">
                <CheckCircle2 size={44} className="mx-auto mb-5 text-emerald-royal" aria-hidden="true" />
                <p className="font-serif text-xl text-emerald-royal mb-6">{thanks}</p>
                <button
                    type="button"
                    onClick={() => {
                        setThanks(null);
                        setForm((f) => ({ ...f, topic: "", message: "" }));
                    }}
                    className="text-sm font-bold text-emerald-royal underline underline-offset-4 hover:text-heritage-gold"
                >
                    Send another message
                </button>
            </div>
        );
    }

    const field = (name) => ({
        id: name, name, value: form[name], onChange: setField(name),
        className: cn(inputClass, errors[name] && "border-red-400"),
        "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `${name}-error` : undefined,
    });

    return (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
            {problem && (
                <p role="alert" className="flex items-start gap-2 bg-red-50 border-l-4 border-red-500 p-3 text-sm text-red-700">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {problem}
                </p>
            )}
            <div className="grid sm:grid-cols-2 gap-5">
                <Field id="name" label="Your name" required error={errors.name}>
                    <input {...field("name")} type="text" autoComplete="name" required maxLength={120} />
                </Field>
                <Field id="email" label="Email" required error={errors.email}>
                    <input {...field("email")} type="email" autoComplete="email" required maxLength={150} placeholder="you@example.com" />
                </Field>
                <Field id="phone" label="Phone (optional)" error={errors.phone}>
                    <input {...field("phone")} type="tel" autoComplete="tel" maxLength={30} placeholder="0412 345 678" />
                </Field>
                <Field id="topic" label="What is it about?" error={errors.topic}>
                    <select {...field("topic")} className={cn(inputClass, "min-h-[52px]")}>
                        <option value="">Choose…</option>
                        {TOPICS.map((topic) => <option key={topic}>{topic}</option>)}
                    </select>
                </Field>
            </div>
            <Field id="message" label="Your message" required error={errors.message} hint="Is it about an order? Please add the order number.">
                <textarea {...field("message")} required rows={6} maxLength={3000} />
            </Field>
            {/* People don't see this field. Programs that fill in everything do, and the server ignores their message. */}
            <div className="absolute -left-[9999px]" aria-hidden="true">
                <label htmlFor="website">Leave this empty</label>
                <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={setField("website")} />
            </div>
            <button
                type="submit"
                disabled={sending}
                aria-busy={sending}
                className="w-full py-4 min-h-[52px] bg-emerald-royal text-white uppercase tracking-widest text-xs font-bold hover:bg-heritage-gold transition-colors shadow-lg disabled:opacity-60 flex items-center justify-center gap-2"
            >
                {sending && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                {sending ? "Sending…" : "Send message"}
            </button>
        </form>
    );
}
