import { useListProjects, useCreateProject, getListProjectsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PlusCircle, TerminalSquare, Layout, Smartphone, Database } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

export default function Projects() {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({ name: "", description: "", appType: "web" });

  const { data: projects, isLoading } = useListProjects({
    query: {
      queryKey: getListProjectsQueryKey()
    }
  });

  const createProject = useCreateProject();

  const handleCreate = async () => {
    try {
      await createProject.mutateAsync({
        data: formData
      });
      setIsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      setFormData({ name: "", description: "", appType: "web" });
    } catch (error) {
      console.error("Failed to create project", error);
    }
  };

  const getAppTypeIcon = (type: string) => {
    switch (type) {
      case "web": return <Layout className="w-4 h-4" />;
      case "mobile": return <Smartphone className="w-4 h-4" />;
      case "api": return <Database className="w-4 h-4" />;
      case "fullstack": return <TerminalSquare className="w-4 h-4" />;
      default: return <TerminalSquare className="w-4 h-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "idle": return "bg-muted text-muted-foreground";
      case "running": return "bg-primary/20 text-primary border-primary/30";
      case "completed": return "bg-emerald-500/20 text-emerald-500 border-emerald-500/30";
      case "failed": return "bg-destructive/20 text-destructive border-destructive/30";
      default: return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-foreground" data-testid="projects-title">
          Projects
        </h1>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="button-create-project">
              <PlusCircle className="w-4 h-4" />
              New Project
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Project</DialogTitle>
              <DialogDescription>
                Define the scope and type of application you want the agents to build.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Project Name</Label>
                <Input
                  id="name"
                  placeholder="e.g., E-commerce Dashboard"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  data-testid="input-project-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Describe what the app should do..."
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  data-testid="input-project-description"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="appType">App Type</Label>
                <Select value={formData.appType} onValueChange={(val) => setFormData(prev => ({ ...prev, appType: val }))}>
                  <SelectTrigger data-testid="select-project-type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="web">Web Application</SelectItem>
                    <SelectItem value="mobile">Mobile App</SelectItem>
                    <SelectItem value="api">Backend API</SelectItem>
                    <SelectItem value="fullstack">Fullstack</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleCreate} disabled={!formData.name || createProject.isPending} data-testid="button-submit-project">
                Create Project
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="h-32 bg-muted rounded-t-xl" />
              <CardContent className="h-16" />
            </Card>
          ))}
        </div>
      ) : projects?.length === 0 ? (
        <div className="text-center py-12 bg-card border border-border rounded-xl">
          <TerminalSquare className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">No projects found</h3>
          <p className="text-muted-foreground mt-1 mb-4">Create a project to start building.</p>
          <Button onClick={() => setIsDialogOpen(true)} variant="outline">
            Create your first project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects?.map(project => (
            <Card key={project.id} className="bg-card hover:border-primary/50 transition-colors flex flex-col group cursor-pointer" data-testid={`card-project-${project.id}`}>
              <CardHeader>
                <div className="flex justify-between items-start mb-2">
                  <div className="p-2 bg-primary/10 rounded-md text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    {getAppTypeIcon(project.appType)}
                  </div>
                  <Badge variant="outline" className={cn("capitalize", getStatusColor(project.status))}>
                    {project.status}
                  </Badge>
                </div>
                <CardTitle className="text-xl">{project.name}</CardTitle>
                <CardDescription className="line-clamp-2">{project.description}</CardDescription>
              </CardHeader>
              <CardFooter className="mt-auto pt-4">
                <Link href={`/projects/${project.id}`} className="w-full">
                  <Button className="w-full" variant="secondary" data-testid={`button-view-project-${project.id}`}>
                    View Project
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
