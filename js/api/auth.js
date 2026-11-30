import { users } from "../mock/users.js";
import { delay, fail } from "./_util.js";

export const auth = {
  login({ email, password }) {
    const u = users.find((x) => x.email === email && x.password === password);
    if (!u) return fail("Invalid email or password");
    const { password: _, ...user } = u;
    return delay(user);
  },
};
