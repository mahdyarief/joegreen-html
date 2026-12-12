// app/(auth)/login.tsx: server region, email, password. Mock accounts = the web app's users (admin@joegreen.test / password).
import { html, icon, button, sheet, toast } from "../ui.js";
import { session, environments, APP_VERSION } from "../data.js";

const field = (id, labelText, type, placeholder, extra = "") => html`<div class="flex flex-col gap-1.5"><label for="${id}" class="font-medium text-neutral-80">${labelText}</label><div class="login-field">
  <input id="${id}" name="${id}" type="${type}" placeholder="${placeholder}" autocomplete="${id === "email" ? "username" : "current-password"}" ${id === "email" ? html`value="admin@joegreen.test"` : html`value="password"`}>${extra}</div><p class="hidden text-sm text-red-500" data-error="${id}"></p></div>`;

export default function Login(ctx) {
  let envId = localStorage.getItem("jg-mobile-env") ?? "stg-sg", taps = 0, devUnlocked = localStorage.getItem("jg-mobile-dev") === "1";
  const envName = () => environments.find(e => e.id === envId)?.name ?? "Select Server Region";
  return {
    body: html`<form class="login" novalidate>
      <button type="button" data-logo aria-label="JOE Green"><strong>JOEGREEN</strong>Warehouse Scanner</button>
      <div class="flex flex-col gap-1.5"><span class="field-label">Server Region</span>
        <button type="button" class="login-field" data-env><span class="font-semibold" data-env-name>${envName()}</span>${icon("chevron-down", "text-lg text-neutral-60")}</button></div>
      ${field("email", "Email Address", "email", "Enter your email")}
      ${field("password", "Password", "password", "Enter your password", html`<button type="button" data-eye aria-label="Show password">${icon("eye-outline")}</button>`)}
      <div data-submit>${button("Sign In", { attrs: 'type="submit"' })}</div>
      <p class="text-center text-xs text-neutral-60">Scanner v${APP_VERSION}</p>
      <div class="login-links space-x-4 md:hidden"><a href="../#/auth/login">Back to web</a><a href="../#/journeys">Guided journeys</a></div>
    </form>`,
    mount(root) {
      const form = root.querySelector("form");
      root.querySelector("[data-logo]").onclick = () => { if (++taps === 5 && !devUnlocked) { devUnlocked = true; localStorage.setItem("jg-mobile-dev", "1"); toast("success", "Developer Mode Unlocked", "DEV server is now visible"); } };
      root.querySelector("[data-eye]").onclick = e => { const input = root.querySelector("#password"), show = input.type === "password"; input.type = show ? "text" : "password"; e.currentTarget.setAttribute("aria-label", show ? "Hide password" : "Show password"); e.currentTarget.innerHTML = icon(show ? "eye-off-outline" : "eye-outline"); };
      root.querySelector("[data-env]").onclick = () => {
        const list = environments.filter(e => !e.hidden || devUnlocked);
        const s = sheet("Server Region", html`<div class="flex flex-col gap-2">${list.map(e => html`<button type="button" data-pick="${e.id}" class="flex items-center justify-between rounded-2xl border p-4 text-left ${e.id === envId ? "border-green-500 bg-green-50 font-semibold text-green-700" : "border-neutral-20"} ${e.active ? "" : "opacity-50"}"><span>${e.name}</span>${e.active ? (e.id === envId ? icon("checkmark", "text-xl") : "") : html`<span class="rounded bg-red-100 px-2 py-0.5 text-xs font-bold uppercase text-red-500">Locked</span>`}</button>`)}</div>`);
        s.body.onclick = e => { const b = e.target.closest("[data-pick]"); if (!b) return; const env = environments.find(x => x.id === b.dataset.pick);
          if (!env.active) return toast("info", "Not Available", "This server is currently unavailable");
          envId = env.id; localStorage.setItem("jg-mobile-env", envId); root.querySelector("[data-env-name]").textContent = env.name; s.close(); };
      };
      form.onsubmit = async e => {
        e.preventDefault();
        const email = form.email.value.trim(), password = form.password.value;
        const errors = { email: /^\S+@\S+\.\S+$/.test(email) ? "" : "Please enter a valid email address", password: password.length >= 6 ? "" : "Password must be at least 6 characters" };
        for (const [k, msg] of Object.entries(errors)) { const p = root.querySelector(`[data-error="${k}"]`); p.textContent = msg; p.hidden = !msg; p.classList.toggle("hidden", !msg); form[k].setAttribute("aria-invalid", String(Boolean(msg))); }
        if (errors.email || errors.password) return;
        const slot = root.querySelector("[data-submit]"); slot.innerHTML = button("Sign In", { loading: true });
        try { await session.login(email, password); ctx.go("/home", { replace: true }); }
        catch { slot.innerHTML = button("Sign In", { attrs: 'type="submit"' }); toast("error", "Login Failed", "Please check your credentials."); }
      };
    },
  };
}
