import { useListAgentRuns, getListAgentRunsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react";

const STATUS_CONFIG: Record<string, { icon: React.ElementType; color: string; label: string }> = {
  completed: { icon: CheckCircle2, color: "text-emerald-400", label: "Completed" },
  failed: { icon: XCircle, color: "text-destructive", label: "Failed" },
  running: { icon: Loader2, color: "text-primary", label: "Running" },
  pending: { icon: Clock, color: "text-muted-foreground", label: "Pending" },
};

const ROLE_COLORS: Record<string, string> = {
  planner: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  designer: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  coder: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  reviewer: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  tester: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

export default function ActivityPage() {
  const { data: runs, isLoading } = useListAgentRuns({ query: { queryKey: getListAgentRunsQueryKey() } });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 bg-muted animate-pulse rounded-md" />
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 bg-muted animate-pulse rounded-md" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight" data-testid="activity-title">Activity</h1>
        <p className="text-muted-foreground mt-1">Recent agent runs and task history</p>
      </div>

      {!runs || runs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Activity className="w-12 h-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">No activity yet</h3>
          <p className="text-muted-foreground text-sm mt-1">Run a project to see agent activity here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {runs.map((run) => {
            const statusConfig = STATUS_CONFIG[run.status] || STATUS_CONFIG.pending;
            const StatusIcon = statusConfig.icon;
            return (
              <Card key={run.id} className="bg-card border-border" data-testid={`card-run-${run.id}`}>
                <CardContent className="py-4">
                  <div className="flex items-center gap-4">
                    <StatusIcon className={`w-5 h-5 shrink-0 ${statusConfig.color} ${run.status === "running" ? "animate-spin" : ""}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm" data-testid={`text-run-agent-name-${run.id}`}>{run.agentName}</span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${ROLE_COLORS[run.agentRole] || "bg-muted text-muted-foreground border-border"}`}>
                          {run.agentRole}
                        </span>
                      </div>
                      {run.output && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1" data-testid={`text-run-output-${run.id}`}>
                          {run.output}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`text-xs font-medium ${statusConfig.color}`} data-testid={`status-run-${run.id}`}>
                        {statusConfig.label}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {new Date(run.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
