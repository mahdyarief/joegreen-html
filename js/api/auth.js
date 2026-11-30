import { users } from "../mock/users.js";
import { delay, fail } from "./_util.js";

const MOCK_RESET_TOKEN = "valid-token";

export const auth = {
  login({ email, password }) {
    const u = users.find((x) => x.email === email && x.password === password);
    if (!u) return fail("Invalid email or password");
    const { password: _, ...user } = u;
    return delay(user);
  },
  // Always succeeds: the real endpoint never reveals whether the email exists.
  forgotPassword({ email }) {
    if (!email) return fail("Please enter your email!");
    return delay({ ok: true });
  },
  verifyResetToken(token) {
    return token === MOCK_RESET_TOKEN ? delay({ valid: true }) : fail("Invalid or expired token");
  },
  resetPassword({ token, newPassword }) {
    if (token !== MOCK_RESET_TOKEN) return fail("Invalid or expired token");
    const u = users[0];
    if (u) u.password = newPassword; // mock only: makes the new password work on next login
    return delay({ ok: true });
  },
};
