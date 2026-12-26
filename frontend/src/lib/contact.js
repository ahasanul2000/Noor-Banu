import { internationalDigits } from "@/lib/phone";

/**
 * The shop's contact details from Site settings in the admin panel. Whatever isn't filled in there
 * is "", and the pages leave it out.
 */
export function getContact(settings) {
    const first = (...keys) => keys.map((key) => settings?.[key]?.trim()).find(Boolean) || "";
    const phone = first("contact_phone", "site_phone", "concierge_phone");
    const email = first("contact_email", "site_email");
    const whatsapp = first("whatsapp_number", "concierge_whatsapp");
    return {
        address: first("contact_address", "site_address"),
        phone,
        phoneHref: phone && `tel:${phone.replace(/[^\d+]/g, "")}`,
        email,
        emailHref: email && `mailto:${email}`,
        whatsapp,
        whatsappHref: whatsapp && `https://wa.me/${internationalDigits(whatsapp)}`,
    };
}
