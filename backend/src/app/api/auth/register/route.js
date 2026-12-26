import { handle, json, readJson } from "@/lib/server/http";
import { prisma } from "@/lib/server/db";
import { hashPassword, presentCustomer, startCustomerSession } from "@/lib/server/auth";
import { ACCOUNT_MESSAGES, assertStrongPassword, assertUnique, PASSWORD_RULE, PHONE_RULE } from "@/lib/server/accounts";
import { throttle } from "@/lib/server/rateLimit";
import { validate } from "@/lib/server/validate";
import { normalisePhone } from "@/lib/phone";

export const POST = handle(async (request) => {
    await throttle(request, "register", 10);
    const body = await readJson(request);
    body.phone = normalisePhone(body.phone);
    const data = validate(
        body,
        {
            name: { required: true, string: true, max: 120 },
            phone: PHONE_RULE,
            email: { email: true, max: 150 },
            password: PASSWORD_RULE,
        },
        ACCOUNT_MESSAGES
    );
    assertStrongPassword(data.password, data.phone);
    await assertUnique(data);
    const user = await prisma.user.create({
        data: { name: data.name, phone: data.phone, email: data.email || null, password: await hashPassword(data.password) },
    });
    return json({ token: await startCustomerSession(user.id), data: await presentCustomer(user) }, 201);
});
