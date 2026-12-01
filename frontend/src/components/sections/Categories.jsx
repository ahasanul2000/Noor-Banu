"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";

import { api } from "@/lib/api";
import { getOptimizedImage } from "@/lib/utils";
import Skeleton from "@/components/ui/Skeleton";

export function Categories() {
    const [categories, setCategories] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [isExpanded, setIsExpanded] = React.useState(false);

    React.useEffect(() => {
        const loadCategories = async () => {
            const data = await api.getCategories();
            if (data) {
                // Add visual logic props since they aren't in the DB
                const enriched = data.map((cat, idx) => ({
                    ...cat,
                    span: idx === 1,
                    bordered: idx > 1,
                    href: `/shop?category=${cat.slug}`
                }));
                setCategories(enriched);
            }
            setLoading(false);
        };
        loadCategories();
    }, []);

    // Five tiles fill the grid exactly: one tall + one wide on top, three below (desktop/tablet),
    // two per row on phones with the odd last tile running full width.
    const visibleCategories = isExpanded ? categories : categories.slice(0, 5);

    return (
        <section id="categories" className="py-24 bg-muslin-cream">
            <div className="max-w-7xl mx-auto px-6">
                <div className="text-center mb-16">
                    <motion.span
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        className="text-heritage-gold text-xs uppercase tracking-[0.3em] font-bold"
                    >
                        Hand-Made Dhaka Style
                    </motion.span>
                    <motion.h2
                        initial={{ opacity: 0, y: 10 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        className="text-4xl font-serif mt-3 text-emerald-royal"
                    >
                        Pick Your Royal Look
                    </motion.h2>
                    <div className="w-16 h-px bg-heritage-gold/30 mx-auto mt-6"></div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-6 px-4 md:px-0">
                    {loading ? (
                        <>
                            <div className="md:col-span-2 h-56 md:h-96">
                                <Skeleton className="w-full h-full rounded-2xl" />
                            </div>
                            <div className="h-56 md:h-96">
                                <Skeleton className="w-full h-full rounded-2xl" />
                            </div>
                            <div className="h-56 md:h-96">
                                <Skeleton className="w-full h-full rounded-2xl" />
                            </div>
                        </>
                    ) : visibleCategories.length > 0 ? (
                        visibleCategories.map((category, index) => (
                            <Link
                                key={category.id}
                                href={category.href}
                                className={`group relative ${category.span ? "md:col-span-2 h-56 sm:h-64 md:h-96" : "h-56 sm:h-64 md:h-80 lg:h-96"
                                    } ${index === visibleCategories.length - 1 && visibleCategories.length % 2 === 1 ? "col-span-2 md:col-span-1" : ""} overflow-hidden rounded-2xl cursor-pointer shadow-xl nakshi-border block`}
                                aria-label={`View ${category.name} collection`}
                            >
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.1 }}
                                    viewport={{ once: true }}
                                    className="w-full h-full relative"
                                >
                                    <Image
                                        src={getOptimizedImage(category.image)}
                                        alt={category.name}
                                        fill
                                        loading="lazy"
                                        sizes={category.span ? "(max-width: 768px) 100vw, (max-width: 1200px) 66vw, 50vw" : "(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"}
                                        className="object-cover transition-transform duration-[1200ms] group-hover:scale-110"
                                    />
                                    <div className="absolute inset-0 bg-emerald-royal/20 group-hover/active:bg-emerald-royal/40 lg:group-hover:bg-emerald-royal/30 transition-colors duration-300"></div>

                                    {category.bordered ? (
                                        <div className="absolute inset-0 flex items-center justify-center p-3 md:p-4">
                                            <h3 className="font-serif text-sm sm:text-xl lg:text-3xl text-white border-2 border-heritage-gold/50 px-3 py-2 sm:px-6 sm:py-3 md:py-2 uppercase tracking-[0.15em] sm:tracking-[0.2em] group-hover:bg-muslin-cream group-hover:text-emerald-royal group-hover:border-transparent transition-all text-center backdrop-blur-[2px] md:backdrop-blur-none">
                                                {category.name}
                                            </h3>
                                        </div>
                                    ) : (
                                        <div className="absolute bottom-4 left-4 right-4 md:bottom-8 md:left-8 text-white">
                                            <h3 className="font-serif text-xl sm:text-2xl lg:text-4xl mb-1 sm:mb-2 leading-tight translate-y-0 lg:translate-y-4 lg:group-hover:translate-y-0 transition-transform duration-500">
                                                {category.name}
                                            </h3>
                                            <p className="hidden sm:block text-[9px] uppercase tracking-[0.3em] font-bold text-heritage-gold/60 mt-2">Loyal Monarch</p>
                                            <span className="text-[10px] sm:text-xs md:text-sm uppercase tracking-widest opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity duration-500 underline underline-offset-8 decoration-heritage-gold decoration-2 font-bold">
                                                See this story
                                            </span>
                                        </div>
                                    )}
                                </motion.div>
                            </Link>
                        ))
                    ) : (
                        <div className="col-span-full text-center py-20 text-gray-400 italic font-light">
                            The royal collections are currently being curated.
                        </div>
                    )}
                </div>

                {!isExpanded && !loading && categories.length > 5 && (
                    <div className="mt-16 text-center">
                        <button
                            onClick={() => setIsExpanded(true)}
                            className="inline-block px-12 py-4 bg-emerald-royal text-white font-serif text-lg tracking-wider hover:bg-emerald-royal/90 transition-all duration-300 transform hover:-translate-y-1 shadow-lg hover:shadow-xl"
                        >
                            See All Collections
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
}
