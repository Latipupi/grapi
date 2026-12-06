import React, { useState, useRef, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../api/api';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import type { RootState } from '../../store';
import { logout, syncSubscriptionStatus } from '../../store/authSlice';
import { 
  LayoutDashboard, 
  Package, 
  Database, 
  ShoppingCart, 
  FileText, 
  LogOut, 
  Menu, 
  X,
  User,
  Settings,
  Store,
  ChevronDown,
  ShoppingBag,
  CreditCard,
  ShieldAlert,
  HelpCircle,
  Calculator,
  Bell,
  AlertTriangle,
  XCircle,
  ArrowRight
} from 'lucide-react';
import { cn } from '../../lib/utils';
import PaywallOverlay from '../common/PaywallOverlay';

const SidebarItem = ({ 
  icon: Icon, 
  label, 
  active,
  hasChildren,
  isExpanded
}: { 
  icon: any, 
  label: string, 
  active: boolean,
  hasChildren?: boolean,
  isExpanded?: boolean
}) => (
  <div
    className={cn(
      "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group w-full text-left",
      active 
        ? "bg-emerald-600 text-white shadow-lg shadow-emerald-100" 
        : "text-slate-500 hover:bg-slate-50 hover:text-emerald-600"
    )}
  >
    <Icon className={cn("w-5 h-5 shrink-0", active ? "text-white" : "text-slate-400 group-hover:text-emerald-600")} />
    <span className="font-medium flex-1 truncate">{label}</span>
    {hasChildren && (
      <ChevronDown className={cn(
        "w-4 h-4 transition-transform duration-200",
        isExpanded ? "rotate-180" : "",
        active ? "text-white" : "text-slate-400"
      )} />
    )}
    {!hasChildren && active && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
  </div>
);

const MainLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth >= 1024);
  const [expandedMenus, setExpandedMenus] = useState<string[]>(['Master Data', 'Inventory']); // Default open Master Data & Inventory
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const { fullName, role, tenantId, billingStatus, branchId } = useSelector((state: RootState) => state.auth);
  const readStorageKey = `grapi_read_notifs_${tenantId || 'default'}_${fullName || 'user'}`;
  const [readNotifKeys, setReadNotifKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`grapi_read_notifs_${tenantId || 'default'}_${fullName || 'user'}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const location = useLocation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(readStorageKey);
      setReadNotifKeys(saved ? JSON.parse(saved) : []);
    } catch {
      setReadNotifKeys([]);
    }
  }, [readStorageKey]);

  const getNotifKey = (item: { batchId: number; status: string }) => `${item.batchId}-${item.status}`;

  const markNotifAsRead = (item: { batchId: number; status: string }) => {
    const key = getNotifKey(item);
    setReadNotifKeys((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      try {
        localStorage.setItem(readStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const markAllNotifsAsRead = () => {
    const allKeys = (notifData?.expiryNotifications || []).map(getNotifKey);
    setReadNotifKeys((prev) => {
      const merged = Array.from(new Set([...prev, ...allKeys]));
      try {
        localStorage.setItem(readStorageKey, JSON.stringify(merged));
      } catch {
        // ignore
      }
      return merged;
    });
  };

  const isPaywallBlocked = tenantId !== 'SYSTEM' && (billingStatus === 'EXPIRED' || billingStatus === 'SUSPENDED' || billingStatus === 'PENDING');

  useEffect(() => {
    if (!tenantId || tenantId === 'SYSTEM') return;
    let cancelled = false;
    api.get('/auth/status')
      .then((res) => {
        if (cancelled) return;
        const nextStatus = res.data?.billingStatus;
        const wasBlocked = billingStatus && billingStatus !== 'ACTIVE';
        dispatch(syncSubscriptionStatus(res.data));
        if (wasBlocked && nextStatus === 'ACTIVE') {
          queryClient.invalidateQueries();
        }
      })
      .catch(() => {
        // Ignore transient network errors; existing state remains
      });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const { data: notifData } = useQuery<{
    totalCount: number;
    expiredCount: number;
    nearExpPbfCount: number;
    expiryNotifications: Array<{
      batchId: number;
      productName: string;
      branchName: string;
      batchNumber: string;
      expiryDate: string;
      currentQuantity: number;
      supplierName: string;
      pbfReturnMonths: number;
      daysUntilExpiry: number;
      status: 'EXPIRED' | 'NEAR_EXP_PBF';
    }>;
  }>({
    queryKey: ['dashboard-notifications', branchId, role],
    queryFn: async () => {
      const params: any = {};
      if (role !== 'ADMIN' && role !== 'OWNER' && branchId) {
        params.branchId = branchId;
      }
      const res = await api.get('/dashboard/notifications', { params });
      return res.data;
    },
    enabled: !isPaywallBlocked,
    refetchInterval: 60000,
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  React.useEffect(() => {
    const handleResize = () => {
      setSidebarOpen(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleNavigation = (to: string) => {
    navigate(to);
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const toggleMenu = (label: string) => {
    setExpandedMenus(prev => 
      prev.includes(label) 
        ? prev.filter(m => m !== label) 
        : [...prev, label]
    );
  };

  const handleLogout = () => {
    queryClient.clear();
    dispatch(logout());
    navigate('/login');
    setLogoutModalOpen(false);
  };

  const menuItems = [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard', roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'] },
    { label: 'Super Admin Panel', icon: ShieldAlert, to: '/dashboard/super-admin', roles: ['ADMIN', 'OWNER'], isSuperAdmin: true },
    { 
      label: 'Penjualan', 
      icon: ShoppingCart, 
      to: '/dashboard/pos',
      roles: ['ADMIN', 'OWNER', 'CASHIER', 'KASIR', 'STAFF'],
      children: [
        { label: 'POS Kasir', to: '/dashboard/pos', roles: ['ADMIN', 'OWNER', 'CASHIER', 'KASIR'] },
        { label: 'Retur Penjualan', to: '/dashboard/sales/returns', roles: ['ADMIN', 'OWNER', 'CASHIER', 'KASIR', 'STAFF'] },
      ]
    },
    { 
      label: 'Inventory', 
      icon: Package, 
      to: '/dashboard/inventory',
      roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'],
      children: [
        { label: 'Stok Barang', to: '/dashboard/inventory', roles: ['ADMIN', 'OWNER', 'STAFF'] },
        { label: 'Status Batch & Kadaluarsa', to: '/dashboard/reports/digital-stock', roles: ['ADMIN', 'OWNER', 'STAFF'] },
        { label: 'Stock Opname', to: '/dashboard/inventory/opname', roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'] },
        { label: 'Transfer Stok', to: '/dashboard/inventory/transfer', roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'] },
        { label: 'Riwayat Mutasi', to: '/dashboard/inventory/movements', roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'] },
      ]
    },
    { 
      label: 'Pembelian', 
      icon: ShoppingBag, 
      to: '/dashboard/purchasing',
      roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'],
      children: [
        { label: 'Riwayat Pembelian', to: '/dashboard/purchasing', roles: ['ADMIN', 'OWNER', 'STAFF'] },
        { label: 'Input Baru', to: '/dashboard/purchasing/new', roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'] },
      ]
    },
    { 
      label: 'Master Data', 
      icon: Database, 
      to: '/dashboard/master',
      roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'],
      children: [
        { label: 'Cabang', to: '/dashboard/master/branches', roles: ['ADMIN', 'OWNER'] },
        { label: 'Kategori', to: '/dashboard/master/categories', roles: ['ADMIN', 'OWNER', 'STAFF'] },
        { label: 'Produk', to: '/dashboard/master/products', roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'] },
        { label: 'Rekomendasi Obat', to: '/dashboard/master/product-relations', roles: ['ADMIN', 'OWNER', 'STAFF'] },
        { label: 'Supplier', to: '/dashboard/master/suppliers', roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'] },
        { label: 'Pelanggan', to: '/dashboard/master/customers', roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR'] },
        { label: 'Pengguna', to: '/dashboard/master/users', roles: ['ADMIN', 'OWNER'] },
      ]
    },
    { 
      label: 'Laporan', 
      icon: FileText, 
      to: '/dashboard/reports',
      roles: ['ADMIN', 'OWNER', 'STAFF'],
      children: [
        { label: 'Ringkasan Laporan', to: '/dashboard/reports', roles: ['ADMIN', 'OWNER', 'STAFF'] },
        { label: 'Laporan Modal', to: '/dashboard/reports/capital', roles: ['ADMIN', 'OWNER'] },
        { label: 'Stock Digital', to: '/dashboard/reports/digital-stock', roles: ['ADMIN', 'OWNER', 'STAFF'] },
        { label: 'Shift Kasir', to: '/dashboard/reports/shifts', roles: ['ADMIN', 'OWNER'] },
        { label: 'Biaya Operasional', to: '/dashboard/finance/expenses', roles: ['ADMIN', 'OWNER', 'STAFF'] },
        { label: 'Laba Rugi', to: '/dashboard/reports/profit-loss', roles: ['ADMIN', 'OWNER'] },
      ]
    },
    { 
      label: 'Hutang & Piutang', 
      icon: CreditCard, 
      to: '/dashboard/debts',
      roles: ['ADMIN', 'OWNER', 'STAFF']
    },
    { 
      label: 'Kalkulator Dosis', 
      icon: Calculator, 
      to: '/dashboard/dosage-calculator',
      roles: ['ADMIN', 'OWNER', 'STAFF', 'CASHIER', 'KASIR']
    },
    { label: 'Pengaturan', icon: Settings, to: '/dashboard/settings', roles: ['ADMIN', 'OWNER'] },
    { label: 'Pusat Bantuan', icon: HelpCircle, to: '/dashboard/help', roles: ['ADMIN', 'OWNER', 'STAFF'] },
  ];

  const getEffectiveTo = (item: any) => {
    if (item.label === 'Penjualan' && (role === 'CASHIER' || role === 'KASIR')) {
      return '/dashboard/pos';
    }
    if (item.label === 'Inventory' && (role === 'CASHIER' || role === 'KASIR')) {
      return '/dashboard/inventory/opname';
    }
    if (item.label === 'Pembelian' && (role === 'CASHIER' || role === 'KASIR')) {
      return '/dashboard/purchasing/new';
    }
    if (item.label === 'Master Data' && (role === 'CASHIER' || role === 'KASIR')) {
      return '/dashboard/master/products';
    }
    return item.to;
  };

  const filteredMenuItems = menuItems.filter(item => {
    if (item.isSuperAdmin && tenantId !== 'SYSTEM') return false;
    return item.roles.includes(role || '');
  }).map(item => ({
    ...item,
    children: item.children ? item.children.filter(child => child.roles.includes(role || '')) : undefined
  })).filter(item => !item.children || item.children.length > 0 || !item.to.includes('/master'));

  return (
    <div className="min-h-screen bg-slate-50 flex overflow-x-hidden">
      {/* Paywall blocker overlay */}
      {isPaywallBlocked && (
        <PaywallOverlay />
      )}

      {/* Sidebar Overlay for Mobile/Tablet */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-300" 
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed lg:sticky top-0 h-screen bg-white border-r border-slate-100 z-50 transition-all duration-300 ease-in-out",
          sidebarOpen ? "w-72 translate-x-0" : "w-0 -translate-x-full lg:w-20 lg:translate-x-0"
        )}
      >
        <div className="h-full flex flex-col p-4 overflow-hidden">
          <div className="flex items-center gap-3 px-2 mb-10 h-12 shrink-0">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-100 shrink-0">
              <Store className="text-white w-6 h-6" />
            </div>
            {(sidebarOpen || window.innerWidth < 1024) && (
              <span className="text-xl font-bold text-slate-800 whitespace-nowrap">G-Apotek</span>
            )}
          </div>

          <nav className="flex-1 space-y-2 overflow-y-auto no-scrollbar">
            {filteredMenuItems.map((item) => {
              const effectiveTo = getEffectiveTo(item);
              const isActive = location.pathname === item.to || (item.to !== '/dashboard' && location.pathname.startsWith(item.to));
              const isExpanded = expandedMenus.includes(item.label);
              
              return (
                <div key={item.label} className="space-y-1">
                  <button
                    onClick={() => {
                      if (item.children) {
                        toggleMenu(item.label);
                        handleNavigation(effectiveTo);
                      } else {
                        handleNavigation(effectiveTo);
                      }
                    }}
                    className="w-full focus:outline-none"
                  >
                    <SidebarItem
                      icon={item.icon}
                      label={sidebarOpen ? item.label : ''}
                      active={isActive}
                      hasChildren={!!item.children && sidebarOpen}
                      isExpanded={isExpanded}
                    />
                  </button>
                  
                  {item.children && sidebarOpen && isExpanded && (
                    <div className="pl-12 space-y-1 animate-in slide-in-from-top-2 duration-300">
                      {item.children.map((child) => (
                        <Link
                          key={child.to}
                          to={child.to}
                          onClick={() => window.innerWidth < 1024 && setSidebarOpen(false)}
                          className={cn(
                            "block py-2 text-sm transition-colors relative",
                            location.pathname === child.to 
                              ? "text-emerald-600 font-semibold" 
                              : "text-slate-500 hover:text-emerald-600"
                          )}
                        >
                          {location.pathname === child.to && (
                            <div className="absolute -left-4 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-emerald-600 rounded-full" />
                          )}
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="mt-auto pt-4 border-t border-slate-100">
            <button
              onClick={() => setLogoutModalOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 text-slate-500 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition-all duration-200 group"
            >
              <LogOut className="w-5 h-5 text-slate-400 group-hover:text-rose-600" />
              {sidebarOpen && <span className="font-medium">Logout</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="h-16 md:h-20 bg-white border-b border-slate-100 flex items-center justify-between px-4 md:px-8 shrink-0">
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-slate-50 rounded-lg text-slate-500 transition-colors"
          >
            {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          <div className="flex items-center gap-3">
            {/* PBF Expiry Notification Bell */}
            {(() => {
              const allNotifs = notifData?.expiryNotifications || [];
              const unreadCount = allNotifs.filter((item) => !readNotifKeys.includes(getNotifKey(item))).length;
              return (
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen(!notifOpen)}
                  className="relative p-2.5 rounded-xl text-slate-500 hover:bg-slate-50 hover:text-emerald-600 transition-colors"
                  title="Notifikasi Kadaluarsa & Retur PBF"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-800">Peringatan Expired (Aturan PBF)</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          <span className="text-rose-600 font-semibold">{notifData?.expiredCount || 0} Expired</span>
                          {' · '}
                          <span className="text-amber-600 font-semibold">{notifData?.nearExpPbfCount || 0} Batas Retur PBF</span>
                        </p>
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotifsAsRead}
                          className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 whitespace-nowrap mt-0.5"
                        >
                          Tandai dibaca
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {allNotifs.length === 0 ? (
                        <div className="p-6 text-center text-slate-400 text-xs">
                          Semua stok obat aman sesuai ketentuan retur PBF.
                        </div>
                      ) : (
                        allNotifs.slice(0, 15).map((item) => {
                          const isRead = readNotifKeys.includes(getNotifKey(item));
                          return (
                          <button
                            key={item.batchId}
                            type="button"
                            onClick={() => {
                              markNotifAsRead(item);
                              setNotifOpen(false);
                              navigate(`/dashboard/reports/digital-stock?status=${item.status === 'EXPIRED' ? 'EXPIRED' : 'NEAR_EXP'}`);
                            }}
                            className={cn(
                              "w-full text-left p-3.5 hover:bg-slate-50 transition-colors flex items-start gap-3",
                              isRead ? "opacity-60 bg-white" : "bg-emerald-50/25"
                            )}
                          >
                            <div className={cn(
                              "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 relative",
                              item.status === 'EXPIRED' ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600"
                            )}>
                              {item.status === 'EXPIRED' ? <XCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                              {!isRead && (
                                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className={cn("text-xs truncate", isRead ? "font-medium text-slate-600" : "font-bold text-slate-800")}>
                                  {item.productName}
                                </p>
                                <span className={cn(
                                  "text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0",
                                  item.status === 'EXPIRED' ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"
                                )}>
                                  {item.status === 'EXPIRED' ? 'EXPIRED' : `H-${item.pbfReturnMonths} BLN PBF`}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                Batch <span className="font-mono font-semibold text-slate-700">{item.batchNumber}</span> · Stok: <span className="font-bold text-slate-700">{item.currentQuantity}</span>
                              </p>
                              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                                <span className="truncate">PBF: {item.supplierName}</span>
                                <span className={cn(
                                  "font-semibold shrink-0",
                                  item.status === 'EXPIRED' ? "text-rose-600" : "text-amber-600"
                                )}>
                                  ED: {new Date(item.expiryDate + 'T00:00:00').toLocaleDateString('id-ID')}
                                </span>
                              </div>
                            </div>
                          </button>
                          );
                        })
                      )}
                    </div>

                    <div className="p-2.5 border-t border-slate-100 bg-slate-50/50">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/dashboard/reports/digital-stock?status=NEAR_EXP');
                        }}
                        className="w-full py-2 text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl transition-colors flex items-center justify-center gap-1.5"
                      >
                        Lihat Semua Status Batch & Kadaluarsa
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
              );
            })()}

            <Link 
              to="/dashboard/settings" 
              className="flex items-center gap-4 hover:bg-slate-50 p-2 rounded-2xl transition-all group"
            >
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-slate-800 leading-none mb-1 group-hover:text-emerald-600 transition-colors">{fullName}</p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{role}</p>
              </div>
              <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center shrink-0 border border-emerald-100 group-hover:bg-emerald-100 transition-colors">
                <User className="w-6 h-6 text-emerald-600" />
              </div>
            </Link>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-4 md:p-8 no-scrollbar">
          <Outlet />
        </div>
      </main>

      {/* Logout Confirmation Modal */}
      <Dialog
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Konfirmasi Logout"
        size="sm"
      >
        <div className="py-4 space-y-6">
          <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center mx-auto text-rose-600">
             <LogOut className="w-8 h-8" />
          </div>
          <div className="text-center space-y-2">
             <h3 className="text-xl font-bold text-slate-800">Yakin ingin keluar?</h3>
             <p className="text-slate-500 text-sm">Anda akan dialihkan ke halaman login dan harus masuk kembali untuk mengakses sistem.</p>
          </div>
          <div className="flex gap-3">
             <Button variant="outline" className="flex-1 h-12 rounded-xl" onClick={() => setLogoutModalOpen(false)}>Batal</Button>
             <Button className="flex-1 h-12 bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-lg shadow-rose-100" onClick={handleLogout}>Keluar</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

export default MainLayout;
