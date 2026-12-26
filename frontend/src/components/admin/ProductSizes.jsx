"use client";

import { useState } from "react";
import { Minus, Plus, X } from "lucide-react";

const USUAL = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];
const rank = (size) => (USUAL.includes(size) ? USUAL.indexOf(size) : USUAL.length);
const count = (v) => Math.max(0, parseInt(v, 10) || 0);

function Pieces({ id, label, value, onChange }) {
    const button = "w-11 h-11 shrink-0 flex items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-50";
    return (
        <span className="inline-flex items-center gap-1.5">
            <button type="button" className={button} onClick={() => onChange(Math.max(0, count(value) - 1))} aria-label={`One less: ${label}`}><Minus size={16} /></button>
            <input id={id} type="number" inputMode="numeric" min="0" value={value} onChange={(e) => onChange(e.target.value)} onFocus={(e) => e.target.select()} placeholder="0" aria-label={label} className="admin-input !w-16 h-11 text-center font-bold" />
            <button type="button" className={button} onClick={() => onChange(count(value) + 1)} aria-label={`One more: ${label}`}><Plus size={16} /></button>
        </span>
    );
}

/** Tap the sizes, say how many there are of each. `variants` is [{ size, stock }]; empty means the piece has one size. */
export function ProductSizes({ sized, setSized, variants, setVariants, stock, setStock }) {
    const [each, setEach] = useState("");
    const [other, setOther] = useState("");
    const has = (size) => variants.some((v) => v.size === size);

    function toggle(size) {
        if (has(size)) return setVariants(variants.filter((v) => v.size !== size));
        setVariants([...variants, { size, stock: each }].sort((a, b) => rank(a.size) - rank(b.size)));
    }
    function addOther() {
        const sizes = other.split(",").map((s) => s.trim()).filter((s, i, all) => s && !has(s) && all.indexOf(s) === i);
        if (sizes.length) setVariants([...variants, ...sizes.map((size) => ({ size, stock: each }))]);
        setOther("");
    }
    function setAll(value) {
        setEach(value);
        setVariants(variants.map((v) => ({ ...v, stock: value })));
    }

    const chip = (on) => `min-w-12 h-11 px-4 rounded-lg border text-sm font-bold transition-colors ${on ? "bg-emerald-royal border-emerald-royal text-white" : "bg-white border-stone-300 text-stone-700 hover:border-stone-400"}`;
    const total = sized ? variants.reduce((sum, v) => sum + count(v.stock), 0) : count(stock);

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Does it come in sizes?">
                <button type="button" aria-pressed={sized} onClick={() => setSized(true)} className={chip(sized)}>Has sizes</button>
                <button type="button" aria-pressed={!sized} onClick={() => setSized(false)} className={chip(!sized)}>One size (e.g. saree)</button>
            </div>

            {sized ? (
                <>
                    <div>
                        <p className="admin-label">Tap the sizes you have</p>
                        <div className="flex flex-wrap gap-2">
                            {USUAL.map((size) => <button key={size} type="button" aria-pressed={has(size)} onClick={() => toggle(size)} className={chip(has(size))}>{size}</button>)}
                            <span className="inline-flex gap-1.5">
                                <input
                                    value={other} onChange={(e) => setOther(e.target.value)} placeholder="Other: 38, 40" aria-label="Other sizes, with commas between them"
                                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOther(); } }} onBlur={addOther}
                                    className="admin-input !w-36 h-11"
                                />
                                <button type="button" className="admin-btn h-11" onClick={addOther}>Add</button>
                            </span>
                        </div>
                    </div>
                    {variants.length > 0 && (
                        <>
                            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-stone-50 p-3">
                                <span className="text-sm font-bold text-stone-700">Same number for every size</span>
                                <Pieces id="p-each" label="pieces of every size" value={each} onChange={setAll} />
                            </div>
                            <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-2">
                                {variants.map((v) => (
                                    <li key={v.size} className="flex items-center gap-2">
                                        <span className="flex-1 min-w-0 truncate font-bold text-stone-800">{v.size}</span>
                                        <Pieces label={`pieces of size ${v.size}`} value={v.stock} onChange={(n) => setVariants(variants.map((x) => (x === v ? { ...x, stock: n } : x)))} />
                                        <button type="button" onClick={() => toggle(v.size)} className="p-2 text-stone-500 hover:text-rose-600" aria-label={`Remove size ${v.size}`}><X size={16} /></button>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </>
            ) : (
                <div>
                    <label className="admin-label" htmlFor="p-stock">How many pieces do you have?</label>
                    <Pieces id="p-stock" label="pieces" value={stock} onChange={setStock} />
                </div>
            )}

            <p className={`text-sm ${total ? "text-stone-600" : "font-bold text-amber-800"}`}>
                {total ? `${total} ${total === 1 ? "piece" : "pieces"} in stock` : "With 0 pieces the shop shows “Sold out”."}
            </p>
        </div>
    );
}
