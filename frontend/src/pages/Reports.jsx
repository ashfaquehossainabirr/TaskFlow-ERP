import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  FolderKanban,
  ListChecks,
  Receipt,
  RefreshCw,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import api from '../api/axios';
import PageShell from '../components/PageShell';
import DonutChart from '../components/DonutChart';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { formatDay } from '../utils/date';

/* ---------- helpers ---------- */
const compact = (n) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(n) || 0);
const full = (n) => (Number(n) || 0).toLocaleString();
const usd = (n) => `$${compact(n)}`;
const bdt = (n) => `৳${compact(n)}`;
const signed = (n) => `${n < 0 ? '-' : ''}${compact(Math.abs(n))}`;
const pretty = (s = '') => String(s).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const fmtDate = (value) => formatDay(value, { month: 'short', day: 'numeric', year: 'numeric' });

const PROJECT_COLORS = {
  planning: 'var(--text-info)',
  active: 'var(--status-progress)',
  'on-hold': 'var(--status-hold)',
  completed: 'var(--status-delivered)',
  cancelled: 'var(--status-cancelled)',
};
const TASK_COLORS = {
  todo: 'var(--status-todo)',
  'in-progress': 'var(--status-progress)',
  hold: 'var(--status-hold)',
  delivered: 'var(--status-delivered)',
  cancelled: 'var(--status-cancelled)',
};
const PRIORITY_COLORS = { low: 'var(--status-na)', medium: 'var(--text-info)', high: 'var(--status-hold)', urgent: 'var(--status-cancelled)' };
const ATT_COLORS = {
  present: 'var(--status-delivered)',
  late: 'var(--status-hold)',
  'half-day': 'var(--text-info)',
  absent: 'var(--status-cancelled)',
  leave: 'var(--status-progress)',
  holiday: 'var(--status-na)',
};
const INVOICE_COLORS = {
  paid: 'var(--status-delivered)',
  sent: 'var(--status-progress)',
  overdue: 'var(--status-cancelled)',
  draft: 'var(--status-na)',
  cancelled: 'var(--status-hold)',
};

const SECTIONS = [
  { id: 'rp-summary', label: 'Summary' },
  { id: 'rp-projects', label: 'Projects' },
  { id: 'rp-clients', label: 'Clients' },
  { id: 'rp-employees', label: 'Employees' },
  { id: 'rp-erp', label: 'ERP & Finance' },
];

/* ---------- building blocks ---------- */
function Panel({ title, subtitle, children, className = '' }) {
  return (
    <div className={`rp-panel ${className}`}>
      {(title || subtitle) && (
        <div className="rp-panel-head">
          {title && <h3 className="rp-panel-title">{title}</h3>}
          {subtitle && <p className="rp-panel-sub">{subtitle}</p>}
        </div>
      )}
      {children}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub, color = 'var(--accent-cyan)' }) {
  return (
    <div className="rp-kpi" style={{ '--kc': color }}>
      <span className="rp-kpi-icon">
        <Icon size={18} />
      </span>
      <div className="rp-kpi-body">
        <span className="rp-kpi-label">{label}</span>
        <span className="rp-kpi-value mono">{value}</span>
        {sub && <span className="rp-kpi-sub">{sub}</span>}
      </div>
    </div>
  );
}

function SectionHead({ id, icon: Icon, title, hint }) {
  return (
    <div className="rp-sec-head" id={id}>
      <span className="rp-sec-icon">
        <Icon size={18} />
      </span>
      <div>
        <h2 className="rp-sec-title">{title}</h2>
        {hint && <p className="rp-sec-hint">{hint}</p>}
      </div>
    </div>
  );
}

function Empty({ children = 'No data yet' }) {
  return <div className="rp-empty">{children}</div>;
}

function Chip({ color, children }) {
  return (
    <span className="rp-chip" style={{ '--cc': color }}>
      <i /> {children}
    </span>
  );
}

function ProgressBar({ value, color = 'var(--accent-cyan)' }) {
  const v = Math.max(0, Math.min(100, value || 0));
  return (
    <div className="rp-progress" title={`${v}%`}>
      <div className="rp-progress-track">
        <div className="rp-progress-fill" style={{ width: `${v}%`, background: color }} />
      </div>
      <span className="mono">{v}%</span>
    </div>
  );
}

