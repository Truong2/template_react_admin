export const TYPE_CONSTANTS = {
  MESSAGE: {
    SUCCESS: 'success',
    ERROR: 'error',
    WARNING: 'warning',
    IMG_DONE: 'done',
  } as const,
};

export const HTTP_STATUS_CONSTANTS = {
  OK: 200,
  ERROR_CODE_401: 401,
  ERROR_CODE_404: 404,
  SERVER_ERROR: 'E0',
  ERROR: 400,
  SERVER_ERROR_CODE: 500,
};

export const LENGTH_CONSTANTS = {
  DEFAULT_PAGE: 1,
  DEFAULT_TOTAL: 0,
  DEFAULT_TEXTAREA_ROWS: 4,
  MAX_LENGTH_16: 16,
  MAX_LENGTH_20: 20,
  MAX_LENGTH_80: 80,
  MAX_LENGTH_100: 100,
  MAX_LENGTH_INPUT: 255,
  MAX_LENGTH_PASSWORD: 20,
  DEFAULT_PAGE_SIZE: 10,
  MAX_LENGTH_DESCRIPTION: 320,
  MAX_LENGTH_AREA: 1000,
  DEFAULT_PAGE_SIZE_OPTIONS: ['10', '20', '50'],
  MAX_LENGTH_TEXTAREA: 200,
  MAX_LENGTH_EMAIL_DISPLAY: 50,
};

export const DEFAULT_SEARCH_PARAMS = {
  limit: 10,
  offset: 0,
};

export const PAGE_SIZE_OPTIONS = ['10', '20', '50'];
export const PAGE_SIZE_DEFAULT = 10;

export const DEFAULT_SEARCH_DATE_FORMAT = 'yyyy/MM/dd';
export const DATE_TIME_FORMAT = 'dd/MM/yyyy HH:mm:ss';
export const DATE_TIME_FORMAT_2 = 'yyyy/MM/dd HH:mm:ss';
export const DATE_FORMAT = 'dd/MM/yyyy';
export const TIME_FORMAT = 'HH:mm:ss';

export const emailRegex = new RegExp(
  /^(?!.*\.\.)[A-Za-z0-9](?:[A-Za-z0-9._%+\-]*[A-Za-z0-9])?@(?:[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/,
);
export const passwordRegex = new RegExp(
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_\-+=<>? ])[a-zA-Z\d!@#$%^&*()_\-+=<>? ]{8,20}$/,
);
export const ALL_OPTIONS = 'all';

export type SORT_PARAMS = {
  sort?: string;
  asc?: boolean;
};
export const THOUSAND_VALUE = 1000;
export const MAX_DATE_RANGE = 90;
export const MIN_COLUMNS_DEFAULT = 2;
export const SEARCH_TIME = 3000;

// Menu Keys
export const MENU_KEYS = {
  DASHBOARD: 'dashboard',
  ADMIN_MANAGEMENT: 'admin-management',
  USER_MANAGEMENT: 'user-management',
  COMPANY_MANAGEMENT: 'company-management',
  CONTRACT_MANAGEMENT: 'contract-management',
  GROUP_MANAGEMENT: 'group-management',
  SETTINGS: 'settings',
  BACKUP: 'backup',
  NOTIFICATION: 'notification',
} as const;

// Menu Labels
export const MENU_LABELS = {
  DASHBOARD: 'Dashboard',
  ADMIN_MANAGEMENT: 'Admin Management',
  USER_MANAGEMENT: 'User Management',
  COMPANY_MANAGEMENT: 'Company Management',
  CONTRACT_MANAGEMENT: 'Contract Management',
  GROUP_MANAGEMENT: 'Group Management',
  SETTINGS: 'Settings',
  BACKUP: 'Backup',
  NOTIFICATION: 'Notification',
} as const;
