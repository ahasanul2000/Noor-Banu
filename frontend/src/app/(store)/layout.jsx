import { Playfair_Display, Lato } from "next/font/google";
import "../globals.css";
import { StoreProvider } from "@/context/StoreContext";
import { AuthProvider } from "@/context/AuthContext";
import { Preloader } from "@/components/layout/Preloader";
import { CustomCursor } from "@/components/ui/CustomCursor";
import { RoyalConcierge } from "@/components/ui/RoyalConcierge";
import { SITE_NAME, SITE_URL } from "@/constants/site";

const playfair = Playfair_Display({
    variable: "--font-serif",
    subsets: ["latin"],
    display: "swap",
    // Playfair Display is a variable font, so we don't need strict weights unless necessary
    fallback: ['Georgia', 'serif'],
});

const lato = Lato({
    variable: "--font-sans",
    subsets: ["latin"],
    weight: ["300", "400", "700"],
    display: "swap",
    fallback: ['Arial', 'sans-serif'],
});

const TITLE = "Noor Banu | Heirlooms of Bengal";
const DESCRIPTION = "Embroidered sharara sets, lehengas, sarees and three pieces, delivered across Australia. Prices in Australian dollars.";

export const metadata = {
    title: {
        default: TITLE,
        template: "%s | Noor Banu"
    },
    description: DESCRIPTION,
    authors: [{ name: SITE_NAME }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    formatDetection: {
        email: false,
        address: false,
        telephone: false,
    },
    metadataBase: new URL(SITE_URL),
    // './' is the page being shown, so every page names itself and not the home page.
    alternates: {
        canonical: './',
    },
    openGraph: {
        url: './',
        siteName: SITE_NAME,
        images: [
            {
                url: '/brand-icon.png',
                width: 512,
                height: 512,
                alt: 'Noor Banu logo',
            },
        ],
        locale: 'en_AU',
        type: 'website',
    },
    twitter: {
        card: 'summary',
    },
    icons: {
        icon: "/brand-icon.png",
        apple: "/brand-icon.png",
    },
    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            'max-video-preview': -1,
            'max-image-preview': 'large',
            'max-snippet': -1,
        },
    },
};

export default function RootLayout({ children }) {
    return (
        <html lang="en-AU" className="scroll-smooth" suppressHydrationWarning>
            <head>
                {/* Before first paint: skip the preloader if it already ran this session (see Preloader.jsx). */}
                <script
                    dangerouslySetInnerHTML={{
                        __html: "try{if(sessionStorage.getItem('lc_preloaded')==='1')document.documentElement.setAttribute('data-preloaded','')}catch(e){}",
                    }}
                />
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
            </head>
            <body
                suppressHydrationWarning={true}
                className={`${playfair.variable} ${lato.variable} font-sans antialiased bg-muslin-cream text-emerald-royal selection:bg-heritage-gold/30 selection:text-emerald-royal overflow-x-hidden cursor-none`}
            >
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify({
                            "@context": "https://schema.org",
                            "@type": "Organization",
                            "name": SITE_NAME,
                            "url": SITE_URL,
                            "logo": `${SITE_URL}/brand-icon.png`,
                            "description": DESCRIPTION,
                            "areaServed": "AU",
                            "sameAs": ["https://www.facebook.com/NoorBanubyMou"]
                        })
                    }}
                />
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify({
                            "@context": "https://schema.org",
                            "@type": "WebSite",
                            "name": SITE_NAME,
                            "url": SITE_URL,
                            "potentialAction": {
                                "@type": "SearchAction",
                                "target": `${SITE_URL}/shop?search={search_term_string}`,
                                "query-input": "required name=search_term_string"
                            }
                        })
                    }}
                />
                <AuthProvider>
                    <StoreProvider>
                        <Preloader />
                        <CustomCursor />
                        <RoyalConcierge />
                        {children}
                    </StoreProvider>
                </AuthProvider>
            </body>
        </html>
    );
}
