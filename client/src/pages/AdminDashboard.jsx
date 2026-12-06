import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { errMsg } from '../api/axios';
import { usePolling } from '../hooks/usePolling';
import { PageTitle, Spinner } from '../components/ui';
import { rs } from '../constants';

const COLORS = ['#e11d48', '#f97316', '#db2777', '#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#6366f1'];
const tick = { fill: 'var(--app-muted)', fontSize: 11 };
const tooltipStyle = {
  backgroundColor: 'var(--app-surface)',
  border: '1px solid var(--app-border)',
  borderRadius: 12,
  color: 'var(--app-ink)',
};
const formatDate = (date) => new Intl.DateTimeFormat('en-PK', {
  timeZone: 'Asia/Karachi',
  month: 'short',
  day: 'numeric',
}).format(new Date(`${date}T12:00:00Z`));
const asChartRows = (items, valueKey = 'count') => (items || []).map((item) => ({
  name: item._id || 'Unknown',
  value: item[valueKey] || 0,
}));

function ChartCard({ title, subtitle, children, className = '' }) {
  return (
    <section className={`card min-w-0 ${className}`}>
      <div className="mb-4"><h2 className="font-bold">{title}</h2>{subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}</div>
      {children}
    </section>
  );
}

function EmptyChart() {
  return <p className="flex h-[260px] items-center justify-center text-sm text-slate-500">No data to chart yet.</p>;
}

function HorizontalBarChart({ data, color, money = false }) {
  if (!data.length) return <EmptyChart />;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 8 }}>
        <CartesianGrid horizontal={false} stroke="var(--app-border)" />
        <XAxis type="number" allowDecimals={false} tick={tick} axisLine={false} tickLine={false} tickFormatter={money ? (value) => `${Math.round(value / 1000)}k` : undefined} />
        <YAxis type="category" dataKey="name" width={120} tick={tick} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => money ? rs(value) : value} />
        <Bar dataKey="value" name={money ? 'Revenue' : 'Bookings'} fill={color} radius={[0, 8, 8, 0]} barSize={24}>
          {data.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function DonutChart({ data }) {
  if (!data.length) return <EmptyChart />;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={66} outerRadius={96} paddingAngle={3} stroke="none">
          {data.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend verticalAlign="bottom" height={32} wrapperStyle={{ color: 'var(--app-muted)', fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/stats');
      setStats(data);
      setError('');
      setLastUpdated(new Date());
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, 60000);

  if (loading && !stats) return <Spinner />;
  if (!stats) return <div className="card"><p className="err" role="alert">{error || 'Could not load dashboard data.'}</p><button className="btn-primary mt-3" onClick={load}>Try again</button></div>;

  const statusData = asChartRows(stats.byStatus);
  const categoryData = asChartRows(stats.byCategory);
  const areaData = asChartRows(stats.byArea);
  const revenueCategoryData = asChartRows(stats.revenueByCategory, 'total');
  const userData = asChartRows(stats.users);
  const userTotal = userData.reduce((total, item) => total + item.value, 0);

  return (
    <>
      <PageTitle sub={`Live marketplace analytics${lastUpdated ? ` · refreshed ${lastUpdated.toLocaleTimeString('en-PK')}` : ''}`}>
        Admin dashboard
      </PageTitle>
      {error && <p className="err mb-4" role="alert">Refresh failed: {error}. Showing the latest available data.</p>}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card border-t-4" style={{ borderTopColor: COLORS[0] }}>
          <p className="text-sm text-slate-500">Total bookings</p><p className="mt-1 text-3xl font-extrabold">{stats.totalBookings}</p>
        </div>
        <div className="card border-t-4" style={{ borderTopColor: COLORS[1] }}>
          <p className="text-sm text-slate-500">Revenue · simulated wallet</p><p className="mt-1 text-3xl font-extrabold">{rs(stats.revenue)}</p><p className="text-xs text-slate-500">{stats.paidCount} successful payments</p>
        </div>
        <div className="card border-t-4" style={{ borderTopColor: COLORS[2] }}>
          <p className="text-sm text-slate-500">Providers waiting for review</p><p className="mt-1 text-3xl font-extrabold">{stats.pendingProviders}</p><Link className="text-sm font-semibold text-brand" to="/admin/providers">Review applications</Link>
        </div>
        <div className="card border-t-4" style={{ borderTopColor: COLORS[3] }}>
          <p className="text-sm text-slate-500">Registered users</p><p className="mt-1 text-3xl font-extrabold">{userTotal}</p><p className="text-xs text-slate-500">Customers, providers and admins</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Bookings over the last 14 days" subtitle="Updates as new requests arrive." className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={stats.trend || []} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
              <defs><linearGradient id="bookingTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLORS[0]} stopOpacity={0.35} /><stop offset="95%" stopColor={COLORS[0]} stopOpacity={0.02} /></linearGradient></defs>
              <CartesianGrid stroke="var(--app-border)" strokeDasharray="4 4" />
              <XAxis dataKey="date" tick={tick} tickFormatter={formatDate} minTickGap={24} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={formatDate} />
              <Area type="monotone" dataKey="bookings" name="Bookings" stroke={COLORS[0]} strokeWidth={3} fill="url(#bookingTrendFill)" activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Bookings by status" subtitle="Current booking workflow distribution.">
          <DonutChart data={statusData} />
        </ChartCard>
        <ChartCard title="Bookings by category"><HorizontalBarChart data={categoryData} color={COLORS[1]} /></ChartCard>
        <ChartCard title="Bookings by area"><HorizontalBarChart data={areaData} color={COLORS[2]} /></ChartCard>
        <ChartCard title="Revenue by category" subtitle="Successful payments only.">
          <HorizontalBarChart data={revenueCategoryData} color={COLORS[3]} money />
        </ChartCard>

        <ChartCard title="Revenue over the last 14 days" subtitle="Successful wallet payments.">
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={stats.trend || []} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
              <defs><linearGradient id="revenueTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLORS[1]} stopOpacity={0.35} /><stop offset="95%" stopColor={COLORS[1]} stopOpacity={0.02} /></linearGradient></defs>
              <CartesianGrid stroke="var(--app-border)" strokeDasharray="4 4" />
              <XAxis dataKey="date" tick={tick} tickFormatter={formatDate} minTickGap={24} axisLine={false} tickLine={false} />
              <YAxis tick={tick} axisLine={false} tickLine={false} tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={formatDate} formatter={(value) => rs(value)} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke={COLORS[1]} strokeWidth={3} fill="url(#revenueTrendFill)" activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Users by role"><DonutChart data={userData} /></ChartCard>
      </div>
    </>
  );
}
