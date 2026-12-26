import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SectionHeader } from "@/components/ui/SectionHeader";

export const metadata = {
    title: "Size Guide",
    description: "Body measurements in centimetres and inches for Noor Banu sizes XS to L.",
};

// Body measurements in inches: [from, to].
const SIZES = [
    { size: "XS", bust: [32, 33], waist: [24, 25], hips: [34, 35] },
    { size: "S", bust: [34, 35], waist: [26, 27], hips: [36, 37] },
    { size: "M", bust: [36, 37], waist: [28, 29], hips: [38, 39] },
    { size: "L", bust: [38, 40], waist: [30, 32], hips: [40, 42] },
];
const COLUMNS = [["bust", "Bust"], ["waist", "Waist"], ["hips", "Hips"]];

const cm = (inches) => Math.round(inches * 2.54);

export default function SizeGuidePage() {
    return (
        <main className="min-h-screen bg-white">
            <Navbar />
            <SectionHeader title="Size Guide" subtitle="Find your fit" />
            <section className="py-12 md:py-20 max-w-4xl mx-auto px-4 md:px-6">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b border-emerald-royal/20">
                            <th scope="col" className="py-4 text-xs uppercase tracking-widest font-bold text-emerald-royal/80">Size</th>
                            {COLUMNS.map(([key, label]) => (
                                <th key={key} scope="col" className="py-4 text-xs uppercase tracking-widest font-bold text-emerald-royal/80">{label}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {SIZES.map((row) => (
                            <tr key={row.size} className="border-b border-emerald-royal/10">
                                <th scope="row" className="py-5 font-serif text-xl font-normal text-emerald-royal">{row.size}</th>
                                {COLUMNS.map(([key]) => (
                                    <td key={key} className="py-5 pr-2 text-sm md:text-base text-emerald-royal tabular-nums">
                                        <span className="whitespace-nowrap">{cm(row[key][0])}–{cm(row[key][1])} cm</span>
                                        <span className="block text-xs md:text-sm text-emerald-royal/75 whitespace-nowrap">{row[key][0]}–{row[key][1]} in</span>
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div className="mt-10 space-y-3 text-[15px] md:text-base leading-relaxed text-emerald-royal/90">
                    <p>These are body measurements, not the size of the garment. Measure around the fullest part of your bust and hips, and the narrowest part of your waist.</p>
                    <p>
                        Between two sizes, or looking for a size that isn&apos;t here?{" "}
                        <Link href="/contact" className="font-bold underline underline-offset-4 hover:text-heritage-gold">Send us your measurements</Link> and we&apos;ll help you choose.
                    </p>
                </div>
            </section>
            <Footer />
        </main>
    );
}
