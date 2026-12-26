"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";

import { api } from "@/lib/api";
import { LookTile } from "@/components/ui/LookTile";
import Skeleton from "@/components/ui/Skeleton";

export function PickYourRoyalLook() {
    const [items, setItems] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [hasMore, setHasMore] = React.useState(false);

    const loadLookbooks = async (expanded = false) => {
        setLoading(true);
        // If expanded, fetch a large number to show "all". Otherwise fetch 7.
        const limit = expanded ? 100 : 7;
        const result = await api.getLookbook(1, limit);
        if (result?.data) {
            setItems(result.data);
            setHasMore(!expanded && result.data.length < (result.meta?.total ?? 0));
        }
        setLoading(false);
    };

    React.useEffect(() => {
        loadLookbooks(false);
    }, []);

    if (loading && items.length === 0) {
        return <SectionSkeleton />;
    }

    if (items.length === 0) return null;

    return (
        <section className="py-24 bg-muslin-cream relative overflow-hidden">

            <div className="max-w-7xl mx-auto px-4 md:px-6 relative z-10">
                <div className="text-center mb-16 space-y-4">
                    <span className="text-heritage-gold text-xs uppercase tracking-[0.3em] font-bold">
                        Royal Wardrobe
                    </span>
                    <h2 className="text-4xl md:text-5xl font-serif text-emerald-royal">
                        Pick Your Royal Look
                    </h2>
                    <div className="w-24 h-1 bg-heritage-gold mx-auto"></div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
                    <AnimatePresence mode="popLayout">
                        {items.map((item, idx) => (
                            <motion.div
                                key={item.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                transition={{ duration: 0.5, delay: idx * 0.1 }}
                            >
                                <LookTile
                                    look={item}
                                    label={item.product?.category?.name || item.category_name}
                                    title={item.product?.name || item.title}
                                />
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>

                {hasMore && (
                    <div className="mt-16 text-center">
                        <button
                            onClick={() => loadLookbooks(true)}
                            className="inline-block px-12 py-4 bg-emerald-royal text-white font-serif text-lg tracking-wider hover:bg-emerald-royal/90 transition-all duration-300 transform hover:-translate-y-1 shadow-lg hover:shadow-xl"
                        >
                            See All Looks
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
}

function SectionSkeleton() {
    return (
        <section className="py-24 bg-muslin-cream">
            <div className="max-w-7xl mx-auto px-4 md:px-6">
                <div className="text-center mb-16 space-y-4 flex flex-col items-center">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-12 w-64" />
                    <Skeleton className="h-1 w-24" />
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
                    {[...Array(7)].map((_, i) => (
                        <div key={i} className="aspect-[3/4] rounded-xl overflow-hidden">
                            <Skeleton className="w-full h-full" />
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
