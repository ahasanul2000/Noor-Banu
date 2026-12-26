"use client";

import React from "react";
import Link from "next/link";
import { useWishlistProducts } from "@/hooks/useWishlistProducts";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ProductCard } from "@/components/product/ProductCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Toast } from "@/components/ui/Toast";
import Skeleton from "@/components/ui/Skeleton";

export default function WishlistPage() {
    const { products, loading } = useWishlistProducts();

    return (
        <main className="bg-muslin-cream min-h-screen">
            <Navbar />
            <SectionHeader title="Your Wishlist" subtitle="Pieces you love" />

            <div className="py-12 md:py-16 max-w-7xl mx-auto px-4 md:px-6">
                {loading ? (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-8 sm:gap-6 md:gap-8">
                        {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="space-y-4">
                                <Skeleton className="aspect-[3/4] w-full" />
                                <Skeleton className="h-4 w-2/3 mx-auto" />
                                <Skeleton className="h-4 w-1/3 mx-auto" />
                            </div>
                        ))}
                    </div>
                ) : products.length === 0 ? (
                    <div className="text-center py-20 px-6 bg-white shadow-xl rounded-sm border border-heritage-gold/20">
                        <p className="text-lg text-emerald-royal/80 mb-8 font-serif">Your wishlist is empty. Tap the heart on a piece to save it here.</p>
                        <Link
                            href="/shop"
                            className="inline-block px-8 py-3 bg-emerald-royal text-white uppercase tracking-widest text-xs font-bold hover:bg-heritage-gold transition-colors shadow-lg"
                        >
                            Explore the Collection
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-8 sm:gap-6 md:gap-8">
                        {products.map((product, index) => (
                            <ProductCard key={product.id} product={product} index={index} priority={index < 2} />
                        ))}
                    </div>
                )}
            </div>

            <Footer />
            <Toast />
        </main>
    );
}
