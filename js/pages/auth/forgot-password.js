import { html, toast } from "../../lib/dom.js";
import { validate, busy } from "../../lib/form.js";

export default function ForgotPasswordPage(el, { navigate }) {
  document.title = "Forgot Password | JOE Green";
  el.innerHTML = html`
    <div class="flex flex-col gap-14">
      <div class="flex flex-col gap-6 text-center">
        <h1 class="text-4xl font-black tracking-tighter">Forgot Password</h1>
        <p class="text-lg font-medium text-muted-foreground">Enter your email and we will send you a reset link.</p>
      </div>
      <form class="flex flex-col gap-6" novalidate>
        <div class="field">
          <label for="email">Email</label>
          <input id="email" name="email" type="email" class="h-11" placeholder="Enter your email" required
            data-required="Please enter your email!" data-invalid="Please enter a valid email!">
        </div>
        <button type="submit" class="btn h-11 w-full" data-size="lg">SEND RESET LINK</button>
        <a href="#/auth/login" class="text-center font-bold text-primary">Back to login</a>
      </form>
    </div>`;
  const form = el.querySelector("form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validate(form)) return;
    await busy(form, () => new Promise((r) => setTimeout(r, 300))); // mock request
    toast("success", "Check your email", "If the account exists, a reset link has been sent.");
    navigate("/auth/login");
  });
}
