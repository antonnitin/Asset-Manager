import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useListReports, useGenerateReport, useDeleteReport, useListDatasets, getListReportsQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { FileText, Download, TrendingUp, AlertCircle, Lightbulb, Loader2, Plus, Trash2, ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

export default function Reports() {
  const { data: reports, isLoading: loadingReports } = useListReports();
  const { data: datasets } = useListDatasets();
  const generateReport = useGenerateReport();
  const deleteReport = useDeleteReport();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [selectedDataset, setSelectedDataset] = useState<string>("");

  const handleGenerate = () => {
    if (!selectedDataset) return;
    generateReport.mutate(
      { id: parseInt(selectedDataset, 10) },
      {
        onSuccess: () => {
          toast({ title: "Report generation started" });
          setIsGenerateOpen(false);
          queryClient.invalidateQueries({ queryKey: getListReportsQueryKey() });
        },
        onError: () => {
          toast({ title: "Failed to generate report", variant: "destructive" });
        }
      }
    );
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteReport.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Report deleted" });
          queryClient.invalidateQueries({ queryKey: getListReportsQueryKey() });
        },
        onError: () => {
          toast({ title: "Deletion failed", variant: "destructive" });
        }
      }
    );
  };

  const analyzedDatasets = datasets?.filter(d => d.status === 'analyzed') || [];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Reports</h1>
          <p className="text-muted-foreground mt-1">Strategic insights and executive summaries.</p>
        </div>
        <Dialog open={isGenerateOpen} onOpenChange={setIsGenerateOpen}>
          <DialogTrigger asChild>
            <Button className="shadow-lg shadow-primary/20">
              <Plus className="w-4 h-4 mr-2" /> New Report
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Generate AI Report</DialogTitle>
              <DialogDescription>
                Select an analyzed dataset to generate a comprehensive AI report.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <Select value={selectedDataset} onValueChange={setSelectedDataset}>
                <SelectTrigger>
                  <SelectValue placeholder="Select dataset" />
                </SelectTrigger>
                <SelectContent>
                  {analyzedDatasets.map(d => (
                    <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                  ))}
                  {analyzedDatasets.length === 0 && (
                    <SelectItem value="none" disabled>No analyzed datasets available</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsGenerateOpen(false)}>Cancel</Button>
              <Button onClick={handleGenerate} disabled={!selectedDataset || generateReport.isPending}>
                {generateReport.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Generate
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {loadingReports ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : reports && reports.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {reports.map((report) => (
            <ReportCard key={report.id} report={report} onDelete={(e) => handleDelete(report.id, e)} />
          ))}
        </div>
      ) : (
        <Card className="glass-card border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <FileText className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
            <h3 className="text-xl font-medium">No reports yet</h3>
            <p className="text-muted-foreground mt-2 max-w-md">Generate your first AI report from an analyzed dataset to get strategic insights.</p>
            <Button className="mt-6" onClick={() => setIsGenerateOpen(true)}>
              Generate Report
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ReportCard({ report, onDelete }: { report: any, onDelete: (e: React.MouseEvent) => void }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Card className="glass-card hover:border-primary/50 transition-colors cursor-pointer flex flex-col" onClick={() => setIsOpen(true)}>
        <CardHeader>
          <div className="flex justify-between items-start">
            <Badge variant={report.status === 'completed' ? 'default' : 'secondary'} className={report.status === 'generating' ? 'animate-pulse' : ''}>
              {report.status}
            </Badge>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={onDelete}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
          <CardTitle className="line-clamp-2 mt-2">{report.title}</CardTitle>
          <CardDescription>Source: {report.datasetName}</CardDescription>
        </CardHeader>
        <CardContent className="flex-1">
          <p className="text-sm text-muted-foreground line-clamp-3">
            {report.executiveSummary}
          </p>
        </CardContent>
        <CardFooter className="border-t border-border pt-4 flex justify-between text-xs text-muted-foreground">
          <span>{format(new Date(report.createdAt), 'MMM d, yyyy')}</span>
          <span className="flex items-center"><TrendingUp className="w-3 h-3 mr-1"/> {report.trends?.length || 0} Trends</span>
        </CardFooter>
      </Card>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between pr-8">
              <Badge>{report.status}</Badge>
              <Button size="sm" variant="outline"><Download className="w-4 h-4 mr-2" /> Export PDF</Button>
            </div>
            <DialogTitle className="text-2xl mt-4">{report.title}</DialogTitle>
            <DialogDescription>Based on {report.datasetName} • Generated {format(new Date(report.createdAt), 'MMMM d, yyyy')}</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-8 py-4">
            <section>
              <h3 className="text-lg font-semibold flex items-center mb-3"><FileText className="w-5 h-5 mr-2 text-primary" /> Executive Summary</h3>
              <p className="text-muted-foreground leading-relaxed bg-muted/30 p-4 rounded-lg border border-border">
                {report.executiveSummary}
              </p>
            </section>

            <div className="grid md:grid-cols-2 gap-6">
              <section>
                <h3 className="text-lg font-semibold flex items-center mb-3"><TrendingUp className="w-5 h-5 mr-2 text-accent" /> Key Trends</h3>
                <div className="space-y-3">
                  {report.trends?.map((trend: any, i: number) => (
                    <Card key={i} className="bg-card shadow-sm border-white/5">
                      <CardContent className="p-4 flex items-start gap-3">
                        <div className={`mt-0.5 p-1.5 rounded-full ${trend.direction === 'up' ? 'bg-chart-3/20 text-chart-3' : trend.direction === 'down' ? 'bg-destructive/20 text-destructive' : 'bg-muted text-muted-foreground'}`}>
                          {trend.direction === 'up' ? <ArrowUpRight className="w-4 h-4" /> : trend.direction === 'down' ? <ArrowDownRight className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">{trend.title}</h4>
                          <p className="text-xs text-muted-foreground mt-1">{trend.description}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {(!report.trends || report.trends.length === 0) && <p className="text-sm text-muted-foreground">No significant trends identified.</p>}
                </div>
              </section>

              <section>
                <h3 className="text-lg font-semibold flex items-center mb-3"><AlertCircle className="w-5 h-5 mr-2 text-destructive" /> Anomalies</h3>
                <div className="space-y-3">
                  {report.anomalyInsights?.map((anomaly: any, i: number) => (
                    <Card key={i} className="bg-card shadow-sm border-white/5 border-l-2 border-l-destructive">
                      <CardContent className="p-4">
                        <h4 className="font-medium text-sm">{anomaly.title}</h4>
                        <p className="text-xs text-muted-foreground mt-1">{anomaly.description}</p>
                        <div className="mt-3 text-xs bg-muted/50 p-2 rounded border border-border">
                          <span className="font-semibold">Impact:</span> {anomaly.explanation}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {(!report.anomalyInsights || report.anomalyInsights.length === 0) && <p className="text-sm text-muted-foreground">No critical anomalies found.</p>}
                </div>
              </section>
            </div>

            <section>
              <h3 className="text-lg font-semibold flex items-center mb-3"><Lightbulb className="w-5 h-5 mr-2 text-chart-5" /> Strategic Recommendations</h3>
              <div className="grid gap-3">
                {report.recommendations?.map((rec: any, i: number) => (
                  <div key={i} className="flex items-start gap-4 p-4 rounded-lg border border-border bg-card">
                    <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs">
                      {i + 1}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-medium">{rec.title}</h4>
                        <Badge variant={rec.priority === 'high' ? 'destructive' : rec.priority === 'medium' ? 'default' : 'secondary'} className="text-[10px]">
                          {rec.priority} priority
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{rec.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
