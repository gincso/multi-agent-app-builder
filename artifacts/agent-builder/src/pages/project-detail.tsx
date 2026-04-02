import { useState, useRef, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetProject,
  getGetProjectQueryKey,
  useGetProjectCode,
  getGetProjectCodeQueryKey,
  useDeleteProject,
  getListProjectsQueryKey,
  useListAgentRuns,
  getListAgentRunsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Play,
  Trash2,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  ChevronRight,
  Code2,
  Activity,
  Bot,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ActivityEvent {
  agentName: string;
  agentRole: string;
  message: string;
  messageType: string;
  timestamp: string;
  error?: string;
  done?: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  idle: "bg-muted text-muted-foreground",
  running: "bg-primary/10 text-primary",
  completed: "bg-emerald-500/10 text-emerald-400",
  failed: "bg-destructive/10 text-destructive",
};

const MSG_TYPE_STYLES: Record<string, string> = {
  thinking: "text-muted-foreground italic",
  action: "text-foreground",
  handoff: "text-primary",
  result: "text-emerald-400",
  error: "text-destructive",
};

const ROLE_COLORS: Record<string, string> = {
  planner: "text-blue-400",
  designer: "text-purple-400",
  coder: "text-emerald-400",
  reviewer: "text-amber-400",
  tester: "text-rose-400",
  system: "text-muted-foreground",
};

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const projectId = parseInt(id, 10);

  const [isRunning, setIsRunning] = useState(false);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const activityEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const { data: project, isLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) },
  });

  const { data: code, refetch: refetchCode } = useGetProjectCode(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectCodeQueryKey(projectId) },
  });

  const deleteProject = useDeleteProject();

  useEffect(() => {
    if (activityEndRef.current) {
      activityEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [events]);

  const runProject = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setEvents([]);

    abortRef.current = new AbortController();

    try {
      const res = await fetch(`/api/projects/${projectId}/run`, {
        method: "POST",
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6)) as ActivityEvent;
              if (data.done) {
                setIsRunning(false);
                queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
                queryClient.invalidateQueries({ queryKey: getGetProjectCodeQueryKey(projectId) });
                queryClient.invalidateQueries({ queryKey: getListAgentRunsQueryKey() });
                refetchCode();
                toast({ title: "Project run complete" });
                break;
              }
              if (data.error) {
                setEvents((prev) => [...prev, { ...data, messageType: "error" }]);
                toast({ title: "Run error", description: data.error, variant: "destructive" });
              } else {
                setEvents((prev) => [...prev, data]);
              }
            } catch {}
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== "AbortError") {
        toast({ title: "Run failed", description: "Could not connect to server", variant: "destructive" });
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleDelete = () => {
    if (!confirm(`Delete project "${project?.name}"?`)) return;
    deleteProject.mutate(
      { id: projectId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          toast({ title: "Project deleted" });
          setLocation("/projects");
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 bg-muted animate-pulse rounded-md" />
        <div className="h-64 bg-muted animate-pulse rounded-md" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-muted-foreground">Project not found</p>
        <Button className="mt-4" variant="outline" onClick={() => setLocation("/projects")}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Projects
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Button variant="ghost" size="sm" className="mb-2 -ml-2 text-muted-foreground" onClick={() => setLocation("/projects")} data-testid="button-back">
            <ArrowLeft className="w-4 h-4 mr-1" /> Projects
          </Button>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="project-name">{project.name}</h1>
          <p className="text-muted-foreground mt-1" data-testid="project-description">{project.description}</p>
          <div className="flex items-center gap-2 mt-3">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[project.status] || STATUS_COLORS.idle}`} data-testid="status-project">
              {project.status}
            </span>
            <span className="text-xs text-muted-foreground border border-border rounded-full px-2.5 py-0.5">
              {project.appType}
            </span>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button
            onClick={runProject}
            disabled={isRunning}
            data-testid="button-run-project"
            className="gap-2"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Run Agents
              </>
            )}
          </Button>
          <Button variant="outline" size="icon" onClick={handleDelete} data-testid="button-delete-project" className="text-destructive hover:text-destructive">
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Tabs defaultValue="activity">
        <TabsList data-testid="tabs-project">
          <TabsTrigger value="activity" data-testid="tab-activity">
            <Activity className="w-4 h-4 mr-2" />
            Activity
          </TabsTrigger>
          <TabsTrigger value="code" data-testid="tab-code">
            <Code2 className="w-4 h-4 mr-2" />
            Generated Code
          </TabsTrigger>
        </TabsList>

        <TabsContent value="activity" className="mt-4">
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Bot className="w-4 h-4 text-primary" />
                Agent Activity Feed
                {isRunning && (
                  <span className="ml-auto flex items-center gap-1.5 text-xs text-primary font-normal">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Live
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2" data-testid="activity-feed">
                {events.length === 0 && !isRunning ? (
                  <div className="flex flex-col items-center py-12 text-center">
                    <Bot className="w-10 h-10 text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground">Click "Run Agents" to start building</p>
                  </div>
                ) : (
                  events.map((evt, i) => (
                    <div key={i} className="flex gap-3 group" data-testid={`event-${i}`}>
                      <div className="flex flex-col items-center">
                        <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-bold shrink-0">
                          {evt.agentName.charAt(0)}
                        </div>
                        {i < events.length - 1 && <div className="w-px h-full bg-border mt-1" />}
                      </div>
                      <div className="flex-1 pb-3 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-xs font-semibold ${ROLE_COLORS[evt.agentRole] || "text-foreground"}`}>
                            {evt.agentName}
                          </span>
                          <span className="text-xs text-muted-foreground">{evt.agentRole}</span>
                          {evt.messageType === "handoff" && (
                            <ChevronRight className="w-3 h-3 text-primary" />
                          )}
                        </div>
                        <p className={`text-sm break-words ${MSG_TYPE_STYLES[evt.messageType] || "text-foreground"}`}>
                          {evt.message}
                        </p>
                      </div>
                    </div>
                  ))
                )}
                <div ref={activityEndRef} />
              </div>
            </CardContent>
          </Card>

          {project.runs && project.runs.length > 0 && (
            <Card className="bg-card border-border mt-4">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Previous Runs</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {project.runs.map((run) => (
                    <div key={run.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0" data-testid={`run-history-${run.id}`}>
                      <div className={`w-2 h-2 rounded-full ${run.status === "completed" ? "bg-emerald-400" : run.status === "failed" ? "bg-destructive" : run.status === "running" ? "bg-primary animate-pulse" : "bg-muted-foreground"}`} />
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium">{run.agentName}</span>
                        <span className="text-xs text-muted-foreground ml-2">{run.agentRole}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">{new Date(run.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="code" className="mt-4">
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Code2 className="w-4 h-4 text-primary" />
                Generated Code
                {code?.language && (
                  <span className="ml-auto text-xs text-muted-foreground font-normal border border-border rounded px-2 py-0.5">
                    {code.language}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {code?.code ? (
                <pre className="text-sm font-mono bg-muted rounded-md p-4 overflow-auto max-h-[600px] whitespace-pre-wrap break-words text-foreground" data-testid="code-output">
                  {code.code}
                </pre>
              ) : (
                <div className="flex flex-col items-center py-12 text-center">
                  <Code2 className="w-10 h-10 text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">No code generated yet. Run the agents to build your app.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