function DonutWithLegend({ segments, centerLabel, centerSub }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (!total) return <Empty />;
  return (
    <div className="rp-donut">
      <DonutChart segments={segments} size={150} thickness={20} centerLabel={centerLabel} centerSubLabel={centerSub} />
      <ul className="rp-legend">
        {segments.map((s) => (
          <li key={s.label}>
            <i style={{ background: s.color }} />
            <span className="rp-legend-label">{s.label}</span>
            <span className="mono rp-legend-val">{full(s.value)}</span>
            <span className="rp-legend-pct mono">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HBars({ items, format = full, color = 'var(--accent-cyan)' }) {
  if (!items?.length) return <Empty />;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="rp-hbars">
      {items.map((i) => (
        <li key={i.label}>
          <div className="rp-hbar-top">
            <span className="rp-hbar-label">{i.label}</span>
            <span className="mono rp-hbar-val">{format(i.value)}</span>
          </div>
          <div className="rp-progress-track">
            <div className="rp-progress-fill" style={{ width: `${(i.value / max) * 100}%`, background: i.color || color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function StackedBar({ segments }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (!total) return <Empty>No attendance marked this month</Empty>;
  return (
    <>
      <div className="rp-stack" role="img" aria-label="Attendance breakdown">
        {segments
          .filter((s) => s.value > 0)
          .map((s) => (
            <span key={s.label} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} title={`${s.label}: ${s.value}`} />
          ))}
      </div>
      <ul className="rp-legend rp-legend-inline">
        {segments.map((s) => (
          <li key={s.label}>
            <i style={{ background: s.color }} />
            <span className="rp-legend-label">{s.label}</span>
            <span className="mono rp-legend-val">{s.value}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Funnel({ stages }) {
  const max = Math.max(...stages.map((s) => s.count), 1);
  if (!stages.some((s) => s.count)) return <Empty>No leads yet</Empty>;
  const color = (st) => (st === 'won' ? 'var(--status-delivered)' : st === 'lost' ? 'var(--status-cancelled)' : 'var(--accent-cyan)');
  return (
    <ul className="rp-funnel">
      {stages.map((s, i) => (
        <li key={s.status}>
          <span className="rp-funnel-label">{pretty(s.status)}</span>
          <div className="rp-funnel-track">
            <div
              className="rp-funnel-bar"
              style={{ width: `${Math.max((s.count / max) * 100, s.count ? 6 : 0)}%`, background: color(s.status), opacity: s.status === 'won' || s.status === 'lost' ? 1 : 1 - i * 0.12 }}
            />
          </div>
          <span className="mono rp-funnel-val">{s.count}</span>
        </li>
      ))}
    </ul>
  );
}

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

function RevenueChart({ series }) {
  const [ref, width] = useWidth();
  const W = Math.max(width, 280);
  const H = W < 480 ? 220 : 260;
  const pad = { l: W < 480 ? 38 : 46, r: 8, t: 12, b: 28 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const max = Math.max(...series.flatMap((s) => [s.revenue, s.expenses]), 1);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => max * t);
  const groupW = innerW / series.length;
  const barW = Math.max(6, Math.min(30, groupW / 2 - 6));
  const y = (v) => pad.t + innerH - (v / max) * innerH;
  return (
    <div ref={ref} className="rp-chart-wrap">
      {width > 0 && (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="rp-chart" role="img" aria-label="Revenue versus expenses for the last six months">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border-hairline-soft)" strokeDasharray={t ? '3 4' : '0'} />
              <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--text-muted)">
                {compact(t)}
              </text>
            </g>
          ))}
          {series.map((s, i) => {
            const cx = pad.l + groupW * i + groupW / 2;
            return (
              <g key={s.key}>
                <rect x={cx - barW - 2} y={y(s.revenue)} width={barW} height={Math.max(innerH - (y(s.revenue) - pad.t), 0)} rx="4" fill="var(--accent-cyan)">
                  <title>{`${s.label} revenue: ${full(s.revenue)}`}</title>
                </rect>
                <rect x={cx + 2} y={y(s.expenses)} width={barW} height={Math.max(innerH - (y(s.expenses) - pad.t), 0)} rx="4" fill="var(--status-hold)">
                  <title>{`${s.label} expenses: ${full(s.expenses)}`}</title>
                </rect>
                <text x={cx} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--text-secondary)">
                  {s.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

function DataTable({ columns, rows, template, empty = 'No data yet' }) {
  if (!rows?.length) return <Empty>{empty}</Empty>;
  return (
    <div className="rp-table" style={{ '--cols': template }}>
      <div className="rp-trow rp-thead">
        {columns.map((c) => (
          <span key={c.key} style={{ textAlign: c.align }}>
            {c.label}
          </span>
        ))}
      </div>
      {rows.map((r, idx) => (
        <div className="rp-trow" key={r.id || idx}>
          {columns.map((c) => (
            <div key={c.key} data-label={c.label} className="rp-tcell" style={{ textAlign: c.align }}>
              {c.render ? c.render(r) : r[c.key]}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ---------- page ---------- */
export default function Reports() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [active, setActive] = useState(SECTIONS[0].id);
  const observer = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports/overview');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load the analysis report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!data) return undefined;
    observer.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.dataset.section);
        });
      },
      { rootMargin: '-25% 0px -65% 0px' }
    );
    SECTIONS.forEach((s) => {
      const el = document.querySelector(`[data-section="${s.id}"]`);
      if (el) observer.current.observe(el);
    });
    return () => observer.current?.disconnect();
  }, [data]);

  const goTo = (id) => {
    setActive(id);
    document.querySelector(`[data-section="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const projectSegments = useMemo(
    () => Object.entries(data?.projects.byStatus || {}).map(([k, v]) => ({ label: pretty(k), value: v, color: PROJECT_COLORS[k] || 'var(--status-na)' })),
    [data]
  );
  const taskSegments = useMemo(
    () => Object.entries(data?.tasks.byStatus || {}).map(([k, v]) => ({ label: pretty(k), value: v, color: TASK_COLORS[k] || 'var(--status-na)' })),
    [data]
  );

  const fin = data?.finance;
  const isAdmin = user?.role === 'admin';
  const updated = data ? new Date(data.generatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '';

  return (
    <PageShell
      title="Analysis Reports"
      subtitle={isAdmin ? 'Company-wide analysis of projects, clients, employees and ERP finances.' : 'Analysis of projects, clients, your team and ERP operations.'}
      actions={
        <button type="button" className="rp-refresh" onClick={load} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'rp-spin' : ''} /> Refresh
        </button>
      }
    >
      {loading && !data ? (
        <div style={{ padding: '80px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner size="lg" label="Building report" />
        </div>
      ) : error && !data ? (
        <div className="rp-error">
          <AlertTriangle size={18} /> {error}
          <button type="button" className="rp-refresh" onClick={load}>
            Try again
          </button>
        </div>
      ) : data ? (
        <div className="rp">
          <nav className="rp-nav" aria-label="Report sections">
            <div className="rp-nav-scroll">
              {SECTIONS.map((s) => (
                <button key={s.id} type="button" className={`rp-tab${active === s.id ? ' is-active' : ''}`} onClick={() => goTo(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
            <span className="rp-meta">
              <span className="rp-scope">{data.scope === 'company' ? 'Company-wide' : 'Your team'}</span>
              <span className="rp-updated">Updated {updated}</span>
            </span>
          </nav>

          {/* ---------- Summary ---------- */}
          <section data-section="rp-summary" className="rp-section">
            <SectionHead id="rp-summary-h" icon={ListChecks} title="Summary" hint="The most important numbers across the business" />
            <div className="rp-kpis">
              <Kpi icon={FolderKanban} color="var(--status-progress)" label="Active projects" value={data.projects.byStatus.active || 0} sub={`${data.projects.total} total · ${data.projects.overdue} overdue`} />
              <Kpi icon={CheckCircle2} color="var(--status-delivered)" label="Task completion" value={`${data.tasks.completionRate}%`} sub={`${full(data.tasks.total)} tasks · ${data.tasks.overdue} overdue`} />
              <Kpi icon={Briefcase} color="var(--accent-cyan)" label="Active clients" value={data.clients.active} sub={`${data.clients.total} total · ${data.clients.newThisMonth} new this month`} />
              <Kpi icon={Users} color="var(--text-info)" label={data.scope === 'company' ? 'Team members' : 'My team'} value={data.employees.headcount} sub={`${data.employees.attendance.rate}% attendance this month`} />
              {fin ? (
                <>
                  <Kpi icon={TrendingUp} color="var(--status-delivered)" label="Revenue · 6 months" value={usd(fin.revenue6m)} sub={`${fin.invoices.collectionRate}% collection rate`} />
                  <Kpi icon={fin.net6m >= 0 ? TrendingUp : TrendingDown} color={fin.net6m >= 0 ? 'var(--status-delivered)' : 'var(--status-cancelled)'} label="Net result · 6 months" value={signed(fin.net6m)} sub="Revenue − expenses" />
                </>
              ) : (
                <>
                  <Kpi icon={Target} color="var(--status-hold)" label="Open leads" value={data.clients.leads.openCount} sub={`${data.clients.leads.conversionRate}% win rate`} />
                  <Kpi icon={CalendarCheck} color="var(--status-delivered)" label="Attendance rate" value={`${data.employees.attendance.rate}%`} sub="This month" />
                </>
              )}
            </div>
          </section>

          {/* ---------- Projects ---------- */}
          <section data-section="rp-projects" className="rp-section">
            <SectionHead id="rp-projects-h" icon={FolderKanban} title="Projects" hint="Status, delivery progress and deadlines" />
            <div className="rp-grid rp-grid-2">
              <Panel title="Status distribution" subtitle={`${data.projects.total} projects`}>
                <DonutWithLegend segments={projectSegments} centerLabel={data.projects.total} centerSub="projects" />
              </Panel>
              <Panel title="Delivery health">
                <div className="rp-mini-kpis">
                  <div>
                    <span className="rp-mini-label">Avg. progress</span>
                    <span className="rp-mini-value mono">{data.projects.avgProgress}%</span>
                    <ProgressBar value={data.projects.avgProgress} color="var(--status-progress)" />
                  </div>
                  <div>
                    <span className="rp-mini-label">Milestones done</span>
                    <span className="rp-mini-value mono">
                      {data.projects.milestones.done}
                      <small>/{data.projects.milestones.total}</small>
                    </span>
                    <ProgressBar value={Math.round((data.projects.milestones.done / Math.max(data.projects.milestones.total, 1)) * 100)} color="var(--status-delivered)" />
                  </div>
                  <div>
                    <span className="rp-mini-label">Overdue projects</span>
                    <span className="rp-mini-value mono" style={{ color: data.projects.overdue ? 'var(--status-cancelled)' : 'var(--text-primary)' }}>
                      {data.projects.overdue}
                    </span>
                    <span className="rp-mini-note">Past target end date</span>
                  </div>
                </div>
              </Panel>
            </div>
            <Panel title="Project progress" subtitle="Delivered tasks versus total (cancelled excluded)">
              <DataTable
                template="minmax(180px,2fr) 110px minmax(150px,1.4fr) 90px 100px 110px"
                empty="No projects yet"
                columns={[
                  {
                    key: 'name',
                    label: 'Project',
                    render: (r) => (
                      <div className="rp-name">
                        <strong>{r.name}</strong>
                        {r.client && <span>{r.client}</span>}
                      </div>
                    ),
                  },
                  { key: 'status', label: 'Status', render: (r) => <Chip color={PROJECT_COLORS[r.status]}>{pretty(r.status)}</Chip> },
                  { key: 'progress', label: 'Progress', render: (r) => <ProgressBar value={r.progress} color={PROJECT_COLORS[r.status] || 'var(--accent-cyan)'} /> },
                  { key: 'tasks', label: 'Tasks', align: 'right', render: (r) => <span className="mono">{r.delivered}/{r.tasks}</span> },
                  { key: 'ms', label: 'Milestones', align: 'right', render: (r) => <span className="mono">{r.milestonesDone}/{r.milestonesTotal}</span> },
                  {
                    key: 'due',
                    label: 'Target end',
                    align: 'right',
                    render: (r) => (
                      <span className="mono" style={{ color: r.overdue ? 'var(--status-cancelled)' : undefined }}>
                        {fmtDate(r.targetEndDate)}
                      </span>
                    ),
                  },
                ]}
                rows={data.projects.rows}
              />
            </Panel>
          </section>

          {/* ---------- Clients ---------- */}
          <section data-section="rp-clients" className="rp-section">
            <SectionHead id="rp-clients-h" icon={Briefcase} title="Clients" hint="Client base, top accounts and the lead pipeline" />
            <div className="rp-kpis rp-kpis-4">
              <Kpi icon={Briefcase} label="Total clients" value={data.clients.total} sub={`${data.clients.active} active · ${data.clients.inactive} inactive`} />
              <Kpi icon={TrendingUp} color="var(--status-delivered)" label="New this month" value={data.clients.newThisMonth} />
              <Kpi icon={Target} color="var(--status-hold)" label="Open leads" value={data.clients.leads.openCount} sub={`${usd(data.clients.leads.pipelineValue)} pipeline`} />
              <Kpi icon={CheckCircle2} color="var(--status-progress)" label="Lead win rate" value={`${data.clients.leads.conversionRate}%`} sub={`${usd(data.clients.leads.wonValue)} won`} />
            </div>
            <div className="rp-grid rp-grid-2">
              <Panel title="Lead funnel" subtitle={`${data.clients.leads.total} leads in total`}>
                <Funnel stages={data.clients.leads.funnel} />
              </Panel>
              <div className="rp-stack-col">
                <Panel title="Clients by industry">
                  <HBars items={data.clients.byIndustry} color="var(--status-progress)" />
                </Panel>
                <Panel title="Lead sources">
                  <HBars items={data.clients.leads.bySource.map((s) => ({ ...s, label: pretty(s.label) }))} color="var(--accent-cyan)" />
                </Panel>
              </div>
            </div>
            <Panel title="Top clients" subtitle={fin ? 'Ranked by paid revenue' : 'Ranked by number of projects'}>
              <DataTable
                template={fin ? 'minmax(180px,2fr) 100px 90px 110px 110px 110px' : 'minmax(180px,2fr) 110px 100px'}
                empty="No clients yet"
                columns={[
                  {
                    key: 'name',
                    label: 'Client',
                    render: (r) => (
                      <div className="rp-name">
                        <strong>{r.name}</strong>
                        {r.company && <span>{r.company}</span>}
                      </div>
                    ),
                  },
                  { key: 'status', label: 'Status', render: (r) => <Chip color={r.status === 'active' ? 'var(--status-delivered)' : 'var(--status-na)'}>{pretty(r.status)}</Chip> },
                  { key: 'projects', label: 'Projects', align: 'right', render: (r) => <span className="mono">{r.projects}</span> },
                  ...(fin
                    ? [
                        { key: 'invoiced', label: 'Invoiced', align: 'right', render: (r) => <span className="mono">{usd(r.invoiced)}</span> },
                        { key: 'paid', label: 'Paid', align: 'right', render: (r) => <span className="mono" style={{ color: 'var(--status-delivered)' }}>{usd(r.paid)}</span> },
                        { key: 'outstanding', label: 'Outstanding', align: 'right', render: (r) => <span className="mono" style={{ color: r.outstanding ? 'var(--status-hold)' : undefined }}>{usd(r.outstanding)}</span> },
                      ]
                    : []),
                ]}
                rows={data.clients.top}
              />
            </Panel>
          </section>

          {/* ---------- Employees ---------- */}
          <section data-section="rp-employees" className="rp-section">
            <SectionHead id="rp-employees-h" icon={Users} title="Employees" hint={data.scope === 'company' ? 'Headcount, attendance and task performance' : 'Your team’s headcount, attendance and performance'} />
            <div className="rp-kpis rp-kpis-4">
              <Kpi icon={Users} color="var(--text-info)" label="Active members" value={data.employees.headcount} sub={Object.entries(data.employees.byRole).map(([r, n]) => `${n} ${r}`).join(' · ')} />
              <Kpi icon={CalendarCheck} color="var(--status-delivered)" label="Attendance rate" value={`${data.employees.attendance.rate}%`} sub={`${data.employees.attendance.marked} records this month`} />
              <Kpi icon={AlertTriangle} color="var(--status-cancelled)" label="Overdue tasks" value={data.tasks.overdue} sub="Open and past deadline" />
              <Kpi icon={CheckCircle2} color="var(--accent-cyan)" label="Task completion" value={`${data.tasks.completionRate}%`} sub={`${full(data.tasks.byStatus.delivered || 0)} delivered`} />
            </div>
            <div className="rp-grid rp-grid-2">
              <Panel title="Attendance this month" subtitle="Present + late + half-day ÷ working days marked">
                <StackedBar segments={Object.entries(data.employees.attendance.counts).map(([k, v]) => ({ label: pretty(k), value: v, color: ATT_COLORS[k] || 'var(--status-na)' }))} />
              </Panel>
              <Panel title="By department">
                <HBars items={data.employees.byDepartment} color="var(--text-info)" />
              </Panel>
            </div>
            <Panel title="Task performance" subtitle="Top members by delivered tasks">
              <DataTable
                template="minmax(180px,2fr) 90px 90px 90px 90px minmax(150px,1.3fr)"
                empty="No assigned tasks yet"
                columns={[
                  {
                    key: 'name',
                    label: 'Employee',
                    render: (r) => (
                      <div className="rp-name">
                        <strong>{r.name}</strong>
                        <span>{r.designation || pretty(r.role)}</span>
                      </div>
                    ),
                  },
                  { key: 'assigned', label: 'Assigned', align: 'right', render: (r) => <span className="mono">{r.assigned}</span> },
                  { key: 'delivered', label: 'Delivered', align: 'right', render: (r) => <span className="mono" style={{ color: 'var(--status-delivered)' }}>{r.delivered}</span> },
                  { key: 'open', label: 'Open', align: 'right', render: (r) => <span className="mono">{r.open}</span> },
                  { key: 'overdue', label: 'Overdue', align: 'right', render: (r) => <span className="mono" style={{ color: r.overdue ? 'var(--status-cancelled)' : undefined }}>{r.overdue}</span> },
                  { key: 'rate', label: 'Completion', render: (r) => <ProgressBar value={r.completionRate} color="var(--status-delivered)" /> },
                ]}
                rows={data.employees.top}
              />
            </Panel>
          </section>

          {/* ---------- ERP & Finance ---------- */}
          <section data-section="rp-erp" className="rp-section">
            <SectionHead id="rp-erp-h" icon={Wallet} title="ERP & Finance" hint={fin ? 'Operations, invoicing, expenses and payroll' : 'Task operations (financial reports are available to admins)'} />
            <div className="rp-grid rp-grid-2">
              <Panel title="Task status" subtitle={`${full(data.tasks.total)} tasks across all projects`}>
                <DonutWithLegend segments={taskSegments} centerLabel={`${data.tasks.completionRate}%`} centerSub="completed" />
              </Panel>
              <Panel title="Tasks by priority">
                <HBars items={['urgent', 'high', 'medium', 'low'].map((p) => ({ label: pretty(p), value: data.tasks.byPriority[p] || 0, color: PRIORITY_COLORS[p] }))} />
              </Panel>
            </div>

            {fin && (
              <>
                <div className="rp-kpis rp-kpis-5">
                  <Kpi icon={Receipt} color="var(--status-progress)" label="Billed" value={usd(fin.invoices.billedTotal)} sub="Sent, paid & overdue" />
                  <Kpi icon={CheckCircle2} color="var(--status-delivered)" label="Collected" value={usd(fin.invoices.paidTotal)} sub={`${fin.invoices.collectionRate}% collection`} />
                  <Kpi icon={Wallet} color="var(--status-hold)" label="Outstanding" value={usd(fin.invoices.outstandingTotal)} sub="Awaiting payment" />
                  <Kpi icon={AlertTriangle} color="var(--status-cancelled)" label="Overdue" value={usd(fin.invoices.overdueTotal)} sub={`${fin.invoices.overdueCount} invoices`} />
                  <Kpi icon={TrendingDown} color="var(--status-hold)" label="Expenses · 6 months" value={bdt(fin.expenses6m)} sub={`This month ${bdt(fin.thisMonth.expenses)}`} />
                </div>

                <Panel title="Revenue vs expenses" subtitle="Last 6 months · revenue counted when invoices are paid">
                  <div className="rp-chart-legend">
                    <span><i style={{ background: 'var(--accent-cyan)' }} /> Revenue</span>
                    <span><i style={{ background: 'var(--status-hold)' }} /> Expenses</span>
                  </div>
                  <RevenueChart series={fin.series} />
                  <div className="rp-net">
                    {fin.series.map((s) => (
                      <div key={s.key}>
                        <span>{s.label}</span>
                        <strong className="mono" style={{ color: s.net >= 0 ? 'var(--status-delivered)' : 'var(--status-cancelled)' }}>{signed(s.net)}</strong>
                      </div>
                    ))}
                  </div>
                  <p className="rp-foot">Net result per month (revenue − expenses), as recorded in the app.</p>
                </Panel>

                <div className="rp-grid rp-grid-3">
                  <Panel title="Invoices by status">
                    <HBars items={Object.entries(fin.invoices.byStatus).map(([k, v]) => ({ label: pretty(k), value: v, color: INVOICE_COLORS[k] }))} />
                  </Panel>
                  <Panel title="Expenses by category" subtitle="All time, top 6">
                    <HBars items={fin.expenseByCategory.map((c) => ({ ...c, label: pretty(c.label) }))} format={bdt} color="var(--status-hold)" />
                  </Panel>
                  <Panel title="Payroll" subtitle={`Month ${fin.payroll.month} · ${fin.payroll.employees} payslips`}>
                    {fin.payroll.employees ? (
                      <div className="rp-payroll">
                        <div>
                          <span className="rp-mini-label">Total net pay</span>
                          <span className="rp-mini-value mono">{bdt(fin.payroll.total)}</span>
                        </div>
                        <ProgressBar value={Math.round((fin.payroll.paid / Math.max(fin.payroll.total, 1)) * 100)} color="var(--status-delivered)" />
                        <div className="rp-payroll-row">
                          <span><i style={{ background: 'var(--status-delivered)' }} /> Paid</span>
                          <strong className="mono">{bdt(fin.payroll.paid)}</strong>
                        </div>
                        <div className="rp-payroll-row">
                          <span><i style={{ background: 'var(--status-hold)' }} /> Pending</span>
                          <strong className="mono">{bdt(fin.payroll.pending)}</strong>
                        </div>
                      </div>
                    ) : (
                      <Empty>No payroll generated this month</Empty>
                    )}
                  </Panel>
                </div>
              </>
            )}
          </section>
        </div>
      ) : null}

      <style>{css}</style>
    </PageShell>
  );
}

const css = `
  .rp { display: flex; flex-direction: column; gap: 36px; padding-bottom: 24px; }
  .rp-refresh {
    display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 10px; cursor: pointer;
    background: var(--bg-panel); border: 1px solid var(--border-hairline); color: var(--text-secondary);
    font-family: inherit; font-size: 13px; font-weight: 600;
  }
  .rp-refresh:hover:not(:disabled) { color: var(--accent-cyan); border-color: var(--accent-cyan-dim); }
  .rp-refresh:disabled { opacity: 0.6; cursor: default; }
  .rp-spin { animation: rp-spin 0.9s linear infinite; }
  @keyframes rp-spin { to { transform: rotate(360deg); } }
  .rp-error {
    display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 16px 18px; border-radius: 12px;
    background: var(--chip-overdue-bg); border: 1px solid var(--chip-overdue-border); color: var(--text-error);
  }

  /* sticky section nav */
  .rp-nav {
    position: sticky; top: 0; z-index: 20; display: flex; align-items: center; justify-content: space-between; gap: 16px;
    margin: 0 -4px; padding: 10px 4px; background: var(--bg-void); border-bottom: 1px solid var(--border-hairline-soft);
  }
  .rp-nav-scroll { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; min-width: 0; }
  .rp-nav-scroll::-webkit-scrollbar { display: none; }
  .rp-tab {
    flex: none; padding: 8px 14px; border-radius: 999px; cursor: pointer; white-space: nowrap;
    background: transparent; border: 1px solid transparent; color: var(--text-secondary);
    font-family: inherit; font-size: 13.5px; font-weight: 600;
  }
  /* Tabs: no lift / brightness from the global button hover, own soft cyan hover instead */
  .rp-nav .rp-tab:not(:disabled) {
    transition: color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
  }
  .rp-nav .rp-tab:not(:disabled):hover,
  .rp-nav .rp-tab:not(:disabled):active {
    transform: none;
    filter: none;
    color: var(--accent-cyan);
    background: color-mix(in srgb, var(--accent-cyan) 10%, var(--bg-panel));
    border-color: color-mix(in srgb, var(--accent-cyan) 38%, transparent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-cyan) 10%, transparent);
  }
  .rp-nav .rp-tab.is-active:not(:disabled):hover {
    background: color-mix(in srgb, var(--accent-cyan) 16%, var(--bg-panel));
    border-color: var(--accent-cyan);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-cyan) 16%, transparent);
  }
  .rp-nav .rp-tab:focus-visible { outline: 2px solid var(--accent-cyan); outline-offset: 2px; }
  .rp-tab.is-active { color: var(--accent-cyan); background: var(--bg-panel); border-color: var(--accent-cyan-dim); }
  .rp-meta { display: flex; align-items: center; gap: 10px; flex: none; font-size: 12px; color: var(--text-muted); }
  .rp-scope {
    padding: 4px 10px; border-radius: 999px; border: 1px solid var(--accent-cyan-dim); color: var(--accent-cyan);
    font-family: var(--font-mono); font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase;
  }

  /* sections */
  .rp-section { display: flex; flex-direction: column; gap: 16px; scroll-margin-top: 70px; }
  .rp-sec-head { display: flex; align-items: center; gap: 12px; margin-bottom: 2px; }
  .rp-sec-icon {
    width: 38px; height: 38px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center;
    color: var(--accent-cyan); background: var(--bg-inset); border: 1px solid var(--border-hairline-soft); flex: none;
  }
  .rp-sec-title { font-family: var(--font-display); font-size: 21px; font-weight: 700; margin: 0; }
  .rp-sec-hint { margin: 2px 0 0; font-size: 13px; color: var(--text-secondary); }

  /* kpis */
  .rp-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
  .rp-kpis-4 { grid-template-columns: repeat(4, 1fr); }
  .rp-kpis-5 { grid-template-columns: repeat(5, 1fr); }
  .rp-kpi {
    display: flex; gap: 12px; align-items: flex-start; min-width: 0; padding: 16px;
    background: var(--bg-panel); border: 1px solid var(--border-hairline-soft); border-radius: 14px;
  }
  .rp-kpi-icon {
    width: 36px; height: 36px; border-radius: 10px; flex: none; display: inline-flex; align-items: center; justify-content: center;
    color: var(--kc); background: color-mix(in srgb, var(--kc) 14%, transparent);
  }
  .rp-kpi-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .rp-kpi-label { font-size: 12px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
  .rp-kpi-value { font-size: 24px; font-weight: 700; line-height: 1.15; color: var(--text-primary); }
  .rp-kpi-sub { font-size: 12px; color: var(--text-secondary); overflow-wrap: anywhere; }

  /* grids & panels */
  .rp-grid { display: grid; gap: 16px; }
  .rp-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .rp-grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .rp-stack-col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
  .rp-panel { display: flex; flex-direction: column; min-width: 0; padding: 20px; background: var(--bg-panel); border: 1px solid var(--border-hairline-soft); border-radius: 14px; }
  .rp-panel-head { margin-bottom: 16px; }
  .rp-panel-title { font-family: var(--font-display); font-size: 16px; font-weight: 700; margin: 0; }
  .rp-panel-sub { margin: 3px 0 0; font-size: 12.5px; color: var(--text-muted); }
  .rp-empty { padding: 28px 12px; text-align: center; font-size: 13.5px; color: var(--text-muted); }
  .rp-foot { margin: 10px 0 0; font-size: 12px; color: var(--text-muted); }

  /* donut + legend */
  .rp-donut { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
  .rp-donut > div:first-child { margin: 0 auto; }
  .rp-legend { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; flex: 1; min-width: 170px; }
  .rp-legend li { display: flex; align-items: center; gap: 8px; font-size: 13.5px; }
  .rp-legend i { width: 10px; height: 10px; border-radius: 3px; flex: none; }
  .rp-legend-label { flex: 1; color: var(--text-secondary); min-width: 0; }
  .rp-legend-val { font-weight: 600; }
  .rp-legend-pct { width: 40px; text-align: right; color: var(--text-muted); font-size: 12px; }
  .rp-legend-inline { flex-direction: row; flex-wrap: wrap; gap: 8px 18px; margin-top: 16px; }
  .rp-legend-inline li { flex: none; }
  .rp-legend-inline .rp-legend-label { flex: none; }

  /* bars */
  .rp-hbars { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
  .rp-hbar-top { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 6px; font-size: 13.5px; }
  .rp-hbar-label { color: var(--text-secondary); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rp-hbar-val { font-weight: 600; }
  .rp-progress { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .rp-progress .mono { font-size: 12px; color: var(--text-secondary); width: 40px; text-align: right; flex: none; }
  .rp-progress-track { flex: 1; height: 8px; border-radius: 999px; background: var(--bg-inset); overflow: hidden; min-width: 0; }
  .rp-progress-fill { height: 100%; border-radius: 999px; transition: width 0.4s ease; }
  .rp-stack { display: flex; height: 22px; border-radius: 8px; overflow: hidden; background: var(--bg-inset); gap: 2px; }
  .rp-stack span { min-width: 4px; }

  /* funnel */
  .rp-funnel { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 14px; flex: 1; }
  .rp-funnel li { display: grid; grid-template-columns: 92px 1fr 36px; align-items: center; gap: 12px; font-size: 13.5px; }
  .rp-funnel-label { color: var(--text-secondary); }
  .rp-funnel-track { height: 26px; background: var(--bg-inset); border-radius: 8px; overflow: hidden; }
  .rp-funnel-bar { height: 100%; border-radius: 8px; transition: width 0.4s ease; }
  .rp-funnel-val { text-align: right; font-weight: 600; }

  /* mini stats */
  .rp-mini-kpis { display: grid; grid-template-columns: 1fr; gap: 20px; }
  .rp-mini-kpis > div, .rp-payroll > div:first-child { display: flex; flex-direction: column; gap: 6px; }
  .rp-mini-label { font-size: 12px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
  .rp-mini-value { font-size: 26px; font-weight: 700; line-height: 1.1; }
  .rp-mini-value small { font-size: 15px; color: var(--text-muted); font-weight: 500; }
  .rp-mini-note { font-size: 12px; color: var(--text-muted); }
  .rp-payroll { display: flex; flex-direction: column; gap: 14px; }
  .rp-payroll-row { display: flex; align-items: center; justify-content: space-between; font-size: 13.5px; color: var(--text-secondary); }
  .rp-payroll-row i, .rp-chart-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 8px; }

  /* chart */
  .rp-chart-wrap { width: 100%; min-width: 0; }
  .rp-chart { display: block; max-width: 100%; }
  .rp-chart-legend { display: flex; gap: 18px; margin-bottom: 8px; font-size: 13px; color: var(--text-secondary); }
  .rp-net { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border-hairline-soft); }
  .rp-net div { display: flex; flex-direction: column; gap: 2px; align-items: center; font-size: 12px; color: var(--text-muted); }
  .rp-net strong { font-size: 14px; }

  /* tables */
  .rp-table { display: flex; flex-direction: column; }
  .rp-trow { display: grid; grid-template-columns: var(--cols); gap: 14px; align-items: center; padding: 12px 6px; border-bottom: 1px solid var(--border-hairline-soft); }
  .rp-trow:last-child { border-bottom: none; }
  .rp-thead { padding-top: 0; font-size: 11.5px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
  .rp-tcell { min-width: 0; font-size: 13.5px; }
  .rp-name { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .rp-name strong { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rp-name span { font-size: 12px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rp-chip {
    display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;
    color: var(--cc); background: color-mix(in srgb, var(--cc) 14%, transparent);
  }
  .rp-chip i { width: 6px; height: 6px; border-radius: 50%; background: var(--cc); }

  /* laptop */
  @media (max-width: 1200px) {
    .rp-kpis-5 { grid-template-columns: repeat(3, 1fr); }
    .rp-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .rp-grid-3 > :last-child { grid-column: 1 / -1; }
  }
  /* Table rows become cards while there is no room for all columns. */
  @media (max-width: 1150px) {
    .rp-trow { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 16px; padding: 14px 14px; margin-bottom: 10px; border: 1px solid var(--border-hairline-soft); border-radius: 12px; background: var(--bg-inset); }
    .rp-trow:last-child { border-bottom: 1px solid var(--border-hairline-soft); }
    .rp-thead { display: none; }
    .rp-tcell:first-child { grid-column: 1 / -1; }
    .rp-tcell[data-label]:not(:first-child)::before {
      content: attr(data-label); display: block; margin-bottom: 4px;
      font-size: 11px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted);
    }
    .rp-tcell { text-align: left !important; }
    .rp-tcell .rp-progress { max-width: 100%; }
    .rp-trow .rp-progress-track { background: var(--bg-panel); }
  }
  /* tablet */
  @media (max-width: 900px) {
    .rp { gap: 30px; }
    .rp-kpis, .rp-kpis-4, .rp-kpis-5 { grid-template-columns: repeat(2, 1fr); }
    .rp-updated { display: none; }
  }
  @media (max-width: 700px) {
    .rp-grid-2, .rp-grid-3 { grid-template-columns: 1fr; }
    .rp-grid-3 > :last-child { grid-column: auto; }
  }
  /* mobile */
  @media (max-width: 560px) {
    .rp-section { gap: 14px; scroll-margin-top: 64px; }
    .rp-kpis, .rp-kpis-4, .rp-kpis-5 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .rp-kpi { flex-direction: column; gap: 10px; padding: 14px; }
    .rp-kpi-value { font-size: 21px; }
    .rp-trow { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .rp-panel { padding: 16px; }
    .rp-donut { flex-direction: column; align-items: stretch; gap: 18px; }
    .rp-donut > div:first-child { align-self: center; }
    .rp-sec-title { font-size: 19px; }
    .rp-funnel li { grid-template-columns: 78px 1fr 30px; gap: 8px; }
    .rp-net { grid-template-columns: repeat(3, 1fr); row-gap: 12px; }
    .rp-meta { display: none; }
    .rp-nav { margin: 0 -2px; }
  }
`;
