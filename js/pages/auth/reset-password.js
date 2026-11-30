// Mirrors fe-feat-166/app/routes/auth.reset-password.tsx
import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { validate, values, busy } from "../../lib/form.js";
import { api } from "../../api.js";
import { navigate } from "../../router.js";

const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/;
const INVALID_COPY = "This password reset link is invalid or has expired. Please request a new reset link to continue.";

function invalidState(el) {
  el.innerHTML = html`
    <div class="flex flex-col gap-6">
      <div class="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm" role="alert">
        <span class="mt-0.5 shrink-0 text-destructive [&_svg]:size-5">${icon("alert")}</span>
        <p>${INVALID_COPY}</p>
      </div>
        <button type="button" class="btn mt-2 w-full bg-sidebar text-white hover:bg-sidebar/90" data-size="lg" data-request>REQUEST NEW LINK</button>
      <button type="button" class="btn mt-6 h-[52px] w-full" data-variant="secondary" data-size="lg" data-back>BACK TO LOGIN</button>
    </div>`;
  el.querySelector("[data-request]").addEventListener("click", () => navigate("/auth/forgot-password", { replace: true }));
  el.querySelector("[data-back]").addEventListener("click", () => navigate("/auth/login", { replace: true }));
}

function formState(el, token) {
  el.innerHTML = html`
    <div class="flex min-h-0 flex-col justify-center gap-8 sm:gap-14 px-4 py-6 sm:px-6 lg:px-8">
      <div class="flex flex-col gap-6 max-w-lg w-full">
        <h1 class="text-4xl leading-[1.2] font-black tracking-tighter lg:text-[3.25rem]">Reset your password</h1>
        <p class="text-xl leading-[1.5] font-medium text-muted-foreground">Enter your new password to reset your account!</p>
      </div>
      <form class="flex flex-col gap-6 max-w-lg w-full" novalidate autocomplete="off">
        <div class="field relative">
          <label for="newPassword" class="absolute left-[18px] top-3 z-1 text-lg font-bold">New Password</label>
          <input id="newPassword" name="newPassword" type="password" class="h-[64px] px-[18px] pt-[36px] pb-3 text-base" placeholder="Enter your new password" required
            autocomplete="new-password" data-required="Please enter your new password!">
        </div>
        <div class="field relative">
          <label for="confirmPassword" class="absolute left-[18px] top-3 z-1 text-lg font-bold">Confirm New Password</label>
          <input id="confirmPassword" name="confirmPassword" type="password" class="h-[64px] px-[18px] pt-[36px] pb-3 text-base" placeholder="Confirm your new password" required
            autocomplete="new-password" data-required="Please confirm your password!">
        </div>
        <button type="submit" class="btn mt-2 w-full bg-sidebar text-white hover:bg-sidebar/90" data-size="lg" data-submit>RESET PASSWORD</button>
      </form>
    </div>`;

  const form = el.querySelector("form");
  const pw = form.elements.newPassword;
  const confirm = form.elements.confirmPassword;

  const checkPw = () => {
    pw.setCustomValidity("");
    if (pw.value && pw.value.length < 8) pw.setCustomValidity("Password must be at least 8 characters");
    else if (pw.value && !PASSWORD_PATTERN.test(pw.value))
      pw.setCustomValidity("Password must include uppercase, lowercase, number, and special character");
  };
  const checkConfirm = () => {
    confirm.setCustomValidity(confirm.value && confirm.value !== pw.value ? "The two passwords do not match" : "");
  };
  pw.addEventListener("input", () => {
    checkPw();
    checkConfirm();
    if (pw.getAttribute("aria-invalid") === "true" || confirm.getAttribute("aria-invalid") === "true") validate(form);
  });
  confirm.addEventListener("input", () => { checkConfirm(); if (confirm.getAttribute("aria-invalid") === "true") validate(form); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    checkPw();
    checkConfirm();
    if (!validate(form)) return;
    const data = values(form);
    const submit = form.querySelector("[data-submit]");
    try {
      await busy(form, () => api.auth.resetPassword({ token, newPassword: data.newPassword, confirmPassword: data.confirmPassword }));
      toast("success", "Your password has been reset successfully. Please sign in using your new password.");
      submit.disabled = true;
      navigate("/auth/login", { replace: true });
    } catch (err) {
      toast("error", "Unable to Reset Password", err.message ?? "This reset link is invalid or has expired. Please request a new password reset.");
    }
  });
}

export default async function ResetPasswordPage(el, { query }) {
  document.title = "Reset Password | JOE Green";
  const token = query.get("token");
  if (!token) return invalidState(el);

  el.innerHTML = html`
    <div class="flex flex-col items-center gap-3 py-10 text-center">
      <span class="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true"></span>
      <p class="text-muted-foreground">Please wait while we verify your password reset link.</p>
    </div>`;

  try {
    await api.auth.verifyResetToken(token);
    formState(el, token);
  } catch {
    invalidState(el);
  }
}
