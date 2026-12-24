import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAdmin } from "@/context/admin-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Shield, LayoutDashboard, Building2, MonitorSmartphone,
  HardDrive, Database, LogOut, RefreshCw, AlertTriangle,
  CheckCircle2, XCircle, Clock, Wifi, WifiOff, Activity,
  ChevronRight, Server, Users, ShoppingCart, Layers,
  TrendingUp, BarChart3, Archive, Package, FlaskConical,
  CreditCard, Ban, Hourglass, CheckCircle, ChevronDown,
  Rocket, Target, Mail, Zap, AlertCircle, Search, LogIn,
  ShieldCheck as ShieldRole,
  MessageSquare, Copy, Plug,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@shared/components/ui/card";
import { Badge } from "@shared/components/ui/badge";
import { Button } from "@shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@shared/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@shared/components/ui/tabs";
import { toast } from "sonner";
import { cn } from "@shared/lib/utils";
import { startImpersonation } from "@/lib/impersonation";

const API_BASE = (import.meta.env.VITE_ADMIN_API_URL || "/api").replace(/\/$/, "");

function adminFetch(path: string, token: string) {
  return fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then(async (r) => {
    if (!r.ok) throw new Error((await r.json()).error ?? r.statusText);
    return r.json();
  });
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "Never";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function StatusDot({ status }: { status: "online" | "stale" | "offline" | "healthy" | "warning" | "critical" }) {
  const colors = {
    online: "bg-emerald-500",
    healthy: "bg-emerald-500",
    stale: "bg-amber-400",
    warning: "bg-amber-400",
    offline: "bg-red-500",
    critical: "bg-red-500",
  };
  return (
    <span className={cn("inline-block w-2 h-2 rounded-full shrink-0", colors[status])} />
  );
}

function SubStatusBadge({ status, plan }: { status: string; plan?: string }) {
  const cfg: Record<string, { cls: string; icon: React.ReactNode; label: string }> = {
    trial:     { cls: "bg-blue-900/50 text-blue-300 border-blue-700",   icon: <FlaskConical className="w-3 h-3" />, label: "Trial" },
    active:    { cls: "bg-emerald-900/50 text-emerald-300 border-emerald-700", icon: <CheckCircle className="w-3 h-3" />, label: plan ?? "Active" },
    past_due:  { cls: "bg-amber-900/50 text-amber-300 border-amber-700", icon: <Hourglass className="w-3 h-3" />, label: "Past Due" },
    suspended: { cls: "bg-red-900/50 text-red-300 border-red-700",      icon: <Ban className="w-3 h-3" />, label: "Suspended" },
    cancelled: { cls: "bg-slate-800 text-slate-400 border-slate-600",   icon: <XCircle className="w-3 h-3" />, label: "Cancelled" },
  };
  const c = cfg[status] ?? cfg.trial;
  return (
    <span className={cn("inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs border font-medium", c.cls)}>
      {c.icon}{c.label}
    </span>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const cls = severity === "critical" ? "bg-red-900/50 text-red-300 border-red-700"
    : severity === "warning" ? "bg-amber-900/50 text-amber-300 border-amber-700"
    : "bg-blue-900/50 text-blue-300 border-blue-700";
  return (
    <span className={cn("inline-flex items-center px-1.5 py-0.5 rounded text-xs border font-medium", cls)}>
      {severity}
    </span>
  );
}

// ─── Growth Analytics ──────────────────────────────────────────────────────

const FUNNEL_LABELS: Record<string, string> = {
  workspace_created: "Signed Up",
  branch_created: "Branch Created",
  service_created: "Services Added",
  customer_created: "Customer Created",
  order_created: "First Order",
  payment_recorded: "Payment Recorded",
  order_completed: "Order Completed",
  worker_created: "Worker Added",
  first_return_login: "Return Login (7d+)",
};

const ACTIVATION_STATE_COLORS = {
  new: "text-slate-400 bg-slate-800 border-slate-700",
  onboarding: "text-amber-300 bg-amber-900/30 border-amber-700",
  activated: "text-emerald-300 bg-emerald-900/30 border-emerald-700",
};

function FunnelBar({ label, count, pct, dropOff, isFirst }: {
  label: string; count: number; pct: number; dropOff: number; isFirst: boolean;
}) {
  return (
    <div className="py-2.5">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-slate-300 text-sm font-medium">{label}</span>
        <div className="flex items-center gap-3">
          {!isFirst && dropOff > 0 && (
            <span className="text-red-400 text-xs">−{dropOff}% drop</span>
          )}
          <span className="text-white text-sm font-semibold tabular-nums">{count.toLocaleString()}</span>
        </div>
      </div>
      <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${Math.max(pct, pct > 0 ? 2 : 0)}%`,
            background: pct > 60 ? "#10b981" : pct > 30 ? "#f59e0b" : "#ef4444",
          }}
        />
      </div>
      <div className="text-slate-500 text-xs mt-1">{pct}% of signups</div>
    </div>
  );
}

const STUCK_STAGE_LABELS: Record<string, string> = {
  no_branch: "No branch created",
  no_services: "No services added",
  no_customer: "No customer created",
  no_order: "No order created",
  no_completion: "No completed order",
};

const NUDGE_TYPE_LABELS: Record<string, string> = {
  "24h": "24-hour",
  "48h": "48-hour",
  "7d": "7-day",
};

function GrowthTab({ token }: { token: string }) {
  const { data: funnel, isLoading: funnelLoading } = useQuery({
    queryKey: ["admin", "activation", "funnel"],
    queryFn: () => adminFetch("/admin/activation/funnel", token),
    refetchInterval: 120_000,
    staleTime: 60_000,
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ["admin", "activation", "metrics"],
    queryFn: () => adminFetch("/admin/activation/metrics", token),
    refetchInterval: 120_000,
    staleTime: 60_000,
  });

  const { data: health, isLoading: healthLoading } = useQuery({
    queryKey: ["admin", "activation", "health"],
    queryFn: () => adminFetch("/admin/activation/health", token),
    refetchInterval: 120_000,
    staleTime: 60_000,
  });

  const { data: scores, isLoading: scoresLoading } = useQuery({
    queryKey: ["admin", "activation", "scores"],
    queryFn: () => adminFetch("/admin/activation/scores", token),
    refetchInterval: 120_000,
    staleTime: 60_000,
  });

  const { data: nudges, isLoading: nudgesLoading } = useQuery({
    queryKey: ["admin", "activation", "nudges"],
    queryFn: () => adminFetch("/admin/activation/nudges", token),
    refetchInterval: 120_000,
    staleTime: 60_000,
  });

  const isLoading = funnelLoading || metricsLoading || healthLoading || scoresLoading;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-violet-900/50 border border-violet-700/40 flex items-center justify-center">
          <Rocket className="w-4 h-4 text-violet-400" />
        </div>
        <div>
          <h2 className="text-white font-semibold text-lg">Growth Analytics</h2>
          <p className="text-slate-500 text-sm">Activation funnel, scoring, and onboarding health</p>
        </div>
      </div>

      {/* ── Key Metrics ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Target className="w-4 h-4 text-emerald-400" />
              <span className="text-slate-400 text-xs">Activation Rate</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {metricsLoading ? "—" : `${metrics?.activationRate ?? 0}%`}
            </div>
            <div className="text-slate-500 text-xs mt-1">
              {metricsLoading ? "" : `${metrics?.activatedCount ?? 0} of ${metrics?.totalLaundries ?? 0} workspaces`}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Zap className="w-4 h-4 text-amber-400" />
              <span className="text-slate-400 text-xs">Avg. to First Order</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {metricsLoading ? "—" : metrics?.timeToFirstOrderHours != null
                ? `${metrics.timeToFirstOrderHours}h`
                : "N/A"}
            </div>
            <div className="text-slate-500 text-xs mt-1">from signup to order</div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="w-4 h-4 text-blue-400" />
              <span className="text-slate-400 text-xs">Avg. to Completed</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {metricsLoading ? "—" : metrics?.timeToFirstCompletedHours != null
                ? `${metrics.timeToFirstCompletedHours}h`
                : "N/A"}
            </div>
            <div className="text-slate-500 text-xs mt-1">from signup to completion</div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Mail className="w-4 h-4 text-violet-400" />
              <span className="text-slate-400 text-xs">Email Open Rate</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {metricsLoading ? "—" : `${metrics?.emailEngagement?.openRate ?? 0}%`}
            </div>
            <div className="text-slate-500 text-xs mt-1">
              {metricsLoading ? "" : `${metrics?.emailEngagement?.sent ?? 0} sent · ${metrics?.emailEngagement?.clicked ?? 0} clicked`}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Activation Funnel ── */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-slate-200 text-sm font-medium flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-violet-400" />
              Activation Funnel
              {funnel && <span className="text-slate-500 font-normal">({funnel.total} total signups)</span>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {funnelLoading ? (
              <div className="text-slate-500 text-sm py-8 text-center">Loading…</div>
            ) : funnel?.funnel?.length ? (
              <div className="divide-y divide-slate-800/60">
                {funnel.funnel.map((step: any, idx: number) => (
                  <FunnelBar
                    key={step.step}
                    label={FUNNEL_LABELS[step.step] ?? step.step}
                    count={step.count}
                    pct={step.pct}
                    dropOff={step.dropOff}
                    isFirst={idx === 0}
                  />
                ))}
              </div>
            ) : (
              <div className="text-slate-500 text-sm py-8 text-center">No activation data yet</div>
            )}
          </CardContent>
        </Card>

        {/* ── Activation Score Distribution ── */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-slate-200 text-sm font-medium flex items-center gap-2">
              <Target className="w-4 h-4 text-violet-400" />
              Workspace Scores
              <span className="text-slate-500 font-normal text-xs">(most recent 100)</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {scoresLoading ? (
              <div className="text-slate-500 text-sm py-8 text-center">Loading…</div>
            ) : scores?.length ? (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {scores.map((ws: any) => (
                  <div key={ws.id} className="flex items-center gap-3 py-2 border-b border-slate-800/60">
                    <div className="flex-1 min-w-0">
                      <div className="text-slate-200 text-sm font-medium truncate">{ws.businessName}</div>
                      <div className="text-slate-500 text-xs truncate">{ws.ownerEmail}</div>
                      {ws.stuck && (
                        <div className="flex items-center gap-1 mt-0.5">
                          <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />
                          <span className="text-amber-400 text-xs truncate">{ws.stuck}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-white text-sm font-bold">{ws.score}</div>
                        <div className="text-slate-500 text-xs">/ 100</div>
                      </div>
                      <span className={cn(
                        "px-1.5 py-0.5 rounded text-xs border font-medium capitalize",
                        ACTIVATION_STATE_COLORS[ws.state as keyof typeof ACTIVATION_STATE_COLORS] ?? ACTIVATION_STATE_COLORS.new
                      )}>
                        {ws.state}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-slate-500 text-sm py-8 text-center">No workspaces yet</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Last 7 Days Health ── */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader className="pb-2">
          <CardTitle className="text-slate-200 text-sm font-medium flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-violet-400" />
              Onboarding Health — Last 7 Days
            </span>
            {health?.summary && (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-emerald-400">{health.summary.activated} activated</span>
                <span className="text-amber-400">{health.summary.onboarding} onboarding</span>
                <span className="text-slate-400">{health.summary.nonActivated} new</span>
              </div>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {healthLoading ? (
            <div className="text-slate-500 text-sm py-8 text-center">Loading…</div>
          ) : health?.daily?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-left text-slate-500 font-medium pb-2 pr-4">Workspace</th>
                    <th className="text-left text-slate-500 font-medium pb-2 pr-4">Email</th>
                    <th className="text-right text-slate-500 font-medium pb-2 pr-4">Score</th>
                    <th className="text-left text-slate-500 font-medium pb-2 pr-4">State</th>
                    <th className="text-left text-slate-500 font-medium pb-2">Stuck At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {health.daily.map((row: any) => (
                    <tr key={row.id}>
                      <td className="py-2 pr-4 text-slate-200 font-medium max-w-36 truncate">{row.businessName}</td>
                      <td className="py-2 pr-4 text-slate-400 text-xs max-w-40 truncate">{row.ownerEmail}</td>
                      <td className="py-2 pr-4 text-right">
                        <span className="text-white font-semibold">{row.score}</span>
                        <span className="text-slate-500 text-xs">/100</span>
                      </td>
                      <td className="py-2 pr-4">
                        <span className={cn(
                          "px-1.5 py-0.5 rounded text-xs border font-medium capitalize",
                          ACTIVATION_STATE_COLORS[row.state as keyof typeof ACTIVATION_STATE_COLORS] ?? ACTIVATION_STATE_COLORS.new
                        )}>
                          {row.state}
                        </span>
                      </td>
                      <td className="py-2 text-xs text-amber-400 max-w-48">
                        {row.stuck ?? <span className="text-emerald-400">✓ Fully activated</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-slate-500 text-sm py-8 text-center">No new signups in the last 7 days</div>
          )}
        </CardContent>
      </Card>

      {/* ── Customer Success — Nudge Analytics ── */}
      <div className="flex items-center gap-3 pt-2">
        <div className="w-8 h-8 rounded-lg bg-emerald-900/50 border border-emerald-700/40 flex items-center justify-center">
          <Mail className="w-4 h-4 text-emerald-400" />
        </div>
        <div>
          <h2 className="text-white font-semibold text-lg">Customer Success — Email Nudges</h2>
          <p className="text-slate-500 text-sm">Automated stuck-user detection and rescue emails</p>
        </div>
      </div>

      {/* Nudge KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="text-slate-400 text-xs">Users Rescued</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {nudgesLoading ? "—" : nudges?.usersRescued ?? 0}
            </div>
            <div className="text-slate-500 text-xs mt-1">
              activated after a nudge
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Target className="w-4 h-4 text-blue-400" />
              <span className="text-slate-400 text-xs">Nudge Activation Rate</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {nudgesLoading ? "—" : `${nudges?.activationRateAfterNudge ?? 0}%`}
            </div>
            <div className="text-slate-500 text-xs mt-1">
              {nudgesLoading ? "" : `${nudges?.laundiesNudged ?? 0} workspaces nudged`}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Mail className="w-4 h-4 text-violet-400" />
              <span className="text-slate-400 text-xs">Email Open Rate</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {nudgesLoading ? "—" : `${nudges?.openRate ?? 0}%`}
            </div>
            <div className="text-slate-500 text-xs mt-1">
              {nudgesLoading ? "" : `${nudges?.totalSent ?? 0} nudges sent`}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Zap className="w-4 h-4 text-amber-400" />
              <span className="text-slate-400 text-xs">Click Rate</span>
            </div>
            <div className="text-2xl font-bold text-white">
              {nudgesLoading ? "—" : `${nudges?.clickRate ?? 0}%`}
            </div>
            <div className="text-slate-500 text-xs mt-1">
              {nudgesLoading ? "" : nudges?.mostCommonStuckStage
                ? `Top stuck: ${STUCK_STAGE_LABELS[nudges.mostCommonStuckStage] ?? nudges.mostCommonStuckStage}`
                : "No stuck users yet"}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Nudge Breakdown by Stage */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-slate-200 text-sm font-medium flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              Stuck Stage Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            {nudgesLoading ? (
              <div className="text-slate-500 text-sm py-8 text-center">Loading…</div>
            ) : nudges?.stageBreakdown?.length ? (
              <div className="space-y-3">
                {nudges.stageBreakdown.map((s: any) => (
                  <div key={s.stuckStage} className="flex items-center justify-between py-1.5 border-b border-slate-800/60">
                    <span className="text-slate-300 text-sm">{STUCK_STAGE_LABELS[s.stuckStage] ?? s.stuckStage}</span>
                    <span className="text-white font-semibold text-sm tabular-nums">{s.count} users</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-slate-500 text-sm py-8 text-center">No nudges sent yet — engine runs hourly after 24h</div>
            )}
          </CardContent>
        </Card>

        {/* Nudge Type Performance */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-slate-200 text-sm font-medium flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Nudge Sequence Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            {nudgesLoading ? (
              <div className="text-slate-500 text-sm py-8 text-center">Loading…</div>
            ) : nudges?.byType?.length ? (
              <div className="space-y-3">
                {nudges.byType.map((t: any) => (
                  <div key={t.nudgeType} className="flex items-center justify-between py-1.5 border-b border-slate-800/60">
                    <span className="text-slate-300 text-sm">{NUDGE_TYPE_LABELS[t.nudgeType] ?? t.nudgeType} nudge</span>
                    <div className="flex items-center gap-4 text-sm tabular-nums">
                      <span className="text-slate-400">{t.sent} sent</span>
                      <span className="text-emerald-400 font-semibold">{t.rescued} rescued</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-slate-500 text-sm py-8 text-center">No data yet</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Nudges Log */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader className="pb-2">
          <CardTitle className="text-slate-200 text-sm font-medium flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            Recent Nudge Log
            {nudges?.totalSent > 0 && (
              <span className="text-slate-500 font-normal text-xs">(last 20 of {nudges.totalSent})</span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {nudgesLoading ? (
            <div className="text-slate-500 text-sm py-8 text-center">Loading…</div>
          ) : nudges?.recentNudges?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-left text-slate-500 font-medium pb-2 pr-4">Workspace</th>
                    <th className="text-left text-slate-500 font-medium pb-2 pr-4">Stage</th>
                    <th className="text-left text-slate-500 font-medium pb-2 pr-4">Type</th>
                    <th className="text-center text-slate-500 font-medium pb-2 pr-2">Opened</th>
                    <th className="text-center text-slate-500 font-medium pb-2 pr-2">Clicked</th>
                    <th className="text-center text-slate-500 font-medium pb-2">Rescued</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {nudges.recentNudges.map((n: any) => (
                    <tr key={n.id}>
                      <td className="py-2 pr-4">
                        <div className="text-slate-200 text-sm font-medium truncate max-w-32">{n.businessName}</div>
                        <div className="text-slate-500 text-xs truncate max-w-32">{n.ownerEmail}</div>
                      </td>
                      <td className="py-2 pr-4 text-xs text-amber-300">{STUCK_STAGE_LABELS[n.stuckStage] ?? n.stuckStage}</td>
                      <td className="py-2 pr-4 text-xs text-slate-400">{NUDGE_TYPE_LABELS[n.nudgeType] ?? n.nudgeType}</td>
                      <td className="py-2 pr-2 text-center">{n.openedAt ? <span className="text-emerald-400">✓</span> : <span className="text-slate-700">—</span>}</td>
                      <td className="py-2 pr-2 text-center">{n.clickedAt ? <span className="text-blue-400">✓</span> : <span className="text-slate-700">—</span>}</td>
                      <td className="py-2 text-center">{n.activatedAfter ? <span className="text-emerald-400 font-semibold">✓</span> : <span className="text-slate-700">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-slate-500 text-sm py-8 text-center">
              No nudges sent yet — the engine checks every hour and sends nudges after 24h of being stuck
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Platform Overview ─────────────────────────────────────────────────────

function OverviewTab({ token, onOpenAlerts }: { token: string; onOpenAlerts: () => void }) {
  const { data, isLoading, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => adminFetch("/admin/overview", token),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  if (isLoading) return <LoadingSpinner />;
  if (!data) return <ErrorState />;

  const d = data as any;
  const deviceStatus = d.devices.total
    ? Math.round((d.devices.online / d.devices.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Platform Overview</h2>
          <p className="text-slate-400 text-sm mt-0.5">
            Updated {timeAgo(new Date(dataUpdatedAt).toISOString())} · Auto-refreshes every 60s
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}
          className="border-slate-700 text-slate-300 hover:bg-slate-800">
          <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard icon={Building2} label="Total Tenants" value={d.tenants.total}
          sub={`${d.tenants.active} active`} color="violet" />
        <MetricCard icon={ShoppingCart} label="Orders This Week" value={d.orders.thisWeek.toLocaleString()}
          sub={`${d.orders.total.toLocaleString()} total`} color="blue" />
        <MetricCard icon={MonitorSmartphone} label="Active Devices" value={d.devices.online}
          sub={`${deviceStatus}% online rate`} color={deviceStatus >= 80 ? "green" : deviceStatus >= 50 ? "amber" : "red"} />
        <div
          role="button"
          tabIndex={0}
          aria-label={`Open ${d.alerts.open} platform alerts`}
          onClick={onOpenAlerts}
          onKeyDown={e => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpenAlerts();
            }
          }}
          className="rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          <MetricCard icon={AlertTriangle} label="Open Alerts" value={d.alerts.open}
            sub={`${d.alerts.critical} critical`} color={d.alerts.critical > 0 ? "red" : d.alerts.open > 0 ? "amber" : "green"} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-slate-200 text-sm font-semibold flex items-center gap-2">
              <Building2 className="w-4 h-4 text-violet-400" /> Tenant Health
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 space-y-2">
            <ProgressRow label="Active" value={d.tenants.active} total={d.tenants.total} color="emerald" />
            <ProgressRow label="Inactive" value={d.tenants.inactive} total={d.tenants.total} color="slate" />
            <div className="pt-1 border-t border-slate-800 flex justify-between text-xs text-slate-400">
              <span>{d.infrastructure.branches} branches</span>
              <span>{d.infrastructure.workers} workers</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-slate-200 text-sm font-semibold flex items-center gap-2">
              <MonitorSmartphone className="w-4 h-4 text-blue-400" /> Device Fleet
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 space-y-2">
            <ProgressRow label="Online (<30m)" value={d.devices.online} total={d.devices.total} color="emerald" />
            <ProgressRow label="Stale (30m–24h)" value={d.devices.stale} total={d.devices.total} color="amber" />
            <ProgressRow label="Offline (>24h)" value={d.devices.offline} total={d.devices.total} color="red" />
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-slate-200 text-sm font-semibold flex items-center gap-2">
              <Database className="w-4 h-4 text-teal-400" /> Database
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-sm">Total Size</span>
              <span className="text-white font-semibold text-sm">{d.database.sizeFormatted}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-sm">Alert Tenants</span>
              <span className={cn("font-semibold text-sm", d.alerts.affectedTenants > 0 ? "text-red-400" : "text-emerald-400")}>
                {d.alerts.affectedTenants} affected
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-sm">Critical Alerts</span>
              <SeverityBadge severity={d.alerts.critical > 0 ? "critical" : "info"} />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function AlertsTab({ token, laundryId, severity }: {
  token: string;
  laundryId: number | null;
  severity?: "critical";
}) {
  const [status, setStatus] = useState<"open" | "acknowledged" | "resolved" | "all">("open");
  const params = new URLSearchParams({ status });
  if (laundryId) params.set("laundryId", String(laundryId));
  if (severity) params.set("severity", severity);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "alerts", status, laundryId, severity],
    queryFn: () => adminFetch(`/admin/alerts?${params.toString()}`, token),
    staleTime: 30_000,
  });

  const alerts = data?.alerts ?? [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-red-900/30 border border-red-800/40 flex items-center justify-center">
            <AlertTriangle className="w-4 h-4 text-red-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Platform Alerts</h2>
            <p className="text-slate-400 text-sm">
              {laundryId ? "Showing alerts for the selected tenant" : "Messages requiring platform attention"}
              {severity ? " · Critical only" : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={status}
            onChange={e => setStatus(e.target.value as typeof status)}
            className="bg-slate-900 border border-slate-700 text-slate-300 text-sm rounded-md px-3 py-2 focus:outline-none focus:border-violet-600"
            aria-label="Filter alerts by status"
          >
            <option value="open">Open</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
            <option value="all">All statuses</option>
          </select>
          <Button variant="outline" size="sm" onClick={() => refetch()}
            className="border-slate-700 text-slate-300 hover:bg-slate-800">
            <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
          </Button>
        </div>
      </div>

      {isLoading ? <LoadingSpinner /> : isError ? <ErrorState /> : alerts.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-5 py-12 text-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
          <p className="text-slate-300 font-medium">No matching alerts</p>
          <p className="text-slate-500 text-sm mt-1">Try another status filter or return to the overview.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data?.truncated && (
            <p className="text-amber-300 text-xs">Showing the newest 200 alerts. Narrow the list to see older messages.</p>
          )}
          {alerts.map((alert: any) => (
            <Card key={alert.id} className="bg-slate-900 border-slate-800">
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1.5">
                      <h3 className="text-white font-semibold">{alert.title}</h3>
                      <SeverityBadge severity={alert.severity} />
                      <Badge className="bg-slate-800 text-slate-300 border-slate-700">{alert.status}</Badge>
                    </div>
                    <p className="text-slate-300 text-sm whitespace-pre-wrap break-words">{alert.message}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-xs text-slate-500">
                      <span className="text-slate-400">{alert.businessName ?? "Unknown tenant"}</span>
                      {alert.ownerEmail && <span>{alert.ownerEmail}</span>}
                      <span>{alert.category}</span>
                      <span>{new Date(alert.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function TenantAlertsDialog({ token, tenant, filter, onClose }: {
  token: string;
  tenant: any;
  filter: "open" | "critical";
  onClose: () => void;
}) {
  const severityParam = filter === "critical" ? "&severity=critical" : "";
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin", "tenant-alerts", tenant.id, filter],
    queryFn: () => adminFetch(
      `/admin/alerts?status=open&laundryId=${tenant.id}${severityParam}`,
      token
    ),
    staleTime: 30_000,
  });
  const alerts = data?.alerts ?? [];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-slate-950 border-slate-800 text-white">
        <DialogHeader>
          <DialogTitle>
            {filter === "critical" ? "Critical alerts" : "Open alerts"} · {tenant.businessName}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Alerts for {tenant.businessName} ({tenant.ownerEmail}) only.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <LoadingSpinner />
        ) : isError ? (
          <ErrorState />
        ) : alerts.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-8 text-center">
            <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
            <p className="text-sm text-slate-300">No matching alerts for this tenant.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alert: any) => (
              <div key={alert.id} className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-3">
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <h3 className="font-semibold text-white">{alert.title}</h3>
                  <SeverityBadge severity={alert.severity} />
                  <Badge className="bg-slate-800 text-slate-300 border-slate-700">{alert.status}</Badge>
                </div>
                <p className="text-sm text-slate-300 whitespace-pre-wrap break-words">{alert.message}</p>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>{alert.category}</span>
                  <span>{new Date(alert.createdAt).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Tenant Health ─────────────────────────────────────────────────────────

type TenantSort = "default" | "utilization" | "critical" | "plan";

function UsageBarMini({ pct, warnLevel }: { pct: number; warnLevel?: string }) {
  const barColor =
    warnLevel === "critical_100" ? "bg-red-500" :
    pct >= 85 ? "bg-amber-400" :
    pct >= 70 ? "bg-amber-300" :
    "bg-emerald-500";
  return (
    <div className="h-1 bg-slate-800 rounded-full overflow-hidden w-16">
      <div className={cn("h-full rounded-full", barColor)} style={{ width: `${Math.min(100, pct)}%` }} />
    </div>
  );
}

function TenantUsageRow({ usage }: { usage: any }) {
  if (!usage) return null;
  const { percentages } = usage;
  const highest = Math.max(percentages.orders, percentages.workers, percentages.branches, percentages.storage);
  const highestColor = highest >= 100 ? "text-red-400" : highest >= 85 ? "text-amber-400" : highest >= 70 ? "text-amber-300" : "text-slate-500";
  return (
    <div className="flex items-center gap-3 mt-2 pt-2 border-t border-slate-800/60">
      <span className="text-xs text-slate-500 shrink-0">Usage:</span>
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <div className="flex flex-col gap-0.5 items-start">
          <span className="text-xs text-slate-500">Ord</span>
          <UsageBarMini pct={percentages.orders} />
        </div>
        <div className="flex flex-col gap-0.5 items-start">
          <span className="text-xs text-slate-500">Wrk</span>
          <UsageBarMini pct={percentages.workers} />
        </div>
        <div className="flex flex-col gap-0.5 items-start">
          <span className="text-xs text-slate-500">Br</span>
          <UsageBarMini pct={percentages.branches} />
        </div>
        <div className="flex flex-col gap-0.5 items-start">
          <span className="text-xs text-slate-500">Str</span>
          <UsageBarMini pct={percentages.storage} />
        </div>
      </div>
      <span className={cn("text-xs font-medium shrink-0", highestColor)}>
        {highest > 0 ? `${Math.max(percentages.orders, percentages.workers, percentages.branches, percentages.storage)}% peak` : "< 70%"}
      </span>
    </div>
  );
}

function TenantSubscriptionActions({ token, tenant, onUpdated }: {
  token: string;
  tenant: any;
  onUpdated: (updatedTenant: any) => void;
}) {
  const queryClient = useQueryClient();
  const [targetPlan, setTargetPlan] = useState<string>(tenant.subscriptionTier);
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "annual">("monthly");
  const [reference, setReference] = useState("");

  const { data: pricingData, isLoading: pricingLoading, error: pricingError } = useQuery({
    queryKey: ["admin", "subscription-plans"],
    queryFn: () => adminFetch("/admin/subscriptions/plans", token),
    staleTime: 30 * 60_000,
  });

  const plans = pricingData?.plans ?? [];
  const currentPlan = plans.find((plan: any) => plan.tier === tenant.subscriptionTier);
  const selectedPlan = plans.find((plan: any) => plan.tier === targetPlan);
  const isPlanChange = targetPlan !== tenant.subscriptionTier;
  const planRank: Record<string, number> = { free: 0, starter: 1, pro: 2, business: 3 };
  const isUpgrade = (planRank[targetPlan] ?? -1) > (planRank[tenant.subscriptionTier] ?? 0);
  const isDateExpired = Boolean(tenant.subscriptionRenewsAt && new Date(tenant.subscriptionRenewsAt).getTime() < Date.now());
  const isPastDue = ["past_due", "suspended", "cancelled"].includes(tenant.subscriptionStatus);
  const isExpired = isDateExpired || isPastDue;
  const amount = selectedPlan
    ? billingPeriod === "annual" ? selectedPlan.price.annual : selectedPlan.price.monthly
    : 0;
  const actionLabel = isPlanChange
    ? `Record payment & ${isUpgrade ? "upgrade" : "downgrade"}`
    : targetPlan === "free" ? "Choose a paid plan" : "Record payment & renew";

  const paymentMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`${API_BASE}/admin/subscriptions/record-manual-payment`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          laundryId: tenant.id,
          plan: targetPlan,
          billingPeriod,
          reference: reference.trim() || undefined,
        }),
      });
      const result = await response.json().catch(() => ({ error: response.statusText }));
      if (!response.ok) throw new Error(result.error ?? "Failed to update subscription");
      return result;
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "tenants"] });
      onUpdated(result.tenant);
      setReference("");
      toast.success(`${result.message} — renewal date ${new Date(result.tenant.subscriptionRenewsAt).toLocaleDateString()}`);
    },
    onError: (error: Error) => toast.error(error.message || "Could not save subscription payment"),
  });

  return (
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader className="px-5 pt-4 pb-2">
          <CardTitle className="text-slate-200 text-sm font-semibold">Manual Billing</CardTitle>
          <p className="text-slate-500 text-xs">
            Record an externally received payment to change or renew this tenant’s plan.
          </p>
        </CardHeader>
        <CardContent className="px-5 pb-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="text-xs text-slate-400">Plan</span>
              <select
                value={targetPlan}
                onChange={event => setTargetPlan(event.target.value)}
                disabled={pricingLoading}
                className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-violet-500"
              >
                {currentPlan ? (
                  <option value={tenant.subscriptionTier}>{currentPlan.displayName} (current)</option>
                ) : (
                  <option value={tenant.subscriptionTier}>{tenant.planDisplayName ?? tenant.subscriptionTier} (current)</option>
                )}
                {plans.filter((plan: any) => plan.tier !== tenant.subscriptionTier).map((plan: any) => (
                  <option key={plan.tier} value={plan.tier}>{plan.displayName}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-slate-400">Billing period</span>
              <select
                value={billingPeriod}
                onChange={event => setBillingPeriod(event.target.value as "monthly" | "annual")}
                className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-violet-500"
              >
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5">
            <div>
              <p className="text-xs text-slate-500">
                {isPlanChange ? `${currentPlan?.displayName ?? tenant.subscriptionTier} → ${selectedPlan?.displayName ?? targetPlan}` : "Current plan renewal"}
              </p>
              <p className="text-white font-semibold">
                {selectedPlan ? `₦${amount.toLocaleString("en-NG")}` : "Select a paid plan"}
                {selectedPlan && <span className="text-xs text-slate-500 font-normal"> / {billingPeriod === "annual" ? "year" : "month"}</span>}
              </p>
            </div>
            <span className={cn("text-xs font-medium", isExpired ? "text-amber-300" : "text-slate-400")}>
              {tenant.subscriptionRenewsAt
                ? `${isDateExpired ? "Expired" : isPastDue ? "Past due" : "Renews"} ${new Date(tenant.subscriptionRenewsAt).toLocaleDateString()}`
                : "No renewal date set"}
            </span>
          </div>

          {!tenant.isActive && (
            <p className="text-xs text-amber-300">
              This tenant is separately banned; recording payment will not unban the workspace.
            </p>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs text-slate-400">Payment reference (optional)</span>
            <input
              value={reference}
              onChange={event => setReference(event.target.value)}
              maxLength={120}
              placeholder="Bank transfer or receipt reference"
              className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-violet-500"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              {pricingError
                ? "Plan prices could not be loaded. Refresh the page and try again."
                : !pricingLoading && !selectedPlan && targetPlan !== "free"
                ? "The selected plan price is unavailable."
                : "Clicking records the manual payment and applies the plan immediately."}
            </p>
            <Button
              type="button"
              size="sm"
              disabled={!selectedPlan || targetPlan === "free" || paymentMutation.isPending}
              onClick={() => paymentMutation.mutate()}
              className={cn(
                "min-w-40 font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none",
                isExpired
                  ? "bg-amber-600 hover:bg-amber-500"
                  : "bg-violet-600 hover:bg-violet-500"
              )}
            >
              {paymentMutation.isPending ? "Recording payment…" : actionLabel}
            </Button>
          </div>
        </CardContent>
      </Card>
  );
}

function TenantsTab({ token, canManageTenants, onOpenAlerts }: {
  token: string;
  canManageTenants: boolean;
  onOpenAlerts: (laundryId: number, severity?: "critical") => void;
}) {
  const [selected, setSelected] = useState<any | null>(null);
  const [sort, setSort] = useState<TenantSort>("default");
  const [search, setSearch] = useState("");
  const [loginAsLoading, setLoginAsLoading] = useState(false);
  const [activeStatusLoading, setActiveStatusLoading] = useState(false);
  const [tenantAlertFilter, setTenantAlertFilter] = useState<"open" | "critical" | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin", "tenants", search],
    queryFn: () => adminFetch(`/admin/tenants${search ? `?search=${encodeURIComponent(search)}` : ""}`, token),
    staleTime: 30_000,
  });

  async function handleLoginAs(tenant: any) {
    if (!window.confirm(`You are about to impersonate "${tenant.businessName}". This action is fully audited. Continue?`)) return;
    setLoginAsLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/admin/tenants/${tenant.id}/impersonate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error((await resp.json()).error ?? "Failed");
      const { impersonationToken, businessName } = await resp.json();
      toast.success(`Entering ${businessName}'s workspace…`);
      setTimeout(() => {
        try {
          startImpersonation(impersonationToken);
        } catch (err: any) {
          toast.error(err.message ?? "Could not open the tenant workspace.");
        }
      }, 600);
    } catch (err: any) {
      toast.error(err.message ?? "Impersonation failed");
    } finally {
      setLoginAsLoading(false);
    }
  }

  async function handleActiveStatusChange(tenant: any) {
    const isActive = !tenant.isActive;
    const action = isActive ? "unban" : "ban";
    if (!window.confirm(`Are you sure you want to ${action} "${tenant.businessName}"? ${isActive ? "This restores workspace access." : "This immediately blocks owner access."}`)) return;
    setActiveStatusLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/admin/tenants/${tenant.id}/active`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ isActive }),
      });
      const result = await resp.json();
      if (!resp.ok) throw new Error(result.error ?? "Failed to update workspace access");
      setSelected({ ...tenant, isActive: result.tenant.isActive });
      await refetch();
      toast.success(isActive ? "Workspace access restored" : "Workspace banned");
    } catch (err: any) {
      toast.error(err.message ?? "Could not update workspace access");
    } finally {
      setActiveStatusLoading(false);
    }
  }

  if (isLoading) return <LoadingSpinner />;
  if (!data) return <ErrorState />;

  const rawTenants = (data as any).tenants ?? [];

  const sortedTenants = [...rawTenants].sort((a: any, b: any) => {
    if (sort === "utilization") {
      return (b.usage?.highestPct ?? 0) - (a.usage?.highestPct ?? 0);
    }
    if (sort === "critical") {
      const aScore = (b.stats?.criticalAlerts ?? 0) * 10 + (b.stats?.openAlerts ?? 0) + (b.usage?.highestPct ?? 0) / 100;
      const bScore = (a.stats?.criticalAlerts ?? 0) * 10 + (a.stats?.openAlerts ?? 0) + (a.usage?.highestPct ?? 0) / 100;
      return aScore - bScore;
    }
    if (sort === "plan") {
      const planOrder: Record<string, number> = { business: 0, pro: 1, starter: 2, free: 3 };
      return (planOrder[a.subscriptionTier] ?? 4) - (planOrder[b.subscriptionTier] ?? 4);
    }
    return 0;
  });

  const atLimitCount = rawTenants.filter((t: any) => (t.usage?.highestPct ?? 0) >= 100).length;
  const nearLimitCount = rawTenants.filter((t: any) => { const p = t.usage?.highestPct ?? 0; return p >= 85 && p < 100; }).length;

  if (selected) {
    const t = selected;
    return (
      <div className="space-y-4">
        <button onClick={() => setSelected(null)}
          className="flex items-center gap-1 text-slate-400 hover:text-white text-sm transition-colors">
          ← Back to all tenants
        </button>
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-bold text-white">{t.businessName}</h2>
            <p className="text-slate-400 text-sm">{t.ownerEmail}</p>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <Button
              size="sm"
              variant="outline"
              disabled={loginAsLoading || !t.isActive}
              onClick={() => handleLoginAs(t)}
              className="border-amber-700/50 text-amber-300 hover:bg-amber-900/30 hover:border-amber-600 text-xs"
            >
              <LogIn className="w-3.5 h-3.5 mr-1.5" />
              {loginAsLoading ? "Opening…" : t.isActive ? "Login as Customer" : "Tenant is banned"}
            </Button>
            {canManageTenants && (
              <Button
                size="sm"
                variant="outline"
                disabled={activeStatusLoading}
                onClick={() => handleActiveStatusChange(t)}
                className={t.isActive
                  ? "border-red-700/50 text-red-300 hover:bg-red-900/30 hover:border-red-600 text-xs"
                  : "border-emerald-700/50 text-emerald-300 hover:bg-emerald-900/30 hover:border-emerald-600 text-xs"}
              >
                {t.isActive ? <Ban className="w-3.5 h-3.5 mr-1.5" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />}
                {activeStatusLoading ? "Updating…" : t.isActive ? "Ban Workspace" : "Unban Workspace"}
              </Button>
            )}
            <Badge className={t.isActive ? "bg-emerald-900/50 text-emerald-300 border-emerald-700" : "bg-red-900/50 text-red-300 border-red-700"}>
              {t.isActive ? "Active" : "Inactive"}
            </Badge>
            <Badge className="bg-slate-800 text-slate-300 border-slate-700">{t.planDisplayName ?? t.subscriptionTier}</Badge>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MiniStat label="Orders (7d)" value={t.stats.orders7d} />
          <MiniStat label="Orders (Total)" value={t.stats.ordersTotal} />
          <MiniStat label="Branches" value={t.stats.branches} />
          <MiniStat label="Workers" value={t.stats.workers} />
          <MiniStat label="Devices" value={t.stats.devices} />
          <MiniStat label="Online" value={t.stats.onlineDevices} />
          <MiniStat label="Open Alerts" value={t.stats.openAlerts} highlight={t.stats.openAlerts > 0}
            onClick={() => setTenantAlertFilter("open")} />
          <MiniStat label="Critical" value={t.stats.criticalAlerts} highlight={t.stats.criticalAlerts > 0}
            onClick={() => setTenantAlertFilter("critical")} />
        </div>

        {t.usage && (
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader className="px-5 pt-4 pb-2">
              <CardTitle className="text-slate-200 text-sm font-semibold">Plan Usage</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-4 space-y-3">
              {([
                { label: "Monthly Orders", used: t.stats.monthlyOrders, limit: t.usage.limits.maxOrdersPerMonth, pct: t.usage.percentages.orders },
                { label: "Active Workers", used: t.stats.workers, limit: t.usage.limits.maxWorkers, pct: t.usage.percentages.workers },
                { label: "Branches", used: t.stats.branches, limit: t.usage.limits.maxBranches, pct: t.usage.percentages.branches },
                { label: "Storage (est.)", used: `${t.stats.storageUsedMb} MB`, limit: t.usage.limits.maxStorageMb, pct: t.usage.percentages.storage },
              ] as Array<{ label: string; used: any; limit: number; pct: number }>).map(row => {
                const unlimited = !isFinite(row.limit);
                const barColor = row.pct >= 100 ? "bg-red-500" : row.pct >= 85 ? "bg-amber-400" : "bg-emerald-500";
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">{row.label}</span>
                      <span className={cn("font-medium", row.pct >= 100 ? "text-red-400" : row.pct >= 85 ? "text-amber-400" : "text-slate-300")}>
                        {unlimited ? `${row.used} / ∞` : `${row.used} / ${row.limit} (${row.pct}%)`}
                      </span>
                    </div>
                    {!unlimited && (
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div className={cn("h-full rounded-full", barColor)} style={{ width: `${Math.min(100, row.pct)}%` }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="px-5 py-4 space-y-2">
            <div className="flex justify-between text-sm items-center">
              <span className="text-slate-400">Subscription</span>
              <SubStatusBadge status={t.subscriptionStatus ?? "trial"} plan={t.subscriptionTier} />
            </div>
            {t.trialEndsAt && (
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Trial Ends</span>
                <span className="text-white">{new Date(t.trialEndsAt).toLocaleDateString()}</span>
              </div>
            )}
            {t.convertedAt && (
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Converted</span>
                <span className="text-emerald-400">{new Date(t.convertedAt).toLocaleDateString()}</span>
              </div>
            )}
            {t.subscriptionRenewsAt && (
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Renews</span>
                <span className="text-white">{new Date(t.subscriptionRenewsAt).toLocaleDateString()}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Last Snapshot</span>
              <span className={cn("font-medium", t.stats.lastSnapshotAt ? "text-white" : "text-red-400")}>
                {t.stats.lastSnapshotAt ? timeAgo(t.stats.lastSnapshotAt) : "Never"}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Registered</span>
              <span className="text-white">{new Date(t.createdAt).toLocaleDateString()}</span>
            </div>
          </CardContent>
        </Card>

        {canManageTenants && (
          <TenantSubscriptionActions
            key={t.id}
            token={token}
            tenant={t}
            onUpdated={(updatedTenant) => {
              setSelected({ ...t, ...updatedTenant });
              void refetch();
            }}
          />
        )}

        {tenantAlertFilter && (
          <TenantAlertsDialog
            token={token}
            tenant={t}
            filter={tenantAlertFilter}
            onClose={() => setTenantAlertFilter(null)}
          />
        )}

      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-bold text-white">
          Tenant Health <span className="text-slate-500 font-normal text-sm ml-1">({rawTenants.length})</span>
        </h2>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
            <input
              type="text"
              placeholder="Search name or email…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-300 text-xs rounded pl-7 pr-3 py-1.5 focus:outline-none focus:border-violet-600 w-44"
            />
          </div>
          <select
            value={sort}
            onChange={e => setSort(e.target.value as TenantSort)}
            className="bg-slate-900 border border-slate-700 text-slate-300 text-xs rounded px-2 py-1.5 focus:outline-none focus:border-violet-600"
          >
            <option value="default">Sort: Recent</option>
            <option value="utilization">Sort: Highest Usage</option>
            <option value="critical">Sort: Most Alerts</option>
            <option value="plan">Sort: Plan Tier</option>
          </select>
          <Button variant="outline" size="sm" onClick={() => refetch()}
            className="border-slate-700 text-slate-300 hover:bg-slate-800">
            <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
          </Button>
        </div>
      </div>

      {(atLimitCount > 0 || nearLimitCount > 0) && (
        <div className="flex gap-3 flex-wrap">
          {atLimitCount > 0 && (
            <div className="flex items-center gap-1.5 text-xs bg-red-950/20 border border-red-800/30 rounded-lg px-3 py-1.5 text-red-300">
              <AlertTriangle className="w-3.5 h-3.5" />
              {atLimitCount} tenant{atLimitCount > 1 ? "s" : ""} at plan limit — new resource creation blocked
            </div>
          )}
          {nearLimitCount > 0 && (
            <div className="flex items-center gap-1.5 text-xs bg-amber-950/20 border border-amber-800/30 rounded-lg px-3 py-1.5 text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5" />
              {nearLimitCount} tenant{nearLimitCount > 1 ? "s" : ""} approaching limits (≥85%)
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        {sortedTenants.map((t: any) => (
          <div key={t.id}
            role="button"
            tabIndex={0}
            onClick={() => setSelected(t)}
            onKeyDown={e => {
              if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                e.preventDefault();
                setSelected(t);
              }
            }}
            className={cn("w-full text-left bg-slate-900 border rounded-lg px-4 py-3 hover:border-slate-600 hover:bg-slate-800/70 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500",
              (t.usage?.highestPct ?? 0) >= 100 ? "border-red-800/50" :
              (t.usage?.highestPct ?? 0) >= 85 ? "border-amber-800/40" :
              "border-slate-800"
            )}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className={cn("w-2 h-2 rounded-full shrink-0",
                  t.stats?.criticalAlerts > 0 ? "bg-red-500" :
                  (t.usage?.highestPct ?? 0) >= 100 ? "bg-red-500" :
                  t.stats?.openAlerts > 0 ? "bg-amber-400" :
                  (t.usage?.highestPct ?? 0) >= 85 ? "bg-amber-400" :
                  t.isActive ? "bg-emerald-500" : "bg-slate-500"
                )} />
                <div className="min-w-0">
                  <div className="text-white font-medium text-sm truncate">{t.businessName}</div>
                  <div className="text-slate-400 text-xs truncate">{t.ownerEmail}</div>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden sm:flex gap-3 text-xs text-slate-400">
                  <span>{t.stats?.orders7d ?? 0} orders/7d</span>
                  {t.stats?.openAlerts > 0 && (
                    <button type="button"
                      onClick={e => {
                        e.stopPropagation();
                        onOpenAlerts(t.id);
                      }}
                      className={cn("underline underline-offset-2 hover:text-white", t.stats.criticalAlerts > 0 ? "text-red-400" : "text-amber-400")}>
                      {t.stats.openAlerts} alerts
                    </button>
                  )}
                </div>
                <SubStatusBadge status={t.subscriptionStatus ?? "trial"} plan={t.subscriptionTier} />
                <ChevronRight className="w-4 h-4 text-slate-600" />
              </div>
            </div>
            {t.usage && <TenantUsageRow usage={t.usage} />}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Device Fleet ──────────────────────────────────────────────────────────

function DevicesTab({ token }: { token: string }) {
  const [filter, setFilter] = useState<"all" | "online" | "stale" | "offline">("all");
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin", "devices"],
    queryFn: () => adminFetch("/admin/devices", token),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

  if (isLoading) return <LoadingSpinner />;
  if (!data) return <ErrorState />;

  const { devices, summary } = data as any;
  const filtered = filter === "all" ? devices : devices.filter((d: any) => d.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-bold text-white">Device Fleet</h2>
        <Button variant="outline" size="sm" onClick={() => refetch()}
          className="border-slate-700 text-slate-300 hover:bg-slate-800">
          <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button onClick={() => setFilter("all")}
          className={cn("bg-slate-900 border rounded-lg px-4 py-3 text-center transition-all",
            filter === "all" ? "border-violet-600 bg-violet-950/30" : "border-slate-800 hover:border-slate-600")}>
          <div className="text-2xl font-bold text-white">{summary.total}</div>
          <div className="text-xs text-slate-400 mt-0.5">All Devices</div>
        </button>
        <button onClick={() => setFilter("online")}
          className={cn("bg-slate-900 border rounded-lg px-4 py-3 text-center transition-all",
            filter === "online" ? "border-emerald-600 bg-emerald-950/30" : "border-slate-800 hover:border-slate-600")}>
          <div className="text-2xl font-bold text-emerald-400">{summary.online}</div>
          <div className="text-xs text-slate-400 mt-0.5">Online</div>
        </button>
        <button onClick={() => setFilter("stale")}
          className={cn("bg-slate-900 border rounded-lg px-4 py-3 text-center transition-all",
            filter === "stale" ? "border-amber-600 bg-amber-950/30" : "border-slate-800 hover:border-slate-600")}>
          <div className="text-2xl font-bold text-amber-400">{summary.stale}</div>
          <div className="text-xs text-slate-400 mt-0.5">Stale</div>
        </button>
        <button onClick={() => setFilter("offline")}
          className={cn("bg-slate-900 border rounded-lg px-4 py-3 text-center transition-all",
            filter === "offline" ? "border-red-600 bg-red-950/30" : "border-slate-800 hover:border-slate-600")}>
          <div className="text-2xl font-bold text-red-400">{summary.offline}</div>
          <div className="text-xs text-slate-400 mt-0.5">Offline</div>
        </button>
      </div>

      {(summary.totalPending > 0 || summary.totalFailed > 0 || summary.totalConflicts > 0) && (
        <div className="flex gap-4 bg-amber-950/20 border border-amber-800/30 rounded-lg px-4 py-2.5 text-sm">
          {summary.totalPending > 0 && <span className="text-amber-300">⚡ {summary.totalPending.toLocaleString()} pending syncs</span>}
          {summary.totalFailed > 0 && <span className="text-red-300">✗ {summary.totalFailed} failed</span>}
          {summary.totalConflicts > 0 && <span className="text-orange-300">⚠ {summary.totalConflicts} conflicts</span>}
        </div>
      )}

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-slate-500">No {filter === "all" ? "" : filter} devices found</div>
        ) : filtered.map((d: any) => (
          <div key={d.id} className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <StatusDot status={d.status} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-white text-sm font-medium font-mono truncate">{d.deviceId}</span>
                    <Badge className={cn("text-xs shrink-0",
                      d.status === "online" ? "bg-emerald-900/40 text-emerald-400 border-emerald-800" :
                      d.status === "stale" ? "bg-amber-900/40 text-amber-400 border-amber-800" :
                      "bg-red-900/40 text-red-400 border-red-800"
                    )}>
                      {d.status}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 truncate">
                    {d.tenantName ?? `Tenant #${d.laundryId}`}
                    {d.branchName && <span className="text-slate-500"> · {d.branchName}</span>}
                    {d.workerName && <span className="text-slate-500"> · {d.workerName}</span>}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs text-slate-400">{timeAgo(d.lastSeenAt)}</div>
                {d.appVersion && <div className="text-xs text-slate-500 font-mono">{d.appVersion}</div>}
              </div>
            </div>
            {(d.pendingCount > 0 || d.failedCount > 0 || d.conflictCount > 0) && (
              <div className="flex gap-3 mt-2 pt-2 border-t border-slate-800/60 text-xs">
                {d.pendingCount > 0 && <span className="text-amber-400">{d.pendingCount} pending</span>}
                {d.failedCount > 0 && <span className="text-red-400">{d.failedCount} failed</span>}
                {d.conflictCount > 0 && <span className="text-orange-400">{d.conflictCount} conflicts</span>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Storage Health ────────────────────────────────────────────────────────

function StorageTab({ token }: { token: string }) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin", "storage"],
    queryFn: () => adminFetch("/admin/storage", token),
    staleTime: 120_000,
  });

  if (isLoading) return <LoadingSpinner />;
  if (!data) return <ErrorState />;

  const d = data as any;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Storage Health</h2>
        <Button variant="outline" size="sm" onClick={() => refetch()}
          className="border-slate-700 text-slate-300 hover:bg-slate-800">
          <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MetricCard icon={Database} label="DB Total Size" value={d.database.sizeFormatted} color="teal" />
        <MetricCard icon={ShoppingCart} label="Total Orders" value={d.exactCounts.orders.toLocaleString()} color="blue" />
        <MetricCard icon={Activity} label="Audit Log Rows" value={d.exactCounts.auditLog.toLocaleString()} color="violet" />
        <MetricCard icon={MonitorSmartphone} label="Devices" value={d.exactCounts.deviceHeartbeats.toLocaleString()} color="slate" />
      </div>

      <Card className="bg-slate-900 border-slate-800">
        <CardHeader className="px-5 pt-4 pb-2">
          <CardTitle className="text-slate-200 text-sm font-semibold">Table Sizes</CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-4">
          <div className="space-y-2">
            {d.tables.slice(0, 15).map((t: any) => (
              <div key={t.table} className="flex items-center gap-3">
                <span className="text-slate-300 text-sm font-mono w-48 truncate shrink-0">{t.table}</span>
                <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-violet-500 rounded-full"
                    style={{ width: `${Math.max(1, Math.min(100, (t.totalSizeBytes / d.database.sizeBytes) * 100 * 8))}%` }}
                  />
                </div>
                <span className="text-slate-400 text-xs text-right w-16 shrink-0">{t.totalSize}</span>
                <span className="text-slate-500 text-xs text-right w-20 shrink-0 hidden sm:block">
                  ~{Number(t.estimatedRows).toLocaleString()} rows
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div>
        <h3 className="text-white font-semibold mb-3 text-sm">Scale Projections</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {d.scaleProjections.map((p: any) => (
            <Card key={p.tenants} className="bg-slate-900 border-slate-800">
              <CardHeader className="px-5 pt-4 pb-2">
                <CardTitle className="text-slate-200 text-sm font-semibold">{p.tenants.toLocaleString()} Tenants</CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Monthly orders</span>
                  <span className="text-white">{p.monthlyOrders.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Monthly growth</span>
                  <span className="text-white">{p.monthlyGrowthEstimate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Yearly growth</span>
                  <span className="text-white">{p.yearlyGrowthEstimate}</span>
                </div>
                <div className="pt-2 border-t border-slate-800 text-xs text-slate-500">
                  Retention: {p.recommendedRetention}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Backup Health ─────────────────────────────────────────────────────────

function BackupsTab({ token }: { token: string }) {
  const [filter, setFilter] = useState<"all" | "healthy" | "warning" | "critical">("all");
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin", "backups"],
    queryFn: () => adminFetch("/admin/backups", token),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingSpinner />;
  if (!data) return <ErrorState />;

  const { summary, tenants } = data as any;
  const filtered = filter === "all" ? tenants : tenants.filter((t: any) => t.backupHealth === filter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Backup Health</h2>
        <Button variant="outline" size="sm" onClick={() => refetch()}
          className="border-slate-700 text-slate-300 hover:bg-slate-800">
          <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button onClick={() => setFilter("all")}
          className={cn("bg-slate-900 border rounded-lg px-4 py-3 text-center transition-all",
            filter === "all" ? "border-violet-600 bg-violet-950/30" : "border-slate-800 hover:border-slate-600")}>
          <div className="text-2xl font-bold text-white">{summary.total}</div>
          <div className="text-xs text-slate-400 mt-0.5">All Tenants</div>
        </button>
        <button onClick={() => setFilter("healthy")}
          className={cn("bg-slate-900 border rounded-lg px-4 py-3 text-center transition-all",
            filter === "healthy" ? "border-emerald-600 bg-emerald-950/30" : "border-slate-800 hover:border-slate-600")}>
          <div className="text-2xl font-bold text-emerald-400">{summary.healthy}</div>
          <div className="text-xs text-slate-400 mt-0.5">Healthy</div>
        </button>
        <button onClick={() => setFilter("warning")}
          className={cn("bg-slate-900 border rounded-lg px-4 py-3 text-center transition-all",
            filter === "warning" ? "border-amber-600 bg-amber-950/30" : "border-slate-800 hover:border-slate-600")}>
          <div className="text-2xl font-bold text-amber-400">{summary.warning}</div>
          <div className="text-xs text-slate-400 mt-0.5">Warning</div>
        </button>
        <button onClick={() => setFilter("critical")}
          className={cn("bg-slate-900 border rounded-lg px-4 py-3 text-center transition-all",
            filter === "critical" ? "border-red-600 bg-red-950/30" : "border-slate-800 hover:border-slate-600")}>
          <div className="text-2xl font-bold text-red-400">{summary.critical}</div>
          <div className="text-xs text-slate-400 mt-0.5">Critical</div>
        </button>
      </div>

      {summary.critical > 0 && (
        <div className="flex items-center gap-2 text-red-300 bg-red-950/20 border border-red-800/30 rounded-lg px-4 py-2.5 text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {summary.critical} tenant{summary.critical > 1 ? "s" : ""} have no recent schema snapshots — backup risk is elevated.
        </div>
      )}

      <div className="space-y-2">
        {filtered.map((t: any) => (
          <div key={t.laundryId} className={cn("bg-slate-900 border rounded-lg px-4 py-3",
            t.backupHealth === "critical" ? "border-red-800/50" :
            t.backupHealth === "warning" ? "border-amber-800/50" :
            "border-slate-800"
          )}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <StatusDot status={t.backupHealth as any} />
                <div className="min-w-0">
                  <div className="text-white text-sm font-medium truncate">{t.businessName}</div>
                  <div className="text-slate-400 text-xs">{t.ownerEmail}</div>
                </div>
              </div>
              <div className="text-right shrink-0 space-y-0.5">
                <div className={cn("text-sm font-medium",
                  t.backupHealth === "critical" ? "text-red-400" :
                  t.backupHealth === "warning" ? "text-amber-400" :
                  "text-emerald-400"
                )}>
                  {t.latestSnapshot ? timeAgo(t.latestSnapshot.createdAt) : "Never"}
                </div>
                <div className="text-xs text-slate-500">
                  {t.snapshotsLast7Days} snap{t.snapshotsLast7Days !== 1 ? "s" : ""}/7d
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Subscriptions Tab ─────────────────────────────────────────────────────

function SubscriptionsTab({ token }: { token: string }) {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin", "subscriptions"],
    queryFn: () => adminFetch("/admin/subscriptions/trial-candidates", token),
    staleTime: 60_000,
  });
  const [transitioning, setTransitioning] = useState<number | null>(null);

  if (isLoading) return <LoadingSpinner />;
  if (!data) return <ErrorState />;

  const d = data as any;

  async function transition(laundryId: number, newStatus: string, plan?: string) {
    setTransitioning(laundryId);
    try {
      const body: Record<string, string> = { laundryId: String(laundryId), newStatus };
      if (plan) body.plan = plan;
      await adminFetch("/admin/subscriptions/state-transitions", token);
      // POST manually
      const r = await fetch(`${API_BASE}/admin/subscriptions/state-transitions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? r.statusText);
      await refetch();
    } catch (e: any) {
      console.error(e);
    } finally {
      setTransitioning(null);
    }
  }

  const statColors: Record<string, string> = {
    trial: "text-blue-400",
    active: "text-emerald-400",
    past_due: "text-amber-400",
    suspended: "text-red-400",
    cancelled: "text-slate-500",
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Subscriptions</h2>
        <Button variant="outline" size="sm" onClick={() => refetch()}
          className="border-slate-700 text-slate-300 hover:bg-slate-800">
          <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
        </Button>
      </div>

      {d.summary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {Object.entries(d.summary as Record<string, number>).map(([k, v]) => (
            <div key={k} className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-3 text-center">
              <div className={cn("text-xl font-bold", statColors[k] ?? "text-white")}>{v}</div>
              <div className="text-xs text-slate-400 mt-0.5 capitalize">{k.replace("_", " ")}</div>
            </div>
          ))}
        </div>
      )}

      {d.trialCandidates?.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
            <FlaskConical className="w-4 h-4 text-blue-400" /> Trial Tenants ({d.trialCandidates.length})
          </h3>
          <div className="space-y-2">
            {d.trialCandidates.map((t: any) => {
              const daysLeft = t.trialEndsAt
                ? Math.ceil((new Date(t.trialEndsAt).getTime() - Date.now()) / 86400000)
                : null;
              return (
                <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-3">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="min-w-0">
                      <div className="text-white text-sm font-medium truncate">{t.businessName}</div>
                      <div className="text-slate-400 text-xs">{t.ownerEmail}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className={cn("text-xs font-medium", daysLeft != null && daysLeft <= 0 ? "text-red-400" : daysLeft != null && daysLeft <= 3 ? "text-amber-400" : "text-blue-400")}>
                        {daysLeft == null ? "—" : daysLeft <= 0 ? "Expired" : `${daysLeft}d left`}
                      </div>
                      <button
                        onClick={() => transition(t.id, "active", t.subscriptionTier)}
                        disabled={transitioning === t.id}
                        className="text-xs px-2 py-1 rounded bg-emerald-700/30 text-emerald-300 border border-emerald-700/50 hover:bg-emerald-700/50 transition-colors disabled:opacity-50"
                      >
                        {transitioning === t.id ? "…" : "Convert → Active"}
                      </button>
                      <button
                        onClick={() => transition(t.id, "cancelled")}
                        disabled={transitioning === t.id}
                        className="text-xs px-2 py-1 rounded bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700 transition-colors disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                  {t.trialEndsAt && (
                    <div className="text-xs text-slate-500 mt-1">
                      Trial ends {new Date(t.trialEndsAt).toLocaleDateString("en-NG", { month: "short", day: "numeric", year: "numeric" })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {d.allTenants && (
        <div>
          <h3 className="text-sm font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-slate-400" /> All Tenants
          </h3>
          <div className="space-y-2">
            {d.allTenants.map((t: any) => (
              <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="text-white text-sm font-medium truncate">{t.businessName}</div>
                  <div className="text-slate-400 text-xs">{t.ownerEmail}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <SubStatusBadge status={t.subscriptionStatus ?? "trial"} plan={t.subscriptionTier} />
                  {t.subscriptionRenewsAt && (
                    <span className="text-xs text-slate-500">
                      Renews {new Date(t.subscriptionRenewsAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Shared UI Helpers ─────────────────────────────────────────────────────

const colorMap = {
  violet: { bg: "bg-violet-950/40", icon: "text-violet-400", border: "border-violet-800/30" },
  blue: { bg: "bg-blue-950/40", icon: "text-blue-400", border: "border-blue-800/30" },
  green: { bg: "bg-emerald-950/40", icon: "text-emerald-400", border: "border-emerald-800/30" },
  amber: { bg: "bg-amber-950/40", icon: "text-amber-400", border: "border-amber-800/30" },
  red: { bg: "bg-red-950/40", icon: "text-red-400", border: "border-red-800/30" },
  teal: { bg: "bg-teal-950/40", icon: "text-teal-400", border: "border-teal-800/30" },
  slate: { bg: "bg-slate-800/60", icon: "text-slate-400", border: "border-slate-700/30" },
};

function MetricCard({ icon: Icon, label, value, sub, color = "slate" }: any) {
  const c = colorMap[color as keyof typeof colorMap] ?? colorMap.slate;
  return (
    <Card className={cn("border", c.bg, c.border)}>
      <CardContent className="px-4 py-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-slate-400 text-xs mb-1">{label}</div>
            <div className="text-2xl font-bold text-white">{value}</div>
            {sub && <div className="text-slate-500 text-xs mt-0.5">{sub}</div>}
          </div>
          <Icon className={cn("w-5 h-5 mt-0.5", c.icon)} />
        </div>
      </CardContent>
    </Card>
  );
}

function MiniStat({ label, value, highlight = false, onClick }: {
  label: string;
  value: any;
  highlight?: boolean;
  onClick?: () => void;
}) {
  const className = "bg-slate-900 border border-slate-800 rounded-lg px-3 py-3 text-center";
  const content = (
    <>
      <div className={cn("text-xl font-bold", highlight && value > 0 ? "text-red-400" : "text-white")}>{value}</div>
      <div className="text-xs text-slate-400 mt-0.5">{label}</div>
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick}
        className={cn(className, "hover:border-violet-600/60 hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500")}>
        {content}
      </button>
    );
  }
  return <div className={className}>{content}</div>;
}

function ProgressRow({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  const barColor = color === "emerald" ? "bg-emerald-500" : color === "amber" ? "bg-amber-400" : color === "red" ? "bg-red-500" : "bg-slate-600";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-300">{value} / {total}</span>
      </div>
      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="w-8 h-8 rounded-full border-2 border-slate-700 border-t-violet-500 animate-spin" />
    </div>
  );
}

function ErrorState() {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-2 text-slate-500">
      <XCircle className="w-8 h-8" />
      <p>Failed to load data</p>
    </div>
  );
}

// ─── Integrations Tab ──────────────────────────────────────────────────────

interface PlatformIntegrations {
  whatsapp: {
    embeddedSignupEnabled: boolean;
    metaAppIdSet: boolean;
    metaAppSecretSet: boolean;
    metaConfigIdSet: boolean;
    webhookVerifyTokenSet: boolean;
    appSecretSet: boolean;
    webhookUrl: string;
    connectedTenants: number;
    configuredProviders: number;
  };
}

function ConfigRow({ label, set, description }: { label: string; set: boolean; description?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-slate-800 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-mono text-slate-300">{label}</p>
        {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
      </div>
      <span className={cn(
        "inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded border shrink-0",
        set
          ? "bg-emerald-900/40 text-emerald-300 border-emerald-700"
          : "bg-red-900/40 text-red-300 border-red-700"
      )}>
        {set ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
        {set ? "Set" : "Missing"}
      </span>
    </div>
  );
}

function IntegrationsTab({ token }: { token: string }) {
  const { data, isLoading, isError, refetch } = useQuery<PlatformIntegrations>({
    queryKey: ["admin-integrations-platform"],
    queryFn: () => adminFetch("/admin/integrations/platform", token),
    staleTime: 60_000,
  });

  const wa = data?.whatsapp;
  const allEnvSet = wa
    ? wa.metaAppIdSet && wa.metaAppSecretSet && wa.metaConfigIdSet
    : false;

  const copyWebhookUrl = () => {
    if (wa?.webhookUrl) {
      navigator.clipboard.writeText(wa.webhookUrl);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-white font-semibold text-lg flex items-center gap-2">
            <Plug className="w-5 h-5 text-violet-400" />
            Platform Integrations
          </h2>
          <p className="text-slate-400 text-sm mt-0.5">
            Developer-only configuration. Laundry owners never see these settings.
          </p>
        </div>
        <Button variant="ghost" size="sm" className="text-slate-400 hover:text-white"
          onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-1.5" />Refresh
        </Button>
      </div>

      {isLoading && <LoadingSpinner />}
      {isError && <ErrorState />}

      {wa && (
        <div className="space-y-5">
          {/* WhatsApp Cloud API */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-2 rounded-lg",
                  allEnvSet ? "bg-green-900/40" : "bg-slate-800"
                )}>
                  <MessageSquare className={cn("w-5 h-5", allEnvSet ? "text-green-400" : "text-slate-500")} />
                </div>
                <div>
                  <p className="text-white font-medium text-sm">WhatsApp Cloud API</p>
                  <p className="text-slate-400 text-xs mt-0.5">Meta Business Platform — Embedded Signup</p>
                </div>
              </div>
              <span className={cn(
                "inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border",
                allEnvSet
                  ? "bg-green-900/40 text-green-300 border-green-700"
                  : "bg-amber-900/40 text-amber-300 border-amber-700"
              )}>
                {allEnvSet ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {allEnvSet ? "Ready" : "Needs Config"}
              </span>
            </div>

            <div className="px-5 py-1">
              {/* Operational stats */}
              <div className="grid grid-cols-2 gap-3 py-4 border-b border-slate-800">
                <div className="bg-slate-800/50 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-white">{wa.connectedTenants}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Connected Tenants</p>
                </div>
                <div className="bg-slate-800/50 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-white">{wa.configuredProviders}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Provider Configs</p>
                </div>
              </div>

              {/* Environment variables status */}
              <div className="py-2">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider py-2">
                  Required Environment Variables
                </p>
                <ConfigRow
                  label="META_APP_ID"
                  set={wa.metaAppIdSet}
                  description="Your Meta App ID — enables Embedded Signup for all tenants"
                />
                <ConfigRow
                  label="META_APP_SECRET"
                  set={wa.metaAppSecretSet}
                  description="Meta App Secret — used to exchange OAuth code for access token"
                />
                <ConfigRow
                  label="META_CONFIG_ID"
                  set={wa.metaConfigIdSet}
                  description="Embedded Signup Configuration ID from Meta for Developers"
                />
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider py-2 mt-2">
                  Webhook Security (Recommended)
                </p>
                <ConfigRow
                  label="WHATSAPP_WEBHOOK_VERIFY_TOKEN"
                  set={wa.webhookVerifyTokenSet}
                  description="Token Meta uses to verify your webhook endpoint"
                />
                <ConfigRow
                  label="WHATSAPP_APP_SECRET"
                  set={wa.appSecretSet}
                  description="Used to verify X-Hub-Signature-256 on inbound webhooks"
                />
              </div>

              {/* Webhook URL */}
              <div className="py-4 border-t border-slate-800">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
                  Webhook Callback URL
                </p>
                <div className="flex gap-2">
                  <div className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 font-mono text-xs text-slate-300 truncate">
                    {wa.webhookUrl}
                  </div>
                  <Button variant="outline" size="sm"
                    className="shrink-0 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800"
                    onClick={copyWebhookUrl}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-slate-500 mt-1.5">
                  Paste this in Meta Developers → WhatsApp → Configuration → Webhook.
                  Subscribe to the <span className="font-mono text-slate-400">messages</span> field.
                </p>
              </div>
            </div>
          </div>

          {/* Guidance box */}
          {!allEnvSet && (
            <div className="bg-amber-900/20 border border-amber-700/40 rounded-xl p-4 text-sm space-y-2">
              <p className="font-medium text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Embedded Signup not fully configured
              </p>
              <p className="text-amber-400/80 text-xs">
                Set the missing environment variables above in the Replit Secrets panel.
                Until all three Meta variables are set, tenants will see "WhatsApp connection
                requires administrator configuration" in their settings.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Billing Dashboard (Phase 7.8, Part 7) ─────────────────────────────────

function formatNgn(n: number): string {
  return `₦${Number(n ?? 0).toLocaleString("en-NG")}`;
}

function BillingTab({ token }: { token: string }) {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [planFilter, setPlanFilter] = useState<string>("");

  const { data: overview, isLoading: overviewLoading, refetch } = useQuery({
    queryKey: ["admin", "billing", "overview"],
    queryFn: () => adminFetch("/admin/billing/overview", token),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["admin", "billing", "invoices", statusFilter, planFilter],
    queryFn: () =>
      adminFetch(
        `/admin/billing/invoices?${statusFilter ? `status=${statusFilter}&` : ""}${planFilter ? `plan=${planFilter}` : ""}`,
        token
      ),
  });

  const { data: atRisk, isLoading: atRiskLoading } = useQuery({
    queryKey: ["admin", "billing", "at-risk"],
    queryFn: () => adminFetch("/admin/billing/at-risk", token),
    refetchInterval: 60_000,
  });

  if (overviewLoading) return <LoadingSpinner />;
  if (!overview) return <ErrorState />;

  const o = overview as any;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Billing & Revenue</h2>
          <p className="text-slate-400 text-sm mt-0.5">MRR, churn, and payment health across all tenants.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}
          className="border-slate-700 text-slate-300 hover:bg-slate-800">
          <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard icon={TrendingUp} label="MRR" value={formatNgn(o.mrr)} sub={`ARR ${formatNgn(o.arr)}`} color="green" />
        <MetricCard icon={CreditCard} label="Revenue (30d)" value={formatNgn(o.revenueLast30Days)} sub="collected payments" color="blue" />
        <MetricCard icon={AlertTriangle} label="Churn Rate (30d)" value={`${o.churnRatePct}%`} sub="of active + past-due + cancelled" color={o.churnRatePct > 10 ? "red" : o.churnRatePct > 5 ? "amber" : "green"} />
        <MetricCard icon={XCircle} label="Failed Payments (30d)" value={o.failedPaymentsLast30Days} sub="invoices" color={o.failedPaymentsLast30Days > 0 ? "amber" : "green"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-slate-200 text-sm font-semibold flex items-center gap-2">
              <Building2 className="w-4 h-4 text-violet-400" /> Subscription Status
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 space-y-2">
            {o.statusBreakdown.map((s: any) => (
              <div key={s.status} className="flex items-center justify-between text-sm">
                <span className="text-slate-400 capitalize">{s.status.replace("_", " ")}</span>
                <span className="text-white font-semibold">{s.count}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-slate-200 text-sm font-semibold flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-400" /> Plan Mix (Active)
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 space-y-2">
            {o.planBreakdown.length === 0 ? (
              <div className="text-slate-500 text-sm py-2">No active paid subscriptions yet.</div>
            ) : (
              o.planBreakdown.map((p: any) => (
                <div key={p.plan} className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">{p.planDisplayName}</span>
                  <span className="text-white font-semibold">{p.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-slate-900 border-slate-800">
        <CardHeader className="pb-2 pt-4 px-5">
          <CardTitle className="text-slate-200 text-sm font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400" /> At-Risk Tenants (Grace Period)
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-4">
          {atRiskLoading ? (
            <div className="text-slate-500 text-sm py-4">Loading…</div>
          ) : !atRisk || atRisk.length === 0 ? (
            <div className="text-slate-500 text-sm py-4 text-center">No tenants currently in a payment grace period.</div>
          ) : (
            <div className="divide-y divide-slate-800">
              {atRisk.map((t: any) => (
                <div key={t.laundryId} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="text-white font-medium">{t.businessName}</p>
                    <p className="text-slate-500 text-xs">{t.ownerEmail}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-amber-400 text-xs font-medium capitalize">{t.subscriptionStatus.replace("_", " ")}</p>
                    {t.consecutiveFailures ? (
                      <p className="text-red-400 text-xs">{t.consecutiveFailures} failed charge(s)</p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-slate-900 border-slate-800">
        <CardHeader className="pb-2 pt-4 px-5 flex flex-row items-center justify-between">
          <CardTitle className="text-slate-200 text-sm font-semibold flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-teal-400" /> Recent Invoices
          </CardTitle>
          <div className="flex gap-2">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-slate-300 text-xs rounded px-2 py-1">
              <option value="">All statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="void">Void</option>
            </select>
            <select value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-slate-300 text-xs rounded px-2 py-1">
              <option value="">All plans</option>
              <option value="starter">Starter</option>
              <option value="pro">Professional</option>
              <option value="business">Enterprise</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="px-5 pb-4">
          {invoicesLoading ? (
            <div className="text-slate-500 text-sm py-4">Loading…</div>
          ) : !invoices || invoices.length === 0 ? (
            <div className="text-slate-500 text-sm py-4 text-center">No invoices match this filter.</div>
          ) : (
            <div className="divide-y divide-slate-800 max-h-96 overflow-y-auto">
              {invoices.map((inv: any) => {
                const statusColor: Record<string, string> = {
                  paid: "text-emerald-400", pending: "text-amber-400", failed: "text-red-400", void: "text-slate-500",
                };
                return (
                  <div key={inv.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="text-white font-mono text-xs">{inv.invoiceNumber}</p>
                      <p className="text-slate-500 text-xs">{inv.businessName} · {inv.planDisplayName} · {inv.type.replace("_", " ")}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-white font-semibold">{formatNgn(inv.totalNgn)}</p>
                      <p className={cn("text-xs capitalize", statusColor[inv.status] ?? "text-slate-400")}>{inv.status}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function HealthStatus({ status }: { status: string }) {
  const healthy = status === "healthy";
  const critical = status === "critical" || status === "offline" || status === "unreachable";
  const label = status.replace(/_/g, " ");
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium capitalize",
      healthy
        ? "border-emerald-800 bg-emerald-950/60 text-emerald-300"
        : critical
        ? "border-red-800 bg-red-950/60 text-red-300"
        : "border-amber-800 bg-amber-950/60 text-amber-300"
    )}>
      <StatusDot status={healthy ? "healthy" : critical ? "critical" : "warning"} />
      {label}
    </span>
  );
}

function ServerHealthTab({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["admin", "server-health"],
    queryFn: () => adminFetch("/admin/server-health", token),
    refetchInterval: 30_000,
    staleTime: 10_000,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "server-health"] });
  };

  const services = data?.services;
  const activity = data?.activity;
  const memoryUsed = services?.adminApi?.memory?.residentBytes;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-700/40 bg-cyan-900/40">
            <Server className="h-4 w-4 text-cyan-300" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Server Health</h2>
            <p className="text-sm text-slate-500">Live service health, request activity, and recent platform events</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {data?.generatedAt && (
            <span className="hidden text-xs text-slate-500 sm:inline">
              Checked {new Date(data.generatedAt).toLocaleTimeString()}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            disabled={isFetching}
            className="border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <RefreshCw className={cn("mr-2 h-4 w-4", isFetching && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-800/60 bg-red-950/30 p-3 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          Could not load server health: {error instanceof Error ? error.message : "Unknown error"}
        </div>
      )}

      {isLoading && !data ? (
        <div className="flex items-center gap-2 py-12 text-sm text-slate-400">
          <RefreshCw className="h-4 w-4 animate-spin" /> Checking server health…
        </div>
      ) : data ? (
        <>
          <Card className="border-slate-800 bg-slate-900">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-3">
                <Activity className="h-5 w-5 text-cyan-300" />
                <div>
                  <p className="font-medium text-white">Platform status</p>
                  <p className="text-xs text-slate-500">Admin API, Business API, and database</p>
                </div>
              </div>
              <HealthStatus status={data.overallStatus} />
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-3">
            <Card className="border-slate-800 bg-slate-900">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-sm text-slate-300">
                  Admin API <HealthStatus status={services.adminApi.status} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-400">
                  <span>Uptime</span><span className="text-white">{Math.floor(services.adminApi.uptimeSeconds / 3600)}h {Math.floor((services.adminApi.uptimeSeconds % 3600) / 60)}m</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Requests / 60 sec</span><span className="text-white">{services.adminApi.requests.requests}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Failed requests / 60 sec</span><span className={services.adminApi.requests.failedRequests ? "text-red-300" : "text-white"}>{services.adminApi.requests.failedRequests}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Avg. response</span><span className="text-white">{services.adminApi.requests.averageLatencyMs} ms</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Memory (resident)</span><span className="text-white">{formatBytes(memoryUsed)}</span>
                </div>
                <p className="pt-1 text-xs text-slate-500">{services.adminApi.nodeVersion} · {services.adminApi.platform}</p>
              </CardContent>
            </Card>

            <Card className="border-slate-800 bg-slate-900">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-sm text-slate-300">
                  Business API <HealthStatus status={services.businessApi.status} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {services.businessApi.uptimeSeconds != null && (
                  <div className="flex justify-between text-slate-400">
                    <span>Uptime</span><span className="text-white">{Math.floor(services.businessApi.uptimeSeconds / 3600)}h {Math.floor((services.businessApi.uptimeSeconds % 3600) / 60)}m</span>
                  </div>
                )}
                {services.businessApi.requests && (
                  <>
                    <div className="flex justify-between text-slate-400">
                      <span>Requests / 60 sec</span><span className="text-white">{services.businessApi.requests.requests}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Failed requests / 60 sec</span><span className={services.businessApi.requests.failedRequests ? "text-red-300" : "text-white"}>{services.businessApi.requests.failedRequests}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Avg. response</span><span className="text-white">{services.businessApi.requests.averageLatencyMs} ms</span>
                    </div>
                  </>
                )}
                {services.businessApi.latencyMs != null && (
                  <div className="flex justify-between text-slate-400">
                    <span>Health-check latency</span><span className="text-white">{services.businessApi.latencyMs} ms</span>
                  </div>
                )}
                {services.businessApi.error && <p className="pt-1 text-xs text-amber-300">{services.businessApi.error}</p>}
              </CardContent>
            </Card>

            <Card className="border-slate-800 bg-slate-900">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-sm text-slate-300">
                  Database <HealthStatus status={services.database.status} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-400">
                  <span>Query latency</span><span className="text-white">{services.database.latencyMs} ms</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Database size</span><span className="text-white">{services.database.sizePretty ?? "Unavailable"}</span>
                </div>
                {services.database.error && <p className="pt-1 text-xs text-red-300">{services.database.error}</p>}
              </CardContent>
            </Card>
          </div>

          <Card className="border-slate-800 bg-slate-900">
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="text-base text-white">Recent server activity</CardTitle>
                <p className="mt-1 text-xs text-slate-500">Persisted errors and audited actions from the last 24 hours</p>
              </div>
              {activity?.counts && (
                <div className="flex flex-wrap justify-end gap-2 text-xs">
                  <span className="rounded border border-red-800/70 bg-red-950/40 px-2 py-1 text-red-300">{activity.counts.errors} errors</span>
                  <span className="rounded border border-amber-800/70 bg-amber-950/40 px-2 py-1 text-amber-300">{activity.counts.warnings} warnings</span>
                  <span className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-300">{activity.counts.adminActions + activity.counts.businessActions} audited actions</span>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {!activity?.available ? (
                <div className="rounded-lg border border-amber-800/50 bg-amber-950/20 p-3 text-sm text-amber-300">
                  {activity?.error ?? "Activity history is unavailable."}
                </div>
              ) : activity.entries.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">No recorded activity in the last 24 hours.</div>
              ) : (
                <div className="max-h-[520px] divide-y divide-slate-800 overflow-y-auto">
                  {activity.entries.map((entry: {
                    id: string;
                    source: string;
                    type: string;
                    message: string;
                    createdAt: string;
                    endpoint?: string | null;
                    method?: string | null;
                    statusCode?: number | null;
                    severity?: string;
                  }) => (
                    <div key={entry.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium uppercase tracking-wide text-cyan-300">{entry.source.replace("-", " ")}</span>
                          {entry.severity
                            ? <SeverityBadge severity={entry.severity} />
                            : <span className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] uppercase text-slate-400">{entry.type.replace("_", " ")}</span>}
                          {entry.statusCode && <span className="text-xs text-slate-500">HTTP {entry.statusCode}</span>}
                        </div>
                        <p className="break-words text-sm text-slate-200">{entry.message}</p>
                        {(entry.method || entry.endpoint) && (
                          <p className="mt-1 font-mono text-xs text-slate-500">{entry.method} {entry.endpoint}</p>
                        )}
                      </div>
                      <time className="shrink-0 text-xs text-slate-500">{timeAgo(entry.createdAt)}</time>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

// ─── Main Shell ────────────────────────────────────────────────────────────

export default function AdminCommandCenter() {
  const navigate = useNavigate();
  const { admin, token, isAuthenticated, logout } = useAdmin();
  const [tab, setTab] = useState("overview");
  const [alertTenantId, setAlertTenantId] = useState<number | null>(null);
  const [alertSeverity, setAlertSeverity] = useState<"critical" | undefined>();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/admin/login", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  if (!isAuthenticated || !token) return null;

  const handleLogout = () => {
    logout();
    toast.success("Signed out of admin portal");
    navigate("/admin/login", { replace: true });
  };

  const openAlerts = (laundryId?: number, severity?: "critical") => {
    setAlertTenantId(laundryId ?? null);
    setAlertSeverity(severity);
    setTab("alerts");
  };

  const handleNavClick = (id: string) => {
    if (id === "alerts") {
      setAlertTenantId(null);
      setAlertSeverity(undefined);
    }
    setTab(id);
  };

  const navTabs = [
    { id: "overview",      label: "Overview",      icon: LayoutDashboard },
    { id: "tenants",       label: "Tenants",       icon: Building2 },
    { id: "alerts",        label: "Alerts",        icon: AlertTriangle },
    { id: "subscriptions", label: "Subscriptions", icon: CreditCard },
    { id: "billing",       label: "Billing",       icon: TrendingUp },
    { id: "devices",       label: "Devices",       icon: MonitorSmartphone },
    { id: "storage",       label: "Storage",       icon: HardDrive },
    { id: "backups",       label: "Backups",       icon: Archive },
    { id: "growth",        label: "Growth",        icon: Rocket },
    { id: "integrations",  label: "Integrations",  icon: Plug },
  ];

  return (
    <div className="admin-scrollbars h-dvh min-h-0 overflow-hidden bg-slate-950 flex flex-col">
      <header className="bg-slate-900 border-b border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
            <Shield className="w-4.5 h-4.5 text-white w-5 h-5" />
          </div>
          <div>
            <div className="text-white font-semibold text-sm leading-none">CleanTrack Admin</div>
            <div className="text-slate-500 text-xs mt-0.5">Platform Command Center</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-slate-400 text-sm hidden sm:block">{admin?.name}</span>
          <Button variant="ghost" size="sm" onClick={handleLogout}
            className="text-slate-400 hover:text-white hover:bg-slate-800">
            <LogOut className="w-4 h-4 mr-1.5" /> Sign Out
          </Button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <aside className="hidden lg:flex min-h-0 flex-col w-52 bg-slate-900 border-r border-slate-800 py-4 px-3 shrink-0">
          <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-1">
            {navTabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => handleNavClick(id)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all",
                  tab === id
                    ? "bg-violet-600/20 text-violet-300 border border-violet-700/40"
                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            ))}
          </nav>
          <div className="pt-4 border-t border-slate-800 px-3 space-y-1">
            <div className="text-slate-300 text-xs font-medium truncate">{admin?.name ?? "Admin"}</div>
            <div className="text-slate-600 text-xs truncate">{admin?.email ?? ""}</div>
            {admin?.role && (
              <div className="inline-flex items-center gap-1 text-xs bg-violet-900/30 border border-violet-700/30 text-violet-400 rounded px-1.5 py-0.5">
                <ShieldRole className="w-3 h-3" />
                {admin.role === "super_admin" ? "Super Admin" : admin.role === "support_admin" ? "Support" : "Finance"}
              </div>
            )}
          </div>
        </aside>

        <main className="min-w-0 min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="lg:hidden border-b border-slate-800 bg-slate-900 px-4 py-2">
            <div className="flex gap-1 overflow-x-auto">
              {navTabs.map(({ id, label, icon: Icon }) => (
                <button key={id} onClick={() => handleNavClick(id)}
                  className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm whitespace-nowrap transition-all",
                    tab === id ? "bg-violet-600/20 text-violet-300" : "text-slate-400 hover:text-white"
                  )}>
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {tab === "overview"      && (
              <div className="space-y-6">
                <OverviewTab token={token} onOpenAlerts={() => openAlerts()} />
                <ServerHealthTab token={token} />
              </div>
            )}
            {tab === "tenants"       && <TenantsTab token={token}
              canManageTenants={admin?.role === "super_admin"}
              onOpenAlerts={openAlerts} />}
            {tab === "alerts"        && <AlertsTab token={token} laundryId={alertTenantId} severity={alertSeverity} />}
            {tab === "subscriptions" && <SubscriptionsTab token={token} />}
            {tab === "billing"       && <BillingTab token={token} />}
            {tab === "devices"       && <DevicesTab token={token} />}
            {tab === "storage"       && <StorageTab token={token} />}
            {tab === "backups"       && <BackupsTab token={token} />}
            {tab === "growth"        && <GrowthTab token={token} />}
            {tab === "integrations"  && <IntegrationsTab token={token} />}
          </div>
        </main>
      </div>
    </div>
  );
}
