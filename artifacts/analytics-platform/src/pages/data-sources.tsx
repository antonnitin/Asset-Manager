import { useState, useRef } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useListDatasets, useUploadDataset, useAnalyzeDataset, useDeleteDataset, getListDatasetsQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { UploadCloud, File, Trash2, Play, Loader2, Database as DbIcon } from "lucide-react";
import { SiPostgresql, SiMysql, SiGoogleanalytics, SiStripe } from "react-icons/si";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

export default function DataSources() {
  const { data: datasets, isLoading } = useListDatasets();
  const uploadDataset = useUploadDataset();
  const analyzeDataset = useAnalyzeDataset();
  const deleteDataset = useDeleteDataset();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleUpload(e.target.files[0]);
    }
  };

  const handleUpload = (file: File) => {
    uploadDataset.mutate(
      { data: { file, name: file.name } },
      {
        onSuccess: () => {
          toast({ title: "Dataset uploaded successfully" });
          queryClient.invalidateQueries({ queryKey: getListDatasetsQueryKey() });
        },
        onError: () => {
          toast({ title: "Upload failed", variant: "destructive" });
        }
      }
    );
  };

  const handleAnalyze = (id: number) => {
    analyzeDataset.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Analysis started" });
          queryClient.invalidateQueries({ queryKey: getListDatasetsQueryKey() });
        },
        onError: () => {
          toast({ title: "Analysis failed to start", variant: "destructive" });
        }
      }
    );
  };

  const handleDelete = (id: number) => {
    deleteDataset.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Dataset deleted" });
          queryClient.invalidateQueries({ queryKey: getListDatasetsQueryKey() });
        },
        onError: () => {
          toast({ title: "Deletion failed", variant: "destructive" });
        }
      }
    );
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Data Sources</h1>
        <p className="text-muted-foreground mt-1">Connect, upload, and manage your datasets.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Upload Zone */}
        <Card 
          className={`md:col-span-2 border-dashed border-2 transition-colors ${isDragging ? 'border-primary bg-primary/5' : 'border-border glass-card'}`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              handleUpload(e.dataTransfer.files[0]);
            }
          }}
        >
          <CardContent className="flex flex-col items-center justify-center py-12 text-center h-full">
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
              <UploadCloud className="w-8 h-8 text-muted-foreground" />
            </div>
            <CardTitle className="mb-2">Drag & Drop Files Here</CardTitle>
            <CardDescription className="mb-6 max-w-sm">
              Supports CSV, Excel (XLSX), and JSON. Files are securely processed and stored in an isolated environment.
            </CardDescription>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept=".csv,.xlsx,.xls,.json"
              onChange={handleFileChange}
            />
            <Button onClick={() => fileInputRef.current?.click()} disabled={uploadDataset.isPending}>
              {uploadDataset.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Browse Files
            </Button>
          </CardContent>
        </Card>

        {/* Connectors */}
        <div className="space-y-4">
          <h3 className="font-semibold text-lg">External Connectors</h3>
          <div className="grid grid-cols-2 gap-4">
            <ConnectorCard icon={<SiPostgresql className="w-6 h-6" />} name="PostgreSQL" />
            <ConnectorCard icon={<SiMysql className="w-6 h-6" />} name="MySQL" />
            <ConnectorCard icon={<SiGoogleanalytics className="w-6 h-6" />} name="Analytics" />
            <ConnectorCard icon={<SiStripe className="w-6 h-6" />} name="Stripe" />
          </div>
          <Button variant="outline" className="w-full">View All Connectors</Button>
        </div>
      </div>

      {/* Datasets Table */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle>Active Datasets</CardTitle>
          <CardDescription>Manage and analyze your uploaded data.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center text-muted-foreground">Loading datasets...</div>
          ) : datasets && datasets.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Rows</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {datasets.map((dataset) => (
                  <TableRow key={dataset.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <File className="w-4 h-4 text-muted-foreground" />
                        {dataset.name}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs uppercase">{dataset.fileType}</TableCell>
                    <TableCell>{(dataset.sizeBytes / 1024 / 1024).toFixed(2)} MB</TableCell>
                    <TableCell>{dataset.rowCount?.toLocaleString() || '-'}</TableCell>
                    <TableCell>
                      <StatusBadge status={dataset.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {format(new Date(dataset.createdAt), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {dataset.status === 'uploaded' && (
                          <Button size="sm" variant="secondary" onClick={() => handleAnalyze(dataset.id)} disabled={analyzeDataset.isPending}>
                            <Play className="w-3 h-3 mr-1" /> Analyze
                          </Button>
                        )}
                        {dataset.status === 'analyzed' && (
                          <Link href={`/eda?dataset=${dataset.id}`}>
                            <Button size="sm" variant="outline">View EDA</Button>
                          </Link>
                        )}
                        <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(dataset.id)} disabled={deleteDataset.isPending}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="py-12 text-center">
              <DbIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-20" />
              <h3 className="text-lg font-medium">No datasets found</h3>
              <p className="text-muted-foreground mt-1 mb-4">Upload a file or connect a data source to get started.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ConnectorCard({ icon, name }: { icon: React.ReactNode; name: string }) {
  return (
    <Card className="hover:bg-white/5 cursor-pointer transition-colors border-white/10">
      <CardContent className="p-4 flex flex-col items-center justify-center text-center gap-2">
        <div className="text-muted-foreground">{icon}</div>
        <span className="text-sm font-medium">{name}</span>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    uploaded: "secondary",
    analyzing: "default",
    analyzed: "outline",
    error: "destructive"
  };
  
  const colors: Record<string, string> = {
    analyzing: "bg-primary text-primary-foreground animate-pulse",
    analyzed: "border-primary text-primary",
  };

  return (
    <Badge variant={variants[status] || "outline"} className={colors[status] || ""}>
      {status}
    </Badge>
  );
}
