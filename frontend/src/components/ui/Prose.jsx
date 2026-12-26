/** The column of text on information pages (delivery, privacy, terms). */
export function Prose({ children }) {
    return (
        <section className="py-12 md:py-20 max-w-3xl mx-auto px-4 md:px-6 space-y-10 md:space-y-12 text-[15px] md:text-base leading-relaxed text-emerald-royal/90 [&_a]:font-bold [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-heritage-gold [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2">
            {children}
        </section>
    );
}

export function ProseSection({ title, id, children }) {
    return (
        <div id={id} className="space-y-4 scroll-mt-28">
            <h2 className="font-serif text-2xl md:text-3xl text-emerald-royal">{title}</h2>
            {children}
        </div>
    );
}
