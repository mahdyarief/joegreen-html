// Mirrors fe-feat-166/app/routes/auth.forgot-password.tsx
import { html, toast } from "../../lib/dom.js";
import { validate, values, busy } from "../../lib/form.js";
import { api } from "../../api.js";
import { navigate } from "../../router.js";

export default function ForgotPasswordPage(el) {
  document.title = "Forgot Password | JOE Green";
  el.innerHTML = html`
    <div class="flex min-h-0 flex-col justify-center gap-8 sm:gap-14 px-4 py-6 sm:px-6 lg:px-8">
      <div class="flex flex-col gap-6 max-w-lg w-full">
        <h1 class="text-4xl leading-[1.2] font-black tracking-tighter lg:text-[3.25rem]">Forgot your password?</h1>
        <p class="text-xl leading-[1.5] font-medium text-muted-foreground">Enter the email address associated with your account and we will send you a link to reset your password.</p>
      </div>
      <form class="flex flex-col gap-6 max-w-lg w-full" novalidate autocomplete="off">
        <div class="field relative">
          <label for="email" class="absolute left-[18px] top-3 z-1 text-lg font-bold">Email</label>
          <input id="email" name="email" type="email" class="h-[64px] px-[18px] pt-[36px] pb-3 text-base" placeholder="Enter your email" required
            data-required="Please enter your email!" data-invalid="Please enter a valid email!">
        </div>
        <button type="submit" class="btn mt-2 w-full bg-sidebar text-white hover:bg-sidebar/90" data-size="lg">SEND LINK</button>
        <button type="button" class="btn w-full" data-variant="secondary" data-size="lg" data-back>BACK TO LOGIN</button>
      </form>
    </div>`;

  const form = el.querySelector("form");
  form.querySelector("[data-back]").addEventListener("click", () => navigate("/auth/login", { replace: true }));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validate(form)) return;
    const data = values(form);
    try {
      await busy(form, () => api.auth.forgotPassword(data));
      toast("success", "If the email exists, a reset link has been sent");
      form.reset();
    } catch (err) {
      toast("error", "Unable to send reset link", err.message ?? "Unable to send reset link");
    }
  });
}
