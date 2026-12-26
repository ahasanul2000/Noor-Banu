import { handle, json, readJson, ValidationError } from "@/lib/server/http";
import { prisma } from "@/lib/server/db";
import { findUserByEmail } from "@/lib/server/accounts";
import { checkPassword, presentCustomer, startCustomerSession, upgradeHash } from "@/lib/server/auth";
import { guardLogin, throttle } from "@/lib/server/rateLimit";
import { validate } from "@/lib/server/validate";
import { normalisePhone } from "@/lib/phone";

/** Log in with either the mobile number or the email address. */
export const POST = handle(async (request) => {
    await throttle(request, "login", 10);
    const data = validate(await readJson(request), {
        login: { required: true, string: true, max: 150 },
        password: { required: true, string: true },
    });
    const login = data.login.includes("@") ? data.login.toLowerCase() : normalisePhone(data.login);
    const found = login.includes("@")
        ? await findUserByEmail(login)
        : await prisma.user.findUnique({ where: { phone: login } });
    // Staff accounts sign in through the admin panel, not the storefront.
    const user = found?.is_admin ? null : found;

    if (!(await guardLogin("login", login, () => checkPassword(data.password, user?.password)))) {
        throw new ValidationError({ login: "Incorrect mobile number/email or password." });
    }
    await upgradeHash(user, data.password);
    return json({ token: await startCustomerSession(user.id), data: await presentCustomer(user) });
});
