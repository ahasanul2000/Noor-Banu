import { prisma } from "./db";
import { ValidationError } from "./http";
import { MOBILE, normalisePhone } from "@/lib/phone";

export const PHONE_RULE = { required: true, string: true, regex: MOBILE };
export const PASSWORD_RULE = { required: true, string: true, min: 8, confirmed: true };

// Long enough, but the first ones anybody would try.
const COMMON_PASSWORDS = new Set([
    "12345678", "123456789", "1234567890", "0123456789", "87654321", "987654321", "12341234", "11223344", "12344321",
    "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "iloveyou", "iloveyou1", "qwertyui",
    "qwertyuiop", "qwerty12", "qwerty123", "asdfghjk", "asdfghjkl", "zxcvbnm1", "1q2w3e4r", "1qaz2wsx", "abcd1234",
    "abc12345", "abcdefgh", "a1234567", "a12345678", "admin123", "admin1234", "administrator", "welcome1", "welcome123",
    "letmein1", "sunshine", "princess", "football", "baseball", "superman", "trustno1", "bangladesh", "bangladesh1",
    "bangladesh123", "demo1234", "noorbanu", "noorbanu1", "noorbanu123",
]);

/** Refuse new passwords that are easy to guess: well-known ones, one repeated character, or the customer's own number. */
export function assertStrongPassword(password, phone) {
    const easy = COMMON_PASSWORDS.has(password.toLowerCase()) || /^(.)\1+$/.test(password);
    if (easy) throw new ValidationError({ password: "This password is too easy to guess. Please choose another one." });
    if (phone && normalisePhone(password) === phone) {
        throw new ValidationError({ password: "Please don't use your mobile number as your password." });
    }
}

/**
 * The account with this email, ignoring upper and lower case. Written in SQL because Prisma's
 * "insensitive" mode is a pattern match (ILIKE), in which % and _ in the input match anything.
 */
export async function findUserByEmail(email) {
    const [user] = await prisma.$queryRaw`SELECT * FROM users WHERE lower(email) = lower(${email}) ORDER BY id LIMIT 1`;
    return user ?? null;
}

export const ACCOUNT_MESSAGES = {
    "phone.regex": "Please enter a valid Australian mobile number (e.g. 0412 345 678).",
    "phone.unique": "An account with this mobile number already exists. Please log in.",
    "email.unique": "An account with this email already exists. Please log in.",
    "postcode.regex": "A postcode has 4 digits (e.g. 2000).",
};

/** Laravel-style unique checks for phone/email, ignoring the user being edited. */
export async function assertUnique({ phone, email }, ignoreId) {
    const errors = {};
    const not = ignoreId ? { NOT: { id: ignoreId } } : {};
    if (phone && (await prisma.user.findFirst({ where: { phone, ...not }, select: { id: true } }))) {
        errors.phone = ACCOUNT_MESSAGES["phone.unique"];
    }
    if (email) {
        const taken = await prisma.$queryRaw`
            SELECT id FROM users WHERE lower(email) = lower(${email}) AND id <> ${ignoreId ?? 0} LIMIT 1`;
        if (taken.length) errors.email = ACCOUNT_MESSAGES["email.unique"];
    }
    if (Object.keys(errors).length) throw new ValidationError(errors);
}
