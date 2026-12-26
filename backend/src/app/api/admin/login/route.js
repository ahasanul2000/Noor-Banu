import { handle, json, readJson, ValidationError } from "@/lib/server/http";
import { findUserByEmail } from "@/lib/server/accounts";
import { checkPassword, startAdminSession, upgradeHash } from "@/lib/server/auth";
import { guardLogin, throttle } from "@/lib/server/rateLimit";
import { validate } from "@/lib/server/validate";

export const POST = handle(async (request) => {
    await throttle(request, "admin-login", 10);
    const data = validate(await readJson(request), {
        email: { required: true, email: true, max: 150 },
        password: { required: true, string: true },
    });
    const email = data.email.toLowerCase();
    const found = await findUserByEmail(email);
    // Only staff accounts may use the panel; customers get the same message as a wrong password.
    const user = found?.is_admin ? found : null;
    if (!(await guardLogin("admin-login", email, () => checkPassword(data.password, user?.password)))) {
        throw new ValidationError({ email: "These credentials do not match our records." });
    }
    await upgradeHash(user, data.password);
    await startAdminSession(user.id);
    return json({ message: "Signed in" });
});
