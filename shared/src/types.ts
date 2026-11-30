export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    connected: boolean;
    migrationsApplied: number;
  };
}

export type ModuleKey =
  | 'architecture'
  | 'dashboard'
  | 'auth'
  | 'profile'
  | 'attendance'
  | 'academics';

export interface PlatformModuleStatus {
  key: ModuleKey;
  title: string;
  status: 'active' | 'planned';
}

export const PLATFORM_DEFAULTS = {
  MIN_ATTENDANCE_PCT: 75,
  TARGET_GPA: 3.5,
  GPA_SCALE: 4.0,
} as const;
