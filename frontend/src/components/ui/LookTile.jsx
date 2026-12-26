import Image from "next/image";
import Link from "next/link";
import { getOptimizedImage } from "@/lib/utils";

/** One lookbook photo. It opens the piece it shows, when that piece is for sale. */
export function LookTile({ look, label, title, priority = false }) {
    const { product } = look;
    const tile = (
        <div className="aspect-[3/4] overflow-hidden rounded-xl shadow-lg nakshi-border bg-white relative">
            <Image
                src={getOptimizedImage(look.image)}
                alt={title}
                fill
                sizes="(max-width: 1024px) 50vw, 25vw"
                className="object-cover transition-transform duration-700 group-hover:scale-110"
                priority={priority}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-emerald-royal/90 via-emerald-royal/20 to-transparent opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100 transition-opacity duration-500 flex flex-col justify-end p-3 sm:p-6">
                <p className="text-gold-accent text-[11px] sm:text-xs tracking-widest uppercase mb-1 sm:mb-2 font-bold">{label}</p>
                <h3 className="text-white font-serif text-sm sm:text-xl leading-snug">{title}</h3>
            </div>
        </div>
    );

    if (!product || product.is_active === false) return <div className="group">{tile}</div>;
    return (
        <Link href={`/product/${product.slug || product.id}`} className="group block">
            {tile}
        </Link>
    );
}
