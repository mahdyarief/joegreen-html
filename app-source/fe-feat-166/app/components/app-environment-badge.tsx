import indonesiaFlag from "~/assets/flags/id.svg";
import malaysiaFlag from "~/assets/flags/my.svg";
import singaporeFlag from "~/assets/flags/sg.svg";

type AppTargetInfo = {
  flagSrc?: string;
  icon?: string;
  market: string;
  marketCode: string;
  environment: string;
  environmentCode: string;
  tone: "local" | "development" | "staging" | "production";
};

const APP_TARGETS: Record<string, AppTargetInfo> = {
  local: {
    icon: "💻",
    market: "Local",
    marketCode: "LOCAL",
    environment: "Development",
    environmentCode: "DEV",
    tone: "local",
  },
  development: {
    icon: "🌐",
    market: "Global",
    marketCode: "GLOBAL",
    environment: "Development",
    environmentCode: "DEV",
    tone: "development",
  },
  "staging-sg": {
    flagSrc: singaporeFlag,
    market: "Singapore",
    marketCode: "SG",
    environment: "Staging",
    environmentCode: "STG",
    tone: "staging",
  },
  "staging-id": {
    flagSrc: indonesiaFlag,
    market: "Indonesia",
    marketCode: "ID",
    environment: "Staging",
    environmentCode: "STG",
    tone: "staging",
  },
  "staging-my": {
    flagSrc: malaysiaFlag,
    market: "Malaysia",
    marketCode: "MY",
    environment: "Staging",
    environmentCode: "STG",
    tone: "staging",
  },
  "production-sg": {
    flagSrc: singaporeFlag,
    market: "Singapore",
    marketCode: "SG",
    environment: "Production",
    environmentCode: "PROD",
    tone: "production",
  },
  "production-id": {
    flagSrc: indonesiaFlag,
    market: "Indonesia",
    marketCode: "ID",
    environment: "Production",
    environmentCode: "PROD",
    tone: "production",
  },
  "production-my": {
    flagSrc: malaysiaFlag,
    market: "Malaysia",
    marketCode: "MY",
    environment: "Production",
    environmentCode: "PROD",
    tone: "production",
  },
};

const TONE_CLASS: Record<AppTargetInfo["tone"], string> = {
  local: "border-neutral-200 bg-neutral-50 text-neutral-700",
  development: "border-sky-200 bg-sky-50 text-sky-800",
  staging: "border-amber-200 bg-amber-50 text-amber-800",
  production: "border-green-200 bg-green-50 text-green-800",
};

const UNKNOWN_TARGET: AppTargetInfo = {
  icon: "🌐",
  market: "Unknown instance",
  marketCode: "UNKNOWN",
  environment: "Check configuration",
  environmentCode: "CONFIG",
  tone: "local",
};

const AppEnvironmentBadge = ({ previewTarget }: { previewTarget?: string | null }) => {
  const target =
    previewTarget ??
    import.meta.env.VITE_APP_TARGET ??
    (import.meta.env.DEV ? "local" : "");
  const info = APP_TARGETS[target] ?? UNKNOWN_TARGET;
  const isProduction = info.tone === "production";
  const shortEnvironment = isProduction ? "Project" : info.environmentCode;
  const fullLabel = isProduction ? `${info.market} Project` : `${info.market} · ${info.environment}`;
  const compactLabel = `${info.marketCode} · ${shortEnvironment}`;

  return (
    <span
      title={`App instance: ${fullLabel}`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[13px] font-semibold leading-none sm:px-2.5 sm:text-sm ${TONE_CLASS[info.tone]}`}
    >
      {info.flagSrc ? (
        <img src={info.flagSrc} alt="" aria-hidden="true" className="h-[15px] w-5 rounded-[2px] object-cover" />
      ) : (
        <span aria-hidden="true">{info.icon}</span>
      )}
      <span className="flex flex-col gap-0.5 text-xs leading-none sm:hidden" aria-label={fullLabel}>
        <span>{info.marketCode}</span>
        <span>{shortEnvironment}</span>
      </span>
      <span className="hidden sm:inline lg:hidden">{compactLabel}</span>
      <span className="hidden lg:inline">{fullLabel}</span>
    </span>
  );
};

export default AppEnvironmentBadge;
