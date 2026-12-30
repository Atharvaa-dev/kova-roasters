import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import { adminApi } from '../../api/client';
import { formatINR } from '../../utils/format';
import { useTheme } from '../../context/ThemeContext';

const CHART_COLORS_LIGHT = ['#593824', '#c49a6c', '#64745a', '#8c6d53', '#3c6373', '#a97a43', '#4e5f49', '#7d5239'];
const CHART_COLORS_DARK = ['#c49a6c', '#82a075', '#d9a45f', '#78b4c9', '#e6c58b', '#a5826d', '#91634c', '#6bbf91'];

export default function AdminOverviewTab() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { isDark } = useTheme();
  const colors = isDark ? CHART_COLORS_DARK : CHART_COLORS_LIGHT;
  const gridStroke = isDark ? '#322821' : '#e0d3c0';
  const tickColor = isDark ? '#b8a898' : '#5e4c3f';
  const labelColor = isDark ? '#f5ebdd' : '#18120e';
  const revStroke = isDark ? '#c49a6c' : '#593824';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1c1612' : '#fdf9f3',
    border: `1px solid ${gridStroke}`,
    borderRadius: 10,
    color: labelColor,
  };

  useEffect(() => {
    setLoading(true);
    adminApi
      .getAnalytics(days)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [days]);

  if (loading && !data) {
    return (
      <div className="kpi-grid">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton" style={{ height: 108, borderRadius: 18 }} />
        ))}
      </div>
    );
  }

  if (!data) {
    return <div className="empty-state"><h3>Unable to load analytics</h3></div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ fontSize: '1.45rem' }}>Performance Overview</h2>
        <div style={{ display: 'flex', gap: 6 }}>
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              type="button"
              className={`chip ${days === d ? 'active' : ''}`}
              onClick={() => setDays(d)}
            >
              Last {d} days
            </button>
          ))}
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card"><span>Gross Revenue</span><strong className="num">{formatINR(data.totalRevenue)}</strong></div>
        <div className="kpi-card"><span>Total Orders</span><strong className="num">{data.totalOrders}</strong></div>
        <div className="kpi-card"><span>Avg Order Value</span><strong className="num">{formatINR(data.averageOrderValue)}</strong></div>
        <div className="kpi-card"><span>Active Queue</span><strong className="num">{data.pendingOrders}</strong></div>
        <div className="kpi-card"><span>Active Reservations</span><strong className="num">{data.activeReservations}</strong></div>
        <div className="kpi-card">
          <span>Low-Stock Menu (≤10)</span>
          <strong className="num" style={{ color: data.lowStockCount > 0 ? 'var(--warning)' : 'var(--success)' }}>
            {data.lowStockCount}
          </strong>
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <h3>{days}-Day Revenue Trend</h3>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <AreaChart data={data.dailyRevenue}>
                <defs>
                  <linearGradient id="kovaRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={revStroke} stopOpacity={0.38} />
                    <stop offset="95%" stopColor={revStroke} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: tickColor }} />
                <YAxis tick={{ fontSize: 12, fill: tickColor }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatINR(val)} />
                <Area type="monotone" dataKey="revenue" stroke={revStroke} strokeWidth={2.5} fill="url(#kovaRevGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <h3>Revenue by Category</h3>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={data.categoryBreakdown} dataKey="revenue" nameKey="name" innerRadius={56} outerRadius={92} paddingAngle={2}>
                  {data.categoryBreakdown.map((entry, idx) => (
                    <Cell key={entry.name} fill={colors[idx % colors.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatINR(val)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="chart-card">
        <h3>Top 5 Popular Items (units sold)</h3>
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer>
            <BarChart data={data.topItems} layout="vertical" margin={{ left: 20, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis type="number" tick={{ fontSize: 12, fill: tickColor }} />
              <YAxis dataKey="name" type="category" width={170} tick={{ fontSize: 12, fill: labelColor }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="quantitySold" fill={isDark ? '#82a075' : '#c49a6c'} radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
