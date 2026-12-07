import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { useDebounce } from "use-debounce";
import dayjs from "~/lib/dayjs";
import { usePermission } from "~/lib/permission";
import { useAuth } from "~/providers/auth-provider";
import { queries } from "~/queries";
import type { ScanReportAccess } from "~/queries/scan-reports";
import { debugHistory, useScanHistoryDebug } from "../debug/scan-history-debug";
import type { V1ScanReportsHistoryGet200ResponseData } from "~/sdk";

export const SCAN_HISTORY_MIN_DATE = "1001-01-01";
export const SCAN_HISTORY_MAX_DATE = "9998-12-31";

const isDateOnly = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value).isValid() &&
  dayjs(value).format("YYYY-MM-DD") === value;

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

const readInteger = (value: string | null, fallback: number) =>
  value === null ? fallback : /^\d+$/.test(value) ? Number(value) : NaN;

export default function useScanHistory() {
  const debug = useScanHistoryDebug();
  const { user } = useAuth();
  const { has } = usePermission();
  const canReadAll = has("inventory.scan_report.read_all");
  const canReadOwn = has("inventory.scan_report.read_own");
  const [searchParams, setSearchParams] = useSearchParams();
  const [userSearch, setUserSearch] = useState("");
  const [debouncedSearch] = useDebounce(userSearch.trim(), 400);
  const [defaults] = useState(() => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return { timezone, today: dayjs().tz(timezone).format("YYYY-MM-DD") };
  });

  const dateFrom = searchParams.get("dateFrom") ?? defaults.today;
  const dateTo = searchParams.get("dateTo") ?? defaults.today;
  // Own never forwards an actor supplied through a crafted or saved URL.
  const requestedUserId = canReadAll ? searchParams.get("userId") ?? undefined : undefined;
  const validUserId = requestedUserId === undefined || isUuid(requestedUserId);
  const userId = validUserId ? requestedUserId?.toLowerCase() : requestedUserId;
  const requestedPage = readInteger(searchParams.get("page"), 1);
  const requestedPageSize = readInteger(searchParams.get("pageSize"), 10);
  const validPagination = Number.isSafeInteger(requestedPage) && requestedPage > 0 &&
    Number.isSafeInteger(requestedPageSize) && requestedPageSize >= 1 && requestedPageSize <= 100 &&
    Number.isSafeInteger((requestedPage - 1) * requestedPageSize);
  const page = validPagination ? requestedPage : 1;
  const pageSize = validPagination ? requestedPageSize : 10;

  let dateError: string | undefined;
  if (!isDateOnly(dateFrom) || !isDateOnly(dateTo)) {
    dateError = "Enter a valid date range.";
  } else if (dateFrom < SCAN_HISTORY_MIN_DATE || dateTo < SCAN_HISTORY_MIN_DATE ||
    dateFrom > SCAN_HISTORY_MAX_DATE || dateTo > SCAN_HISTORY_MAX_DATE) {
    dateError = "Dates must be between 01 Jan 1001 and 31 Dec 9998.";
  } else if (dateFrom > dateTo) {
    dateError = "End date must be on or after start date.";
  } else if (dateTo > dayjs(dateFrom).add(3, "month").format("YYYY-MM-DD")) {
    dateError = "Date range must not exceed 3 months.";
  }
  const userError = validUserId ? undefined : "Select a valid user.";
  const paginationError = validPagination ? undefined : "Enter a valid page and page size (1-100).";
  const validationError = dateError ?? userError ?? paginationError;
  const access: ScanReportAccess = {
    accountId: user?.id?.toLowerCase() ?? "",
    scope: canReadAll ? "all" : "own",
  };
  const hasAccess = Boolean(user?.id) && (canReadAll || canReadOwn);
  const filters = { dateFrom, dateTo, timezone: defaults.timezone, userId, page, pageSize };
  const liveHistory = queries.scanReports.history(access, filters);
  const historyQuery = useQuery<V1ScanReportsHistoryGet200ResponseData>({
    queryKey: debug.active ? ["scanHistoryDebug", access, filters] : liveHistory.queryKey,
    queryFn: async (context) => debug.active
      ? debugHistory(filters, access.accountId)
      : liveHistory.queryFn({ ...context, queryKey: liveHistory.queryKey }),
    enabled: hasAccess && !validationError,
    placeholderData: (previousData, previousQuery) => {
      const key = previousQuery?.queryKey;
      const previous = key?.[key.length - 1] as (typeof access & typeof filters) | undefined;
      const current = { ...access, ...filters };
      const sameFilters = previous && ([
        "accountId", "scope", "dateFrom", "dateTo", "timezone", "userId", "pageSize",
      ] as const).every((name) => previous[name] === current[name]);
      return key?.[0] === (debug.active ? "scanHistoryDebug" : "scanReports") &&
        hasAccess && !validationError && sameFilters && previousQuery?.state.status === "success"
        ? previousData : undefined;
    },
  });

  const usersQuery = useQuery({
    ...queries.scanReports.users(access, { search: debouncedSearch || undefined, pageSize: 100 }),
    enabled: hasAccess && canReadAll && !debug.active,
  });
  const availableUsers = debug.active || usersQuery.isError ? [] : usersQuery.data ?? [];
  const listedUser = availableUsers.find((option) => option.id.toLowerCase() === userId);
  const selectedUserLookupNeeded = !debug.active && hasAccess && canReadAll && Boolean(userId) && validUserId && !listedUser;
  const selectedUserQuery = useQuery({
    // Do not apply name search to an exact selected-option lookup.
    ...queries.scanReports.users(access, { userId, pageSize: 1 }),
    enabled: selectedUserLookupNeeded,
  });
  const selectedUser = listedUser ?? (debug.active || selectedUserQuery.isError ? undefined :
    selectedUserQuery.data?.find((option) => option.id.toLowerCase() === userId));
  const selectedUserName = userId ? selectedUser?.fullName ?? "Selected user" : "All Users";
  const userOptions = availableUsers.map(({ id, fullName }) => ({ value: id.toLowerCase(), label: fullName }));
  if (userId && !listedUser) userOptions.unshift({ value: userId, label: selectedUserName });
  userOptions.unshift({ value: "", label: "All Users" });

  const updateFilters = (changes: Record<string, string | undefined>, resetPage: boolean) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set("dateFrom", dateFrom);
      next.set("dateTo", dateTo);
      if (userId !== undefined) next.set("userId", userId);
      for (const [name, value] of Object.entries(changes)) {
        if (value === undefined) next.delete(name);
        else next.set(name, value);
      }
      if (!canReadAll) next.delete("userId");
      if (resetPage) next.set("page", "1");
      return next;
    }, { preventScrollReset: true });
  };

  return {
    debug,
    accessKey: `${access.accountId}:${access.scope}`,
    hasAccess, canReadAll, filters, page, pageSize, dateError, userError, paginationError, validationError,
    historyQuery, usersQuery, selectedUserQuery, selectedUserLookupNeeded, selectedUserName, userOptions,
    actorName: canReadAll ? selectedUserName : user?.fullName ?? "Unknown user",
    userSearch, setUserSearch,
    isSearchingUsers: userSearch.trim() !== debouncedSearch || usersQuery.isFetching,
    setUser: (value: string) => {
      setUserSearch("");
      updateFilters({ userId: value || undefined }, true);
    },
    setDateRange: (range: [string, string] | null) => updateFilters({
      dateFrom: range?.[0] ?? defaults.today,
      dateTo: range?.[1] ?? defaults.today,
    }, true),
    setPage: (value: number, size = pageSize) => updateFilters({
      page: String(size === pageSize ? value : 1), pageSize: String(size),
    }, false),
    formatDate: (value: string) => dayjs.utc(value).tz(defaults.timezone).format("DD MMM YYYY HH:mm"),
  };
}

export type ScanHistoryState = ReturnType<typeof useScanHistory>;
