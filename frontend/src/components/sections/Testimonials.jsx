"use client";

import React from "react";
import Image from "next/image";
import { Quote, Star } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import { api } from "@/lib/api";
import { getOptimizedImage } from "@/lib/utils";

const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

export function Testimonials() {
    const [testimonials, setTestimonials] = React.useState([]);
    const [activeIndex, setActiveIndex] = React.useState(0);

    React.useEffect(() => {
        const loadTestimonials = async () => {
            const data = await api.getTestimonials();
            if (data && data.length > 0) {
                setTestimonials(data);
            }
        };
        loadTestimonials();
    }, []);

    if (testimonials.length === 0) return null;

    return (
        <section className="py-20 md:py-32 bg-muslin-cream border-y border-heritage-gold/5 relative overflow-hidden">
            {/* Subtle Royal Accent */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-20 bg-gradient-to-b from-heritage-gold/20 to-transparent"></div>

            <div className="max-w-4xl mx-auto px-4 md:px-6 text-center">
                <div className="mb-6 md:mb-10 flex flex-col items-center">
                    <Quote size={40} className="text-heritage-gold/40 fill-current mb-4" />
                    <span className="text-heritage-gold text-[11px] uppercase tracking-[0.4em] font-bold">What customers say</span>
                </div>

                <div className="relative min-h-[300px] flex items-center justify-center">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeIndex}
                            initial={{ opacity: 0, scale: 0.98, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 1.02, y: -10 }}
                            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                            className="flex flex-col items-center justify-center w-full"
                        >
                            <p className="font-serif text-xl sm:text-2xl md:text-3xl text-emerald-royal italic leading-relaxed mb-12 px-4 md:px-0">
                                &ldquo;{testimonials[activeIndex].content}&rdquo;
                            </p>

                            <div className="flex items-center gap-5">
                                <div className="relative w-14 h-14 md:w-16 md:h-16">
                                    <div className="absolute inset-0 border border-heritage-gold/30 rounded-full scale-110"></div>
                                    <div className="relative w-full h-full rounded-full border-2 border-heritage-gold overflow-hidden shadow-2xl">
                                        {testimonials[activeIndex].image ? (
                                            <Image
                                                src={getOptimizedImage(testimonials[activeIndex].image)}
                                                alt=""
                                                fill
                                                sizes="64px"
                                                loading="lazy"
                                                className="object-cover"
                                            />
                                        ) : (
                                            <span aria-hidden="true" className="w-full h-full flex items-center justify-center bg-emerald-royal text-white font-serif text-lg md:text-xl">
                                                {initials(testimonials[activeIndex].name)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="text-left">
                                    <p className="font-bold text-xs uppercase tracking-[0.2em] text-emerald-royal">{testimonials[activeIndex].name}</p>
                                    <div className="text-heritage-gold flex gap-1 mt-1.5" role="img" aria-label={`${testimonials[activeIndex].rating || 5} out of 5 stars`}>
                                        {[...Array(testimonials[activeIndex].rating || 5)].map((_, i) => (
                                            <Star key={i} size={12} className="fill-current" />
                                        ))}
                                    </div>
                                    <p className="text-[11px] uppercase tracking-[0.2em] font-bold text-emerald-royal/75 mt-2">{testimonials[activeIndex].role}</p>
                                </div>
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </div>

                {/* Carousel Indicators with Progress */}
                <div className="flex justify-center gap-4 mt-16">
                    {testimonials.map((_, i) => (
                        <button
                            key={i}
                            onClick={() => setActiveIndex(i)}
                            className="group relative h-1 w-12 bg-heritage-gold/20 rounded-full overflow-hidden transition-all"
                            aria-label={`Go to testimonial ${i + 1}`}
                        >
                            {i === activeIndex && (
                                <motion.div
                                    initial={{ width: "0%" }}
                                    animate={{ width: "100%" }}
                                    transition={{ duration: 5, ease: "linear" }}
                                    className="absolute inset-0 bg-heritage-gold shadow-[0_0_8px_rgba(212,175,55,0.4)]"
                                    onAnimationComplete={() => {
                                        setActiveIndex((prev) => (prev + 1) % testimonials.length);
                                    }}
                                />
                            )}
                            <div className="absolute inset-0 bg-heritage-gold/40 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        </button>
                    ))}
                </div>
            </div>
        </section>
    );
}
