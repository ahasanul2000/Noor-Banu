import { after } from "next/server";
import { handle, json } from "@/lib/server/http";
import { releaseUnpaidCardOrders } from "@/lib/server/cardOrders";
import { listProducts } from "@/lib/server/catalog";

export const GET = handle(async (request) => {
    after(releaseUnpaidCardOrders);
    const params = Object.fromEntries(request.nextUrl.searchParams);
    return json(await listProducts(params));
});
