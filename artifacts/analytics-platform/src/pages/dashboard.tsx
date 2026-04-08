import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useGetDashboardSummary, useGetRecentInsights, useGetDashboardActivity } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaChart, Area, ResponsiveContainer, XAxis, Tooltip } from "recharts";
import { Database, AlertTriangle, FileText, Activity, AlertCircle, TrendingUp, CheckCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary();
  const { data: insights, isLoading: loadingInsights } = useGetRecentInsights();
  const { data: activities, isLoading: loadingActivity } = useGetDashboardActivity();

  if (loadingSummary || loadingInsights || loadingActivity) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <p className="text-muted-foreground mt-1">Platform metrics and recent AI insights.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Active Datasets"
          value={summary?.totalDatasets.toString() || "0"}
          icon={<Database className="h-4 w-4 text-primary" />}
          description="Across all sources"
        />
        <MetricCard
          title="Rows Processed"
          value={(summary?.totalRowsProcessed || 0).toLocaleString()}
          icon={<Activity className="h-4 w-4 text-accent" />}
          description="Total data volume"
        />
        <MetricCard
          title="Anomalies Detected"
          value={summary?.anomaliesDetected.toString() || "0"}
          icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
          description="Requires attention"
        />
        <MetricCard
          title="Reports Generated"
          value={summary?.reportsGenerated.toString() || "0"}
          icon={<FileText className="h-4 w-4 text-chart-3" />}
          description="In the last 30 days"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-7">
        {/* Charts */}
        <Card className="md:col-span-4 glass-card">
          <CardHeader>
            <CardTitle>Data Processing Volume</CardTitle>
            <CardDescription>Rows processed over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {summary?.rowsTrend && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.rowsTrend}>
                  <defs>
                    <linearGradient id="colorRows" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" hide />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                  />
                  <Area type="monotone" dataKey="value" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorRows)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Recent Insights */}
        <Card className="md:col-span-3 glass-card">
          <CardHeader>
            <CardTitle>AI Insights</CardTitle>
            <CardDescription>Recent findings across your datasets</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {insights?.map((insight) => (
              <div key={insight.id} className="flex items-start gap-4 border-b border-border pb-4 last:border-0 last:pb-0">
                <div className="mt-1">
                  {insight.type === 'anomaly' && <AlertCircle className="h-5 w-5 text-destructive" />}
                  {insight.type === 'trend' && <TrendingUp className="h-5 w-5 text-accent" />}
                  {insight.type === 'recommendation' && <CheckCircle className="h-5 w-5 text-chart-3" />}
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium leading-none">{insight.title}</p>
                    <Badge variant={insight.severity === 'critical' ? 'destructive' : insight.severity === 'warning' ? 'secondary' : 'outline'}>
                      {insight.severity}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {insight.description}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono mt-2">
                    Source: {insight.datasetName}
                  </p>
                </div>
              </div>
            ))}
            {(!insights || insights.length === 0) && (
              <div className="text-center text-sm text-muted-foreground py-8">
                No recent insights found.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Activity Timeline */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-8 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
            {activities?.map((activity, index) => (
              <div key={activity.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                {/* Timeline dot */}
                <div className="flex items-center justify-center w-10 h-10 rounded-full border border-border bg-card shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 text-primary">
                  <Activity className="h-4 w-4" />
                </div>
                
                {/* Content */}
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-lg border border-border bg-card shadow-sm">
                  <div className="flex items-center justify-between space-x-2 mb-1">
                    <div className="font-bold text-sm text-foreground">{activity.action}</div>
                    <time className="font-mono text-xs font-medium text-muted-foreground">
                      {format(new Date(activity.timestamp), 'MMM d, HH:mm')}
                    </time>
                  </div>
                  <div className="text-sm text-muted-foreground">{activity.description}</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MetricCard({ title, value, icon, description }: { title: string; value: string; icon: React.ReactNode; description: string }) {
  return (
    <Card className="glass-card hover:bg-card/90 transition-colors">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold font-mono">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{description}</p>
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-[200px]" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-[120px] w-full" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-7">
        <Skeleton className="md:col-span-4 h-[400px]" />
        <Skeleton className="md:col-span-3 h-[400px]" />
      </div>
    </div>
  );
}
