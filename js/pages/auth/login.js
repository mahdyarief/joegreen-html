// Mirrors fe-feat-166/app/routes/auth.login.tsx
import { html, toast } from "../../lib/dom.js";
import { validate, values, busy } from "../../lib/form.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { resetLayout } from "../../router.js";

export default function LoginPage(el, { navigate }) {
  document.title = "Login | JOE Green";
  el.innerHTML = html`
    <div class="flex flex-col gap-14">
      <div class="flex flex-col gap-6 text-center">
        <h1 class="text-4xl font-black tracking-tighter lg:text-5xl">Welcome to JOE Green</h1>
        <p class="text-lg font-medium text-muted-foreground">Producing sustainable wall panels for a better tomorrow - responsibly, efficiently, and without waste.</p>
      </div>
      <form class="flex flex-col gap-6" novalidate>
        <div class="field">
          <label for="email">Email</label>
          <input id="email" name="email" type="email" class="h-11" placeholder="Enter your email" required autocomplete="username" value="admin@joegreen.test"
            data-required="Please enter your email!" data-invalid="Please enter a valid email!">
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" class="h-11" placeholder="Enter your password" required autocomplete="current-password" value="password"
            data-required="Please enter your password!">
        </div>
        <a href="#/auth/forgot-password" class="text-lg font-bold text-primary">Forgot Password?</a>
        <button type="submit" class="btn mt-8 h-11 w-full" data-size="lg">SIGN IN</button>
        <p class="text-center text-xs text-muted-foreground">Mock: admin@joegreen.test / customer@joegreen.test, password <code>password</code></p>
      </form>
    </div>`;

  const form = el.querySelector("form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validate(form)) return;
    const data = values(form); // read before busy(): disabled inputs are left out of FormData
    await busy(form, async () => {
      try {
        const user = await api.auth.login(data);
        auth.save(user);
        resetLayout();
        navigate(auth.home(), { replace: true });
      } catch (err) {
        toast("error", "Login failed", err.message);
      }
    });
  });
}
