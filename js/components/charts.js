// ApexCharts wrapper (pinned 3.54.1 from jsDelivr, loaded once, lazily).
// bar/line/doughnut(el, options) -> Promise<destroy()>; re-renders when the Basecoat theme changes.
const SRC = "https://cdn.jsdelivr.net/npm/apexcharts@3.54.1/dist/apexcharts.min.js";
let loading = null;

const load = () =>
  (loading ??= new Promise((resolve, reject) => {
    if (window.ApexCharts) return resolve(window.ApexCharts);
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve(window.ApexCharts);
    s.onerror = () => { loading = null; s.remove(); reject(new Error("Unable to load charts library")); };
    document.head.append(s);
  }));

const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888";
const isDark = () => document.documentElement.classList.contains("dark");

const palette = () => [1, 2, 3, 4, 5].map((i) => token(`--chart-${i}`));

function baseOptions() {
  return {
    chart: {
      fontFamily: "inherit",
      foreColor: token("--muted-foreground"),
      toolbar: { show: false },
      background: "transparent",
      animations: { enabled: false },
    },
    theme: { mode: isDark() ? "dark" : "light" },
    grid: { borderColor: token("--border"), strokeDashArray: 4 },
    tooltip: { theme: isDark() ? "dark" : "light" },
    dataLabels: { enabled: false },
    colors: palette(),
  };
}

async function mount(type, el, options) {
  const ApexCharts = await load();
  el.innerHTML = "";
  const chart = new ApexCharts(el, { ...baseOptions(), ...options, chart: { ...baseOptions().chart, ...options.chart, type } });
  await chart.render();

  const onTheme = () => {
    chart.updateOptions({
      theme: { mode: isDark() ? "dark" : "light" },
      chart: { foreColor: token("--muted-foreground") },
      colors: options.colors ?? palette(),
      grid: { borderColor: token("--border") },
    });
  };
  addEventListener("basecoat:themechange", onTheme);

  return () => {
    removeEventListener("basecoat:themechange", onTheme);
    chart.destroy();
  };
}

export const bar = (el, options) => mount("bar", el, options);
export const line = (el, options) => mount("line", el, options);
export const doughnut = (el, options) => mount("donut", el, options);
export const area = (el, options) => mount("area", el, options);
