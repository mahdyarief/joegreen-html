/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_APP_TARGET?: string;
  readonly VITE_BC_CUSTOMER_IMPORT_DEBUG_ENABLED?: string;
  readonly VITE_BC_ITEM_IMPORT_DEBUG_ENABLED?: string;
  readonly VITE_BC_PROJECT_IMPORT_DEBUG_ENABLED?: string;
  readonly VITE_BC_SO_CONFIRM_DEBUG_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
