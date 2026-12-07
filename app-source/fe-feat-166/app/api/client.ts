import axios from "axios";
import { Configuration } from "~/sdk";
import * as api from "~/sdk/api";

export const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("auth-user");
      window.location.href = "/auth/login";
    }
    return Promise.reject(error);
  },
);

const configuration = new Configuration({
  basePath: import.meta.env.VITE_API_URL,
});

export const apiClient = {
  account: new api.AccountApi(configuration, undefined, axiosInstance),
  adjustment: new api.AdjustmentApi(configuration, undefined, axiosInstance),
  auth: new api.AuthApi(configuration, undefined, axiosInstance),
  bcIntegration: new api.BcIntegrationApi(
    configuration,
    undefined,
    axiosInstance,
  ),
  customer: new api.CustomerApi(configuration, undefined, axiosInstance),
  deliveryBlackout: new api.DeliveryBlackoutApi(
    configuration,
    undefined,
    axiosInstance,
  ),
  dropdown: new api.DropdownApi(configuration, undefined, axiosInstance),
  item: new api.ItemApi(configuration, undefined, axiosInstance),
  notification: new api.NotificationApi(
    configuration,
    undefined,
    axiosInstance,
  ),
  order: new api.OrderApi(configuration, undefined, axiosInstance),
  permission: new api.PermissionApi(configuration, undefined, axiosInstance),
  productionPlanning: new api.ProductionPlanningApi(configuration, undefined, axiosInstance),
  planningInventory: new api.PlanningInventoryApi(configuration, undefined, axiosInstance),
  productionPlanReport: new api.ProductionPlanReportApi(configuration, undefined, axiosInstance),
  salesOrderPlanningMonitor: new api.SalesOrderPlanningMonitorApi(configuration, undefined, axiosInstance),
  productMaster: new api.ProductMasterApi(
    configuration,
    undefined,
    axiosInstance,
  ),
  reports: new api.ReportsApi(configuration, undefined, axiosInstance),
  scanReport: new api.ScanReportApi(configuration, undefined, axiosInstance),
  stockReport: new api.StockReportApi(configuration, undefined, axiosInstance),
  replacementClaim: new api.OrderReplacementClaimApi(
    configuration,
    undefined,
    axiosInstance,
  ),
  project: new api.ProjectApi(configuration, undefined, axiosInstance),
  qr: new api.QrApi(configuration, undefined, axiosInstance),
  qrBatch: new api.QrBatchApi(configuration, undefined, axiosInstance),
  qrBundle: new api.QrBundleApi(configuration, undefined, axiosInstance),
  role: new api.RoleApi(configuration, undefined, axiosInstance),
  stockMovement: new api.StockMovementApi(
    configuration,
    undefined,
    axiosInstance,
  ),
  systemSetting: new api.SystemSettingApi(
    configuration,
    undefined,
    axiosInstance,
  ),
  truck: new api.TruckApi(configuration, undefined, axiosInstance),
  upload: new api.UploadApi(configuration, undefined, axiosInstance),
  userGuide: new api.UserGuideApi(configuration, undefined, axiosInstance),
  yardConfiguration: new api.YardConfigurationApi(
    configuration,
    undefined,
    axiosInstance,
  ),
};
