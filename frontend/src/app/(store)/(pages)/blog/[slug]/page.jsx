import { cache } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, ChevronLeft } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { api } from "@/lib/api";
import { excerpt, formatDate, getOptimizedImage } from "@/lib/utils";

// Rendered on the first visit, then served from cache (as on the product page).
export const revalidate = 60;

export async function generateStaticParams() {
    return [];
}

// Cached so metadata and the page share one API call.
const getBlog = cache((slug) => api.getBlog(encodeURIComponent(slug)));

export async function generateMetadata({ params }) {
    const { slug } = await params;
    const blog = await getBlog(slug);
    if (!blog) notFound();

    const description = excerpt(blog.content, 160);
    return {
        title: blog.title,
        description,
        openGraph: {
            title: blog.title,
            description,
            type: "article",
            images: [{ url: getOptimizedImage(blog.image), alt: blog.title }],
        },
    };
}

export default async function BlogPost({ params }) {
    const { slug } = await params;
    const [blog, blogs] = await Promise.all([getBlog(slug), api.getBlogs()]);
    if (!blog) notFound();

    const related = (blogs || []).filter((other) => other.slug !== blog.slug).slice(0, 2);

    return (
        <main className="min-h-screen bg-muslin-cream">
            <Navbar />

            <article className="pt-nav-lg pb-24">
                <div className="max-w-4xl mx-auto px-4 md:px-6">
                    <Link
                        href="/blog"
                        className="inline-flex items-center gap-2 text-heritage-gold text-[11px] uppercase tracking-widest font-bold mb-12 hover:gap-3 transition-all"
                    >
                        <ChevronLeft size={14} /> All stories
                    </Link>

                    <div className="space-y-6 mb-12">
                        <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-heritage-gold font-bold">
                            <Calendar size={12} /> {formatDate(blog.created_at)}
                        </p>
                        <h1 className="text-4xl md:text-6xl font-serif text-emerald-royal leading-tight">{blog.title}</h1>
                    </div>

                    <div className="relative aspect-[16/10] md:aspect-[21/9] rounded-3xl overflow-hidden mb-16 royal-shadow">
                        <Image
                            src={getOptimizedImage(blog.image)}
                            alt={blog.title}
                            fill
                            sizes="(max-width: 896px) 100vw, 896px"
                            className="object-cover"
                            priority
                        />
                    </div>

                    {/* The backend cleans this HTML (presentBlog). */}
                    <div
                        className="font-serif text-lg md:text-xl text-emerald-royal/90 leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-heritage-gold [&_blockquote]:my-8 [&_blockquote]:border-l-2 [&_blockquote]:border-heritage-gold [&_blockquote]:pl-6 [&_blockquote]:italic [&_h2]:mt-12 [&_h2]:mb-4 [&_h2]:text-2xl md:[&_h2]:text-3xl [&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:text-xl md:[&_h3]:text-2xl [&_li]:mb-2 [&_ol]:mb-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-6 [&_ul]:mb-6 [&_ul]:list-disc [&_ul]:pl-6"
                        dangerouslySetInnerHTML={{ __html: blog.content }}
                    />
                </div>
            </article>

            {related.length > 0 && (
                <section className="py-24 bg-white border-t border-heritage-gold/10">
                    <div className="max-w-6xl mx-auto px-4 md:px-6">
                        <h2 className="text-3xl font-serif text-emerald-royal text-center mb-16 underline decoration-heritage-gold/20 underline-offset-8">
                            More Stories
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                            {related.map((story) => (
                                <Link key={story.id} href={`/blog/${story.slug}`} className="group flex flex-col md:flex-row gap-8 items-center">
                                    <div className="relative w-full md:w-48 h-48 rounded-2xl overflow-hidden shrink-0">
                                        <Image
                                            src={getOptimizedImage(story.image)}
                                            alt={story.title}
                                            fill
                                            sizes="(max-width: 768px) 100vw, 192px"
                                            className="object-cover transition-transform duration-700 group-hover:scale-110"
                                        />
                                    </div>
                                    <div className="space-y-3">
                                        <h3 className="text-xl font-serif text-emerald-royal group-hover:text-heritage-gold transition-colors leading-tight">
                                            {story.title}
                                        </h3>
                                        <p className="text-emerald-royal/75 text-sm line-clamp-2">{excerpt(story.content, 110)}</p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            <Footer />
        </main>
    );
}
