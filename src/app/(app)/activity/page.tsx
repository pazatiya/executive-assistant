import { PageHeader, PageBody } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { loadAppContext } from "@/lib/app-context";
import { listActivity } from "@/lib/services/activity";
import { formatDateTime } from "@/lib/utils";
import { searchUsageThisMonth } from "@/lib/services/web-research";
import { listBackgroundTasks } from "@/lib/services/background-tasks";
import { StopBackgroundButton } from "@/components/tasks/stop-background-button";

export const dynamic = "force-dynamic";

const RESULT: Record<string, string> = { success: "הצלחה", failure: "כשל", info: "מידע", waiting: "ממתין" };

export default async function ActivityPage() {
  const { user } = await loadAppContext();
  const logs = await listActivity(user.id, { limit: 300 });
  const bg = await listBackgroundTasks(user.id, { limit: 15 });
  const usage = await searchUsageThisMonth().catch(() => null);

  return (
    <>
      <PageHeader
        title="מרכז פעילות"
        description="יומן audit מלא: כל פעולה, מי ביצע, האם אוטומטית, סיכון, סטטוס אישור ותוצאה."
      />
      <PageBody>
        {usage && usage.requests > 0 && (
          <p className="mb-3 text-xs text-muted-foreground">
            חיפושי אינטרנט החודש: {usage.queries.toLocaleString("he-IL")} שאילתות מתוך {usage.free.toLocaleString("he-IL")} חינמיות
            ({usage.requests} בקשות
            {usage.requests > 0 ? `, בממוצע ${(usage.queries / usage.requests).toFixed(1)} שאילתות לבקשה` : ""}).
          </p>
        )}
        {bg.length > 0 && (
          <Card className="mb-4 p-4">
            <h2 className="mb-3 text-sm font-bold">משימות ברקע</h2>
            <div className="divide-y">
              {bg.map((t) => {
                const done = t.plan.filter((p) => p.status === "done").length;
                const running = t.status === "in_progress";
                return (
                  <div key={t.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{t.title}</span>
                        <span
                          className={
                            running
                              ? "text-xs text-warning"
                              : t.status === "completed"
                                ? "text-xs text-success"
                                : "text-xs text-destructive"
                          }
                        >
                          {running ? "רצה כעת" : t.status === "completed" ? "הושלמה" : "נעצרה / נכשלה"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          שלב {Math.min(done + (running ? 1 : 0), t.plan.length)}/{t.plan.length} · {formatDateTime(t.updatedAt)}
                        </span>
                      </div>
                      {t.outcome && (
                        <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{t.outcome.slice(0, 600)}</p>
                      )}
                    </div>
                    {running && <StopBackgroundButton taskId={t.id} />}
                  </div>
                );
              })}
            </div>
          </Card>
        )}
        <Card className="overflow-hidden">
          <div className="max-h-[calc(100vh-220px)] overflow-auto">
            <table className="min-w-[760px] w-full text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b text-right text-xs text-muted-foreground">
                  <th className="p-3 font-medium">זמן</th>
                  <th className="p-3 font-medium">פעולה</th>
                  <th className="p-3 font-medium">סוכן</th>
                  <th className="p-3 font-medium">כלי</th>
                  <th className="p-3 font-medium">סיכון</th>
                  <th className="p-3 font-medium">אישור</th>
                  <th className="p-3 font-medium">תוצאה</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-b last:border-0 align-top">
                    <td className="whitespace-nowrap p-3 text-xs text-muted-foreground">{formatDateTime(l.createdAt)}</td>
                    <td className="p-3">
                      {l.action}
                      {l.error && <div className="text-xs text-destructive">{l.error}</div>}
                    </td>
                    <td className="p-3 text-xs">{l.agent}</td>
                    <td className="p-3 text-xs text-muted-foreground">{l.tool ?? "—"}</td>
                    <td className="p-3">
                      {l.riskLevel === "none" ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : (
                        <Badge variant={l.riskLevel as "green" | "yellow" | "red"}>{l.riskLevel.toUpperCase()}</Badge>
                      )}
                    </td>
                    <td className="p-3 text-xs">
                      {l.approvalStatus === "not_required" ? (
                        <span className="text-muted-foreground">לא נדרש</span>
                      ) : (
                        <span>
                          {l.approvalStatus}
                          {l.approvedBy ? ` · ${l.approvedBy}` : ""}
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <span
                        className={
                          l.result === "failure"
                            ? "text-destructive"
                            : l.result === "waiting"
                              ? "text-warning"
                              : l.result === "success"
                                ? "text-success"
                                : "text-muted-foreground"
                        }
                      >
                        {RESULT[l.result]}
                      </span>
                      {l.autoExecuted && <span className="mr-1 text-xs text-muted-foreground"> (אוטו׳)</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </PageBody>
    </>
  );
}
