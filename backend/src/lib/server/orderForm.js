import { normalisePhone, PHONE } from "@/lib/phone";
import { POSTCODE, SHIPPING_AREAS, STATES } from "@/lib/orderStatus";
import { readJson } from "./http";
import { validate, validateItems } from "./validate";

const RULES = {
    customer_name: { required: true, string: true, max: 120 },
    customer_phone: { required: true, string: true, regex: PHONE },
    customer_email: { required: true, string: true, email: true, max: 150 },
    shipping_address: { required: true, string: true, max: 500 },
    city: { required: true, string: true, max: 100 },
    state: { required: true, in: Object.keys(STATES) },
    postcode: { required: true, string: true, regex: POSTCODE },
    shipping_area: { required: true, in: Object.keys(SHIPPING_AREAS) },
    note: { string: true, max: 1000 },
    coupon_code: { string: true, max: 50 },
};

const MESSAGES = {
    "customer_name.required": "Please enter your full name.",
    "customer_phone.required": "Please enter your phone number.",
    "customer_phone.regex": "Please enter a valid phone number (e.g. 0412 345 678).",
    "customer_email.required": "Please enter your email address.",
    "customer_email.email": "Please enter a valid email address.",
    "shipping_address.required": "Please enter your street address.",
    "city.required": "Please enter your suburb or town.",
    "state.required": "Please choose your state or territory.",
    "postcode.required": "Please enter your postcode.",
    "postcode.regex": "A postcode has 4 digits (e.g. 2000).",
    "shipping_area.required": "Please choose a delivery area.",
};

/** Read and check what the checkout form sends, whichever way the customer pays. */
export async function readOrderForm(request) {
    const body = await readJson(request);
    const { coupon_code, ...customer } = validate(
        { ...body, customer_phone: normalisePhone(body.customer_phone) }, RULES, MESSAGES,
    );
    return { customer, items: validateItems(body.items), coupon_code };
}
