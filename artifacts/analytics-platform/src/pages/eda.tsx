import { useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useListDatasets, useGetAnalysis, useCleanDataset, getGetAnalysisQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, BarChart2, Hash, AlertTriangle, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export default function Eda() {
  const [location] = useLocation();
  const searchParams = new URLSearchParams(location.split('?')[1] || '');
  const initialDatasetId = searchParams.get('dataset');
  
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>(initialDatasetId || "");
  
  const { data: datasets, isLoading: loadingDatasets } = useListDatasets();
  const datasetIdNum = selectedDatasetId ? parseInt(selectedDatasetId, 10) : 0;
  
  const { data: analysis, isLoading: loadingAnalysis } = useGetAnalysis(datasetIdNum, {
    query: { enabled: !!datasetIdNum, queryKey: getGetAnalysisQueryKey(datasetIdNum) }
  });
  
  const cleanDataset = useCleanDataset();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleClean = () => {
    if (!datasetIdNum) return;
    cleanDataset.mutate(
      { id: datasetIdNum },
      {
        onSuccess: (result) => {
          toast({ 
            title: "Data Cleaned Successfully", 
            description: `Removed ${result.duplicatesRemoved} duplicates and filled ${result.missingValuesFilled} missing values.` 
          });
          queryClient.invalidateQueries({ queryKey: getGetAnalysisQueryKey(datasetIdNum) });
        },
        onError: () => {
          toast({ title: "Cleaning Failed", variant: "destructive" });
        }
      }
    );
  };

  const analyzedDatasets = datasets?.filter(d => d.status === 'analyzed') || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Exploratory Data Analysis</h1>
          <p className="text-muted-foreground mt-1">Deep dive into your dataset's structure and quality.</p>
        </div>
        <div className="flex items-center gap-4">
          <Select value={selectedDatasetId} onValueChange={setSelectedDatasetId}>
            <SelectTrigger className="w-[280px] bg-card">
              <SelectValue placeholder="Select a dataset to analyze" />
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
          
          <Button 
            onClick={handleClean} 
            disabled={!datasetIdNum || cleanDataset.isPending}
            className="shadow-lg shadow-primary/20"
          >
            {cleanDataset.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Clean Data
          </Button>
        </div>
      </div>

      {!selectedDatasetId ? (
        <Card className="glass-card border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <BarChart2 className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
            <h3 className="text-xl font-medium">Select a dataset</h3>
            <p className="text-muted-foreground mt-2 max-w-md">Choose an analyzed dataset from the dropdown above to view its distributions, correlations, and summary statistics.</p>
          </CardContent>
        </Card>
      ) : loadingAnalysis ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : analysis ? (
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-card border border-border">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="distributions">Distributions</TabsTrigger>
            <TabsTrigger value="anomalies">Anomalies</TabsTrigger>
          </TabsList>
          
          <TabsContent value="overview" className="space-y-6">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle>Column Information</CardTitle>
                <CardDescription>Data types, missing values, and unique counts</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Column Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Missing</TableHead>
                      <TableHead>Unique</TableHead>
                      <TableHead>Sample Values</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {analysis.columnInfo.map((col, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium">{col.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs bg-muted/50">{col.dataType}</Badge>
                        </TableCell>
                        <TableCell>
                          {col.missingCount > 0 ? (
                            <span className="flex items-center text-destructive text-sm font-medium">
                              <AlertTriangle className="h-3 w-3 mr-1" /> {col.missingCount}
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-sm">0</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center text-sm font-medium">
                            <Hash className="h-3 w-3 mr-1 text-muted-foreground" /> {col.uniqueCount}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                          {col.sampleValues?.join(", ") || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="distributions">
            <div className="grid gap-6 md:grid-cols-2">
              {Object.entries(analysis.distributions || {}).map(([colName, data]: [string, any], idx) => {
                // Ensure data is array for recharts
                const chartData = Array.isArray(data) ? data : [];
                return (
                  <Card key={idx} className="glass-card">
                    <CardHeader>
                      <CardTitle className="text-base">{colName}</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[250px]">
                      {chartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={chartData}>
                            <XAxis dataKey="bin" tick={{fontSize: 12}} tickLine={false} axisLine={false} />
                            <YAxis tick={{fontSize: 12}} tickLine={false} axisLine={false} />
                            <Tooltip 
                              contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
                              itemStyle={{ color: 'hsl(var(--primary))' }}
                              cursor={{ fill: 'hsl(var(--muted))' }}
                            />
                            <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                          Distribution data not available
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="anomalies">
             <Card className="glass-card">
              <CardHeader>
                <CardTitle>Detected Anomalies</CardTitle>
                <CardDescription>Statistical outliers requiring attention</CardDescription>
              </CardHeader>
              <CardContent>
                {analysis.anomalies && analysis.anomalies.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Column</TableHead>
                        <TableHead>Row Index</TableHead>
                        <TableHead>Value</TableHead>
                        <TableHead>Anomaly Score</TableHead>
                        <TableHead>Description</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {analysis.anomalies.map((anomaly, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium">{anomaly.column}</TableCell>
                          <TableCell className="font-mono text-xs">{anomaly.rowIndex}</TableCell>
                          <TableCell className="font-mono text-xs text-destructive">{anomaly.value}</TableCell>
                          <TableCell>
                            <Badge variant={anomaly.score > 0.8 ? "destructive" : "secondary"}>
                              {anomaly.score.toFixed(2)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{anomaly.description}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <CheckCircle className="h-12 w-12 mx-auto mb-4 text-chart-3 opacity-50" />
                    No significant anomalies detected in this dataset.
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      ) : null}
    </div>
  );
}

// Temporary mock icon since CheckCircle isn't imported
function CheckCircle(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>;
}