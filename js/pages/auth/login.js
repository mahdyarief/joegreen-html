// Mirrors fe-feat-166/app/routes/auth.login.tsx
import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { validate, values, busy } from "../../lib/form.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { homePath } from "../../menu.js";
import { resetLayout } from "../../router.js";
import { mountRoleSwitcher } from "./role-switcher.js";

export default function LoginPage(el, { navigate }) {
  document.title = "Login | JOE Green";
  const version = document.querySelector('meta[name="app-version"]')?.content ?? "local";
  const revision = document.querySelector('meta[name="app-revision"]')?.content;
  const versionLabel = revision ? `${version} (${revision})` : version;
  el.innerHTML = html`
    <a href="#/journeys" class="btn fixed right-6 top-6 z-10" data-variant="outline" data-size="sm" aria-label="Guided journeys" title="Guided journeys">${icon("map", 'class="size-4"')}Guided journeys</a>
    <div class="flex min-h-0 flex-col justify-center gap-8 sm:gap-14 px-4 py-6 sm:px-6 lg:px-8">
      <div class="flex flex-col gap-6 text-center">
        <h1 class="text-4xl leading-[1.15] font-extrabold tracking-[-0.01em] lg:text-[3.25rem]">Welcome to JOE Green</h1>
        <p class="text-xl leading-[1.5] font-medium text-muted-foreground">Producing sustainable wall panels for a better tomorrow - responsibly, efficiently, and without waste.</p>
      </div>
      <form class="flex flex-col gap-6 max-w-lg w-full" novalidate>
        <div class="field relative">
          <label for="email" class="absolute left-[18px] top-3 z-1 text-lg font-bold">Email</label>
          <input id="email" name="email" type="email" value="admin@joegreen.test" class="h-[64px] px-[18px] pt-[36px] pb-3 text-base" placeholder="Enter your email" required autocomplete="username"
            data-required="Please enter your email!" data-invalid="Please enter a valid email!">
        </div>
        <div class="field relative">
          <label for="password" class="absolute left-[18px] top-3 z-1 text-lg font-bold">Password</label>
          <input id="password" name="password" type="password" value="password" class="h-[64px] px-[18px] pt-[36px] pb-3 text-base" placeholder="Enter your password" required autocomplete="current-password"
            data-required="Please enter your password!">
        </div>
        <a href="#/auth/forgot-password" class="text-lg font-bold text-primary">Forgot Password?</a>
        <button type="submit" class="btn mt-2 w-full bg-sidebar text-lg font-extrabold text-white hover:bg-sidebar/90" data-size="lg">SIGN IN</button>
        <p class="text-center text-xs text-muted-foreground">Mock: admin@joegreen.test / customer@joegreen.test, password <code>password</code></p>
      </form>
      <div data-role-switcher></div>
    </div>
    <footer class="mt-4 text-center text-xs text-muted-foreground">Web app version <code>${versionLabel}</code></footer>`;

  const signIn = (user) => {
    auth.save(user);
    resetLayout();
    navigate(homePath(user), { replace: true });
  };
  mountRoleSwitcher(el.querySelector("[data-role-switcher]"), { onSignIn: signIn });

  const form = el.querySelector("form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validate(form)) return;
    const data = values(form); // read before busy(): disabled inputs are left out of FormData
    await busy(form, async () => {
      try {
        signIn(await api.auth.login(data));
      } catch (err) {
        toast("error", "Login failed", err.message);
      }
    });
  });
}
