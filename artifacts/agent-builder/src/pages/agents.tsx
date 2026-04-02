import { useState } from "react";
import {
  useListAgents,
  getListAgentsQueryKey,
  useCreateAgent,
  useUpdateAgent,
  useDeleteAgent,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Plus, Pencil, Trash2, Users, Bot } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";

const ROLES = ["planner", "designer", "coder", "reviewer", "tester"] as const;

const ROLE_COLORS: Record<string, string> = {
  planner: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  designer: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  coder: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  reviewer: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  tester: "bg-rose-500/10 text-rose-400 border-rose-500/20",
};

interface AgentForm {
  name: string;
  role: string;
  description: string;
  systemPrompt: string;
}

export default function Agents() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<{ id: number } & AgentForm | null>(null);

  const { data: agents, isLoading } = useListAgents({ query: { queryKey: getListAgentsQueryKey() } });
  const createAgent = useCreateAgent();
  const updateAgent = useUpdateAgent();
  const deleteAgent = useDeleteAgent();

  const form = useForm<AgentForm>({
    defaultValues: { name: "", role: "coder", description: "", systemPrompt: "" },
  });

  const openCreate = () => {
    form.reset({ name: "", role: "coder", description: "", systemPrompt: "" });
    setEditingAgent(null);
    setOpen(true);
  };

  const openEdit = (agent: NonNullable<typeof agents>[0]) => {
    form.reset({
      name: agent.name,
      role: agent.role,
      description: agent.description,
      systemPrompt: agent.systemPrompt,
    });
    setEditingAgent({ id: agent.id, name: agent.name, role: agent.role, description: agent.description, systemPrompt: agent.systemPrompt });
    setOpen(true);
  };

  const onSubmit = form.handleSubmit((data) => {
    if (editingAgent) {
      updateAgent.mutate(
        { id: editingAgent.id, data },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListAgentsQueryKey() });
            toast({ title: "Agent updated" });
            setOpen(false);
          },
        }
      );
    } else {
      createAgent.mutate(
        { data },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListAgentsQueryKey() });
            toast({ title: "Agent created" });
            setOpen(false);
          },
        }
      );
    }
  });

  const handleDelete = (id: number, name: string) => {
    if (!confirm(`Delete agent "${name}"?`)) return;
    deleteAgent.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAgentsQueryKey() });
          toast({ title: "Agent deleted" });
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 bg-muted animate-pulse rounded-md" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-48 animate-pulse bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="agents-title">Agents</h1>
          <p className="text-muted-foreground mt-1">Create and manage your AI agents</p>
        </div>
        <Button onClick={openCreate} data-testid="button-create-agent">
          <Plus className="w-4 h-4 mr-2" />
          New Agent
        </Button>
      </div>

      {agents && agents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Bot className="w-12 h-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">No agents yet</h3>
          <p className="text-muted-foreground text-sm mt-1">Create your first agent to get started</p>
          <Button className="mt-4" onClick={openCreate} data-testid="button-create-first-agent">
            <Plus className="w-4 h-4 mr-2" />
            Create Agent
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {agents?.map((agent) => (
            <Card key={agent.id} className="bg-card border-border hover:border-primary/30 transition-colors" data-testid={`card-agent-${agent.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base font-semibold truncate" data-testid={`text-agent-name-${agent.id}`}>
                      {agent.name}
                    </CardTitle>
                    <div className="mt-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${ROLE_COLORS[agent.role] || "bg-muted text-muted-foreground border-border"}`}
                        data-testid={`badge-agent-role-${agent.id}`}>
                        {agent.role}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(agent)} data-testid={`button-edit-agent-${agent.id}`}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleDelete(agent.id, agent.name)} data-testid={`button-delete-agent-${agent.id}`}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <CardDescription className="text-sm line-clamp-2" data-testid={`text-agent-desc-${agent.id}`}>
                  {agent.description}
                </CardDescription>
                <div className="mt-3 flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${agent.isActive ? "bg-emerald-400" : "bg-muted-foreground"}`} />
                  <span className="text-xs text-muted-foreground">{agent.isActive ? "Active" : "Inactive"}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingAgent ? "Edit Agent" : "Create Agent"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" placeholder="Agent name" data-testid="input-agent-name" {...form.register("name", { required: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select value={form.watch("role")} onValueChange={(v) => form.setValue("role", v)}>
                <SelectTrigger data-testid="select-agent-role">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r} data-testid={`option-role-${r}`}>{r.charAt(0).toUpperCase() + r.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input id="description" placeholder="Short description" data-testid="input-agent-description" {...form.register("description", { required: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="systemPrompt">System Prompt</Label>
              <Textarea id="systemPrompt" placeholder="Instructions for this agent..." className="min-h-[100px]" data-testid="input-agent-system-prompt" {...form.register("systemPrompt", { required: true })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createAgent.isPending || updateAgent.isPending} data-testid="button-save-agent">
                {editingAgent ? "Save" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
