/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_MAPS_API_KEY: string;
  readonly VITE_BIG_PURCHASE_WEBHOOK_URL?: string;
  readonly VITE_MEALCRAFT_IMPORT_WEBHOOK?: string;
  readonly VITE_QUOTE_GENERATOR_WEBHOOK_URL?: string;
  /** Marketing API (blckbx-growth-dashboard). Not a secret: it checks the user's sign-in. */
  readonly VITE_MARKETING_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  VITE_GOOGLE_MAPS_API_KEY?: string;
}
