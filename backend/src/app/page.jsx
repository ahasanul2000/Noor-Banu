// This app only serves the API (/api/*) and locally uploaded images (/uploads/*).
// The storefront and admin panel are the frontend app.
export default function Home() {
    return (
        <main>
            <h1>Noor Banu API</h1>
            <p>The store and admin panel run in the frontend app. Try <a href="/api/categories">/api/categories</a>.</p>
        </main>
    );
}
