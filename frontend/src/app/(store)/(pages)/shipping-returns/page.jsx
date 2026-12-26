import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Prose, ProseSection } from "@/components/ui/Prose";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { api } from "@/lib/api";
import { AREA_HELP, DELIVERY_TIMES, SHIPPING_AREAS } from "@/lib/orderStatus";
import { getPolicy } from "@/lib/policy";

export const metadata = {
    title: "Delivery & Returns",
    description: "What delivery costs and how long it takes across Australia, and how to exchange or return an order.",
};

export default async function DeliveryPage() {
    const { prices, freeFrom, returnDays } = getPolicy(await api.getSettings());
    const cell = "py-4 pr-4 align-top";

    return (
        <main className="min-h-screen bg-white">
            <Navbar />
            <SectionHeader title="Delivery & Returns" subtitle="How it works" />
            <Prose>
                <ProseSection title="Delivery" id="delivery">
                    <p>
                        We deliver across Australia.
                        {freeFrom && <> Delivery is <strong>free on orders of {freeFrom} or more</strong>, after any discount.</>}
                    </p>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[420px] text-left border-collapse">
                            <thead>
                                <tr className="border-b border-emerald-royal/20 text-xs uppercase tracking-widest">
                                    {["Area", "Price", "Usually arrives in"].map((title) => <th key={title} scope="col" className="py-3 pr-4 font-bold">{title}</th>)}
                                </tr>
                            </thead>
                            <tbody>
                                {Object.entries(SHIPPING_AREAS).map(([area, name]) => (
                                    <tr key={area} className="border-b border-emerald-royal/10">
                                        <th scope="row" className={`${cell} font-bold`}>
                                            {name}
                                            <span className="block text-sm font-normal text-emerald-royal/80">{AREA_HELP[area]}</span>
                                        </th>
                                        <td className={cell}>{prices[area]}</td>
                                        <td className={cell}>{DELIVERY_TIMES[area]}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p>
                        Business days are Monday to Friday, without public holidays. You can follow your order on the{" "}
                        <Link href="/track-order">track order page</Link> with your order number and phone number.
                    </p>
                </ProseSection>

                <ProseSection title="Changed your mind, or need another size?" id="returns">
                    {returnDays > 0 ? (
                        <>
                            <p>
                                You have <strong>{returnDays} days</strong> from the day your order arrives to exchange it for another size or
                                return it for a refund.
                            </p>
                            <ul>
                                <li>The item has to be unworn and unwashed, with its tags still attached.</li>
                                <li>Pieces made or altered to your own measurements can only come back if something is wrong with them.</li>
                                <li>You pay the postage back to us.</li>
                            </ul>
                            <ol>
                                <li><Link href="/contact">Send us a message</Link> with your order number and what you would like to exchange or return.</li>
                                <li>We reply with the address to send it to.</li>
                                <li>Once it is back and we have checked it, we send the new size or refund you the way you paid.</li>
                            </ol>
                        </>
                    ) : (
                        <p>
                            We don&apos;t take items back because of a change of mind, so please check the <Link href="/size-guide">size guide</Link> first.
                            Not sure? <Link href="/contact">Ask us</Link> before you order.
                        </p>
                    )}
                </ProseSection>

                <ProseSection title="Faulty, damaged or not what you ordered?" id="faulty">
                    <p>
                        <Link href="/contact">Tell us</Link> as soon as you can, with your order number and a description of the problem. We pay the postage
                        for sending it back.
                    </p>
                    <ul>
                        <li>If the problem is major, you choose between a replacement and a refund.</li>
                        <li>If it is minor, we repair or replace the item or refund you within a reasonable time.</li>
                    </ul>
                    <p>
                        These are your rights under the Australian Consumer Law. They also apply to sale items
                        {returnDays > 0 && <>, they don&apos;t end after {returnDays} days,</>} and nothing on this page limits them. The{" "}
                        <a href="https://www.accc.gov.au" target="_blank" rel="noopener noreferrer">ACCC</a> explains them in detail.
                    </p>
                </ProseSection>
            </Prose>
            <Footer />
        </main>
    );
}
