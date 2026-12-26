// Phone numbers. The same file is in both apps (backend/src/lib and frontend/src/lib), so the form
// and the API agree on what is a number: change them together.

/**
 * Write a number the same way however it was typed. Australian numbers become 0XXXXXXXXX
 * ("+61 412 345 678" and "0412 345 678" are the same phone) and Bangladeshi ones 01XXXXXXXXX.
 * Others keep their digits, with the leading + if given.
 */
export function normalisePhone(phone) {
    if (phone === null || phone === undefined) return phone;
    const cleaned = String(phone).trim().replace(/[^\d+]/g, "").replace(/^00/, "+");
    const digits = cleaned.replace(/\D/g, "");
    // With a + the country code decides. Without one it is a local number, sometimes typed without its 0.
    const australian = digits.match(cleaned.startsWith("+") ? /^610?([2-478]\d{8})$/ : /^(?:0|610?)?([2-478]\d{8})$/);
    if (australian) return `0${australian[1]}`;
    if (/^8801[3-9]\d{8}$/.test(digits)) return digits.slice(-11);
    return cleaned || String(phone);
}

/** The digits with the country code, as WhatsApp links need them: "0412 345 678" → "61412345678". */
export function internationalDigits(phone) {
    const number = String(normalisePhone(phone) ?? "");
    if (/^01[3-9]\d{8}$/.test(number)) return `88${number}`;
    if (/^0[2-478]\d{8}$/.test(number)) return `61${number.slice(1)}`;
    return number.replace(/\D/g, "");
}

// The checks below are for numbers that went through normalisePhone().

/** A complete number: Australian, Bangladeshi, or from another country with its + and country code. */
export const PHONE = /^(0[2-478]\d{8}|01[3-9]\d{8}|\+(?!61|880)[1-9]\d{6,14})$/;

/** A mobile number customers can sign in with. */
export const MOBILE = /^(04\d{8}|01[3-9]\d{8})$/;
