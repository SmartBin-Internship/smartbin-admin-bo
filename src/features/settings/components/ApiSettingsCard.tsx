"use client";

import React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { ApiSettings, CategoryValidationErrors } from "@/types/settings.types";
import { Globe, Layers, AlertCircle } from "lucide-react";

interface ApiSettingsCardProps {
  settings: ApiSettings;
  onChange: (updated: ApiSettings) => void;
  isSuperAdmin: boolean;
  errors: CategoryValidationErrors;
}

export const ApiSettingsCard: React.FC<ApiSettingsCardProps> = ({
  settings,
  onChange,
  isSuperAdmin,
}) => {
  const updateField = <K extends keyof ApiSettings>(
    field: K,
    value: ApiSettings[K],
  ) => {
    onChange({
      ...settings,
      [field]: value,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Public API Endpoints Card */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-blue-100 dark:bg-blue-950/60 p-2 text-blue-600 dark:text-blue-400">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Public Citizen API Access
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Control external, unauthenticated access to public endpoints
                (/public/*).
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="enablePublicApi"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Enable Public API Endpoints
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Allow mobile applications, citizen portals, and public displays
                to query public bin locations and waste collection schedules
                without administrative authentication.
              </p>
            </div>
            <Switch
              id="enablePublicApi"
              checked={settings.enablePublicApi}
              disabled={!isSuperAdmin}
              onCheckedChange={(checked) =>
                updateField("enablePublicApi", checked)
              }
              aria-label="Enable Public API Endpoints"
            />
          </div>

          {!settings.enablePublicApi && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div>
                <p className="font-semibold">Consequence Notice:</p>
                <p className="mt-0.5 text-amber-800 dark:text-amber-300">
                  Public API access is turned off. All external citizen and
                  municipal requests to public endpoints will immediately
                  receive HTTP 403 Forbidden.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. API Versioning & Compatibility Card */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-purple-100 dark:bg-purple-950/60 p-2 text-purple-600 dark:text-purple-400">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                API Compatibility & Header Enforcement
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Enforce version headers on incoming backend HTTP requests.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="apiVersionHeaderRequired"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Require &quot;x-api-version&quot; Header
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Enforce strict API versioning by requiring callers to specify an
                explicit{" "}
                <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                  x-api-version
                </code>{" "}
                header on all backend requests.
              </p>
            </div>
            <Switch
              id="apiVersionHeaderRequired"
              checked={settings.apiVersionHeaderRequired}
              disabled={!isSuperAdmin}
              onCheckedChange={(checked) =>
                updateField("apiVersionHeaderRequired", checked)
              }
              aria-label="Require x-api-version Header"
            />
          </div>

          {settings.apiVersionHeaderRequired && (
            <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
              <div>
                <p className="font-semibold">Versioning Active:</p>
                <p className="mt-0.5 text-blue-800 dark:text-blue-300">
                  Any API request lacking the{" "}
                  <code className="rounded bg-blue-100/80 px-1 py-0.5 text-xs text-blue-900 dark:bg-blue-900 dark:text-blue-100">
                    x-api-version
                  </code>{" "}
                  header will be rejected by the backend with HTTP 400.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
