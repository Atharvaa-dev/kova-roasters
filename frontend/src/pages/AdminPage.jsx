import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  Coffee,
  FolderTree,
  Boxes,
  CalendarDays,
  Users,
  MessageSquare,
  Award,
  QrCode,
  FileSpreadsheet,
  Settings,
  ShieldCheck,
  Flame,
} from 'lucide-react';
import { BRAND } from '../config/brand';
import AdminOverviewTab from '../components/admin/AdminOverviewTab';
import AdminOrdersTab from '../components/admin/AdminOrdersTab';
import AdminMenuTab from '../components/admin/AdminMenuTab';
import AdminReservationsTab from '../components/admin/AdminReservationsTab';
import AdminPromosUsersTab from '../components/admin/AdminPromosUsersTab';
import {
  AdminCategoriesTab,
  AdminInventoryTab,
  AdminReviewsTab,
  AdminRewardsTab,
  AdminQrTab,
  AdminReportsTab,
  AdminSettingsTab,
  AdminAuditLogsTab,
} from '../components/admin/AdminExtraTabs';
import './AdminPage.css';

const SECTIONS = [
  { key: 'overview', label: 'Overview', icon: BarChart3 },
  { key: 'orders', label: 'Orders', icon: ClipboardList },
  { key: 'menu', label: 'Menu Items', icon: Coffee },
  { key: 'categories', label: 'Categories', icon: FolderTree },
  { key: 'inventory', label: 'Inventory', icon: Boxes },
  { key: 'reservations', label: 'Reservations', icon: CalendarDays },
  { key: 'promos', label: 'Promos & Users', icon: Users },
  { key: 'reviews', label: 'Reviews', icon: MessageSquare },
  { key: 'rewards', label: 'Loyalty Rewards', icon: Award },
  { key: 'qr', label: 'Table QR Codes', icon: QrCode },
  { key: 'reports', label: 'Reports & CSV', icon: FileSpreadsheet },
  { key: 'settings', label: 'Integrations', icon: Settings },
  { key: 'audit', label: 'Audit Logs', icon: ShieldCheck },
];

export default function AdminPage() {
  const [tab, setTab] = useState('overview');

  return (
    <main className="container page-shell" style={{ maxWidth: 1440 }}>
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <div className="eyebrow">Operations &amp; Analytics Console</div>
          <h1>Manage {BRAND.name}</h1>
          <p>Live database metrics, inventory control, QR ordering codes, loyalty rewards, and audit logs.</p>
        </div>
        <Link to="/kitchen" className="btn btn-brass btn-sm">
          <Flame size={15} /> Open Kitchen Display
        </Link>
      </div>

      <div className="admin-shell">
        <nav className="admin-sidebar" aria-label="Admin console navigation">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = tab === s.key;
            return (
              <button
                key={s.key}
                type="button"
                aria-current={active ? 'page' : undefined}
                className={`admin-side-link ${active ? 'active' : ''}`}
                onClick={() => setTab(s.key)}
              >
                <Icon size={16} />
                <span>{s.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-main">
          {tab === 'overview' && <AdminOverviewTab />}
          {tab === 'orders' && <AdminOrdersTab />}
          {tab === 'menu' && <AdminMenuTab />}
          {tab === 'categories' && <AdminCategoriesTab />}
          {tab === 'inventory' && <AdminInventoryTab />}
          {tab === 'reservations' && <AdminReservationsTab />}
          {tab === 'promos' && <AdminPromosUsersTab />}
          {tab === 'reviews' && <AdminReviewsTab />}
          {tab === 'rewards' && <AdminRewardsTab />}
          {tab === 'qr' && <AdminQrTab />}
          {tab === 'reports' && <AdminReportsTab />}
          {tab === 'settings' && <AdminSettingsTab />}
          {tab === 'audit' && <AdminAuditLogsTab />}
        </div>
      </div>
    </main>
  );
}
