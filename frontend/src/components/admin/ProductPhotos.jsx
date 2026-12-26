"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, RotateCw, Star, Trash2 } from "lucide-react";
import { getOptimizedImage } from "@/lib/utils";
import { uploadImage } from "./uploadImage";

const AT_ONCE = 3;

/**
 * All photos of a product in one place; the first one is the main photo.
 * A photo is { id, path } once it is saved, and { id, file, preview, error? } until then.
 * `setPhotos` takes a function (old list => new list), because several uploads finish on their own time.
 */
export function ProductPhotos({ photos, setPhotos, invalid }) {
    const [over, setOver] = useState(false);
    const queue = useRef([]);
    const running = useRef(0);
    const previews = useRef([]);

    useEffect(() => {
        const urls = previews.current;
        return () => urls.forEach((url) => URL.revokeObjectURL(url));
    }, []);

    const change = (id, values) => setPhotos((list) => list.map((p) => (p.id === id ? { ...p, ...values } : p)));

    async function work() {
        if (running.current >= AT_ONCE || queue.current.length === 0) return;
        const photo = queue.current.shift();
        running.current++;
        try {
            change(photo.id, { path: await uploadImage(photo.file, "products") });
        } catch (err) {
            change(photo.id, { error: err.message });
        }
        running.current--;
        work();
    }

    function upload(list) {
        queue.current.push(...list);
        for (let i = 0; i < AT_ONCE; i++) work();
    }

    function add(files) {
        const list = Array.from(files || []).filter((file) => file.type.startsWith("image/")).map((file) => {
            const preview = URL.createObjectURL(file);
            previews.current.push(preview);
            return { id: crypto.randomUUID(), file, preview };
        });
        setPhotos((old) => [...old, ...list]);
        upload(list);
    }

    function retry(photo) {
        change(photo.id, { error: undefined });
        upload([photo]);
    }

    const place = (from, to) => setPhotos((list) => {
        const next = [...list];
        next.splice(to, 0, ...next.splice(from, 1));
        return next;
    });

    const tool = "p-2 rounded-md text-stone-600 hover:bg-stone-100 disabled:opacity-30";

    return (
        <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
            onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
            className={`rounded-xl border-2 border-dashed p-3 sm:p-4 transition-colors ${over ? "border-emerald-royal bg-emerald-50" : invalid ? "border-rose-400" : "border-stone-300"}`}
        >
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                {photos.map((photo, i) => (
                    <figure key={photo.id} className="min-w-0">
                        <div className={`relative aspect-[3/4] rounded-lg overflow-hidden bg-stone-100 ${i === 0 ? "ring-2 ring-emerald-royal" : ""}`}>
                            <img src={photo.preview ?? getOptimizedImage(photo.path)} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                            {i === 0 && <span className="admin-badge absolute top-2 left-2 bg-emerald-royal text-white">Main photo</span>}
                            {!photo.path && !photo.error && (
                                <span className="absolute inset-0 flex items-center justify-center bg-white/60"><Loader2 className="animate-spin text-emerald-royal" aria-label="Uploading" /></span>
                            )}
                            {photo.error && (
                                <button type="button" onClick={() => retry(photo)} className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2 bg-white/90 text-rose-700 text-xs font-bold text-center">
                                    <RotateCw size={18} /> {photo.error} Tap to try again.
                                </button>
                            )}
                        </div>
                        <figcaption className="flex justify-between mt-1">
                            {i > 0 ? (
                                <button type="button" onClick={() => place(i, 0)} className={tool} aria-label="Make this the main photo" title="Make this the main photo"><Star size={16} /></button>
                            ) : <span className="w-8" />}
                            <button type="button" disabled={i === 0} onClick={() => place(i, i - 1)} className={tool} aria-label="Move left"><ArrowLeft size={16} /></button>
                            <button type="button" disabled={i === photos.length - 1} onClick={() => place(i, i + 1)} className={tool} aria-label="Move right"><ArrowRight size={16} /></button>
                            <button type="button" onClick={() => setPhotos((list) => list.filter((p) => p.id !== photo.id))} className={`${tool} !text-rose-600`} aria-label="Remove photo"><Trash2 size={16} /></button>
                        </figcaption>
                    </figure>
                ))}
                <label className={`rounded-lg bg-stone-50 hover:bg-stone-100 flex flex-col items-center justify-center gap-2 text-center p-4 cursor-pointer focus-within:ring-2 focus-within:ring-heritage-gold ${photos.length ? "aspect-[3/4]" : "col-span-full py-10"}`}>
                    <ImagePlus size={26} className="text-emerald-royal" />
                    <span className="text-sm font-bold text-stone-800">{photos.length ? "Add more" : "Choose photos"}</span>
                    {photos.length === 0 && <span className="text-xs text-stone-500">Pick several at once, or drop them here. The first one is the main photo.</span>}
                    <input id="p-photos" type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
                </label>
            </div>
        </div>
    );
}
