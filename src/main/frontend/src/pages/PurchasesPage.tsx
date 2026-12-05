import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../api/api';
import { Button } from '../components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { Pagination } from '../components/ui/Pagination';
import { 
  Plus, 
  ShoppingBag, 
  Calendar, 
  Truck, 
  CreditCard, 
  Search, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle,
  RefreshCw,
  Store,
  Upload,
  Download,
  FileSpreadsheet,
  ExternalLink,
  MessageCircle,
  Link2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { Dialog } from '../components/ui/Dialog';
import { toast } from '../components/ui/Toast';
import { readSpreadsheetAsRows, exportObjectsToExcel, exportObjectsToCsv } from '../lib/spreadsheet';

const parseLocalDate = (dateStr: string) => {
  if (!dateStr) return new Date();
  if (dateStr.includes('T')) return new Date(dateStr);
  return new Date(dateStr + 'T00:00:00');
};

interface Purchase {
  id: number;
  supplier: { name: string; code?: string };
  branch: { id?: number; name: string };
  purchaseDate: string;
  purchaseTime?: string;
  dueDate?: string;
  invoiceNumber: string;
  subtotal?: number;
  discountAmount?: number;
  discountPercent?: number;
  taxAmount?: number;
  shippingCost?: number;
  paidAmount?: number;
  changeAmount?: number;
  orderNumber?: string;
  operatorName?: string;
  paymentMethod?: string;
  totalAmount: number;
  status: string;
}

interface ParsedPurchaseImportRow {
  invoiceNumber: string;
  purchaseDate: string;
  purchaseTime: string;
  paymentMethod: string;
  creditDays: number | null;
  dueDate: string | null;
  supplierCode: string;
  supplierName: string;
  totalAmount: number;
  discountPercent: number;
  discountAmount: number;
  taxAmount: number;
  shippingCost: number;
  paidAmount: number;
  changeAmount: number;
  orderNumber: string;
  operatorName: string;
}

interface ReorderItem {
  productId: number;
  productName: string;
  sku: string;
  branchId: number;
  branchName: string;
  supplierId?: number;
  supplierName?: string;
  currentStock: number;
  minimumStock: number;
  totalSoldPeriod?: number;
  periodDays?: number;
  avgDailySales: number;
  reorderPoint: number;
  suggestedQuantity: number;
  lastPurchasePrice: number;
  sellingPrice: number;
}

interface SupplierGroup {
  supplierId: number;
  supplierName: string;
  supplierPhone: string;
  items: ReorderItem[];
}

const PurchasesPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { branchId: authBranchId, role } = useSelector((state: RootState) => state.auth);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  
  const [currentPage, setCurrentPage] = useState(1);
  const entriesPerPage = 10;

  // Import states
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importBranchId, setImportBranchId] = useState<string>('');
  const [recordDebtOnImport, setRecordDebtOnImport] = useState<boolean>(true);
  const [parsedImportRows, setParsedImportRows] = useState<ParsedPurchaseImportRow[]>([]);
  const [importFileName, setImportFileName] = useState<string>('');
  const importFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (authBranchId && !importBranchId) {
      setImportBranchId(authBranchId.toString());
    }
  }, [authBranchId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedBranchId]);
  
  // Reorder states
  const [isReorderOpen, setIsReorderOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingSupplierId, setGeneratingSupplierId] = useState<number | null>(null);
  const [linkingProductId, setLinkingProductId] = useState<number | null>(null);
  const [reorderSearch, setReorderSearch] = useState('');
  const [reorderSupplierFilter, setReorderSupplierFilter] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [localGroups, setLocalGroups] = useState<SupplierGroup[]>([]);

  const { data: branches } = useQuery<any[]>({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/branches');
      return res.data;
    },
  });

  const { data: suppliersList } = useQuery<any[]>({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const res = await api.get('/suppliers');
      return res.data;
    },
    enabled: isReorderOpen,
  });

  const { data: purchases, isLoading } = useQuery<Purchase[]>({
    queryKey: ['purchases', selectedBranchId],
    queryFn: async () => {
      const params = selectedBranchId ? { branchId: selectedBranchId } : {};
      const res = await api.get('/purchases', { params });
      return res.data;
    },
  });

  const { data: recommendations, isLoading: isRecLoading } = useQuery<SupplierGroup[]>({
    queryKey: ['reorder-recommendations', selectedBranchId],
    queryFn: async () => {
      const params = selectedBranchId ? { branchId: selectedBranchId } : {};
      const res = await api.get('/purchasing/auto-reorder/recommendations', { params });
      return res.data;
    },
    enabled: isReorderOpen, // Only fetch when modal is open
  });

  // Sync server recommendations into local editable state
  useEffect(() => {
    if (recommendations) {
      setLocalGroups(recommendations);
    }
  }, [recommendations]);

  const handleItemChange = (supplierId: number, productId: number, branchId: number, field: 'suggestedQuantity' | 'lastPurchasePrice', value: number) => {
    setLocalGroups(prevGroups => 
      prevGroups.map(group => {
        if (group.supplierId !== supplierId) return group;
        return {
          ...group,
          items: group.items.map(item => {
            if (item.productId !== productId || item.branchId !== branchId) return item;
            return {
              ...item,
              [field]: value
            };
          })
        };
      })
    );
  };

  const handleLinkProductSupplier = async (oldSupplierId: number, item: ReorderItem, newSupplierIdStr: string) => {
    const newSupplierId = parseInt(newSupplierIdStr, 10);
    if (!newSupplierId || newSupplierId === oldSupplierId) return;
    const targetSup = suppliersList?.find((s: any) => s.id === newSupplierId);
    if (!targetSup) return;

    setLinkingProductId(item.productId);
    try {
      await api.patch('/purchasing/auto-reorder/link-supplier', {
        productId: item.productId,
        supplierId: newSupplierId,
      });

      // Move all items of this productId into the target PBF group locally
      setLocalGroups((prev) => {
        const movedItems: ReorderItem[] = [];
        const cleaned = prev
          .map((g) => {
            if (g.supplierId === oldSupplierId) {
              const keep: ReorderItem[] = [];
              g.items.forEach((it) => {
                if (it.productId === item.productId) {
                  movedItems.push({ ...it, supplierId: targetSup.id, supplierName: targetSup.name });
                } else {
                  keep.push(it);
                }
              });
              return { ...g, items: keep };
            }
            return g;
          })
          .filter((g) => g.items.length > 0);

        const existingTarget = cleaned.find((g) => g.supplierId === targetSup.id);
        if (existingTarget) {
          existingTarget.items = [...existingTarget.items, ...movedItems];
          return [...cleaned];
        }
        return [
          ...cleaned,
          {
            supplierId: targetSup.id,
            supplierName: targetSup.name,
            supplierPhone: targetSup.phone || '',
            items: movedItems,
          },
        ].sort((a, b) => a.supplierName.localeCompare(b.supplierName));
      });

      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(`${item.productName} berhasil di-link ke PBF ${targetSup.name}!`);
    } catch (err: any) {
      toast.error('Gagal menghubungkan PBF: ' + (err?.response?.data?.message || err.message));
    } finally {
      setLinkingProductId(null);
    }
  };

  const handleGenerateSingleSupplierPO = async (group: SupplierGroup) => {
    if (!group || group.supplierId <= 0 || group.items.length === 0) return;
    setGeneratingSupplierId(group.supplierId);
    setErrorMsg('');
    try {
      const res = await api.post('/purchasing/auto-reorder/generate-pos', [group]);
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['draft-purchases'] });
      const ids: number[] = res.data?.generatedPoIds || [];
      toast.success(`Draf PO untuk ${group.supplierName} berhasil dibuat!`);
      setIsReorderOpen(false);
      if (ids.length > 0) {
        navigate(`/dashboard/purchasing/${ids[0]}`);
      }
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Gagal membuat draf PO untuk PBF ini.');
    } finally {
      setGeneratingSupplierId(null);
    }
  };

  const openWhatsAppPbf = (group: SupplierGroup) => {
    const rawPhone = (group.supplierPhone || '').replace(/[^0-9]/g, '');
    if (!rawPhone) {
      toast.error('Nomor telepon/WA PBF belum diisi di Master Supplier.');
      return;
    }
    const phone = rawPhone.startsWith('0') ? '62' + rawPhone.slice(1) : rawPhone;
    const itemLines = group.items
      .map((it, idx) => `${idx + 1}. ${it.productName} (Qty: ${it.suggestedQuantity})`)
      .join('\n');
    const text = encodeURIComponent(
      `Halo ${group.supplierName},\nKami ingin melakukan pemesanan obat berikut:\n${itemLines}\n\nMohon konfirmasi ketersediaan & harga terbaru. Terima kasih.`
    );
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  };

  const filteredReorderGroups = useMemo(() => {
    const q = reorderSearch.trim().toLowerCase();
    return localGroups
      .filter((g) => {
        if (reorderSupplierFilter && String(g.supplierId) !== reorderSupplierFilter) return false;
        return true;
      })
      .map((g) => {
        if (!q) return g;
        const supplierMatch = g.supplierName.toLowerCase().includes(q);
        if (supplierMatch) return g;
        const matchedItems = g.items.filter(
          (it) =>
            it.productName?.toLowerCase().includes(q) ||
            it.sku?.toLowerCase().includes(q) ||
            it.branchName?.toLowerCase().includes(q)
        );
        return { ...g, items: matchedItems };
      })
      .filter((g) => g.items.length > 0);
  }, [localGroups, reorderSearch, reorderSupplierFilter]);

  const handleGeneratePOs = async () => {
    if (!localGroups || localGroups.length === 0) return;
    
    setIsGenerating(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await api.post('/purchasing/auto-reorder/generate-pos', localGroups);
      setSuccessMsg(res.data.message || 'Berhasil membuat draf Surat Pesanan (PO).');
      
      // Invalidate purchases query to reload history
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      
      // Close modal after delay
      setTimeout(() => {
        setIsReorderOpen(false);
        setSuccessMsg('');
      }, 2000);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.response?.data?.message || 'Gagal membuat draf PO otomatis.');
    } finally {
      setIsGenerating(false);
    }
  };

  const filteredPurchases = useMemo(() => {
    if (!purchases) return [];
    let items = purchases;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      items = purchases.filter(p => {
        const invoiceMatch = p.invoiceNumber?.toLowerCase().includes(query);
        const idMatch = p.id.toString().includes(query) || `po-${p.id}`.includes(query) || `sp-${p.id}`.includes(query);
        const supplierMatch = p.supplier?.name?.toLowerCase().includes(query);
        const branchMatch = p.branch?.name?.toLowerCase().includes(query);
        return invoiceMatch || idMatch || supplierMatch || branchMatch;
      });
    }
    return [...items].sort((a, b) => b.id - a.id);
  }, [purchases, searchQuery]);

  const totalEntries = filteredPurchases.length;
  const totalPages = Math.ceil(totalEntries / entriesPerPage);
  const indexOfLastEntry = currentPage * entriesPerPage;
  const indexOfFirstEntry = indexOfLastEntry - entriesPerPage;
  const currentEntries = filteredPurchases.slice(indexOfFirstEntry, indexOfLastEntry);

  const hasRecommendations = useMemo(() => {
    return localGroups && localGroups.some(g => g.supplierId > 0 && g.items.length > 0);
  }, [localGroups]);

  const formatDateDMY = (isoDate?: string) => {
    if (!isoDate) return '';
    const d = parseLocalDate(isoDate);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  };

  const parseDateToISO = (raw?: string): string | null => {
    if (!raw || !raw.trim() || raw.trim() === '-') return null;
    const s = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
    return null;
  };

  const formatPaymentMethodLabel = (method?: string) => {
    if (!method) return 'Tunai';
    const upper = method.toUpperCase();
    if (upper === 'TRANSFER') return 'Transfer';
    if (upper === 'HUTANG') return 'Kredit';
    return 'Tunai';
  };

  const buildPurchaseExportRows = (list: Purchase[]) => {
    return list.map((p) => {
      let nhari = '-';
      if (p.paymentMethod === 'HUTANG' && p.purchaseDate && p.dueDate) {
        const diffDays = Math.round(
          (parseLocalDate(p.dueDate).getTime() - parseLocalDate(p.purchaseDate).getTime()) / (1000 * 60 * 60 * 24)
        );
        if (diffDays > 0) nhari = String(diffDays);
      }
      return {
        faktur: p.invoiceNumber || `PO-${p.id}`,
        tanggal: formatDateDMY(p.purchaseDate),
        waktu: p.purchaseTime || '00:00:00',
        tunai_kredit: formatPaymentMethodLabel(p.paymentMethod),
        nhari,
        jatuh_tempo: formatDateDMY(p.dueDate || p.purchaseDate),
        kode_suplier: p.supplier?.code || '',
        suplier: p.supplier?.name || '',
        total: Number(p.totalAmount || 0),
        dikson_persen: Number(p.discountPercent || 0),
        diskon: Number(p.discountAmount || 0),
        ppn: Number(p.taxAmount || 0),
        ongkos: Number(p.shippingCost || 0),
        bayar: Number(p.paidAmount ?? p.totalAmount ?? 0),
        kembali: Number(p.changeAmount || 0),
        no_pesanan: p.orderNumber || `SP/${parseLocalDate(p.purchaseDate).getFullYear()}/${String(p.id).padStart(4, '0')}`,
        operator: p.operatorName || 'Admin',
      };
    });
  };

  const handleExportPurchases = (format: 'xlsx' | 'csv') => {
    if (filteredPurchases.length === 0) {
      toast.error('Tidak ada data pembelian untuk diekspor.');
      return;
    }
    const rows = buildPurchaseExportRows(filteredPurchases);
    const stamp = new Date().toISOString().split('T')[0];
    if (format === 'xlsx') {
      exportObjectsToExcel(rows, `Data_Pembelian_Faktur_${stamp}.xlsx`, 'Pembelian');
    } else {
      exportObjectsToCsv(rows, `Data_Pembelian_Faktur_${stamp}.csv`);
    }
    toast.success(`Berhasil mengekspor ${rows.length} faktur pembelian ke ${format.toUpperCase()}.`);
  };

  const handleDownloadPurchaseTemplate = (format: 'xlsx' | 'csv') => {
    const sample = [
      {
        faktur: 'E261122762',
        tanggal: '23-11-2026',
        waktu: '06:07:52',
        tunai_kredit: 'Transfer',
        nhari: '-',
        jatuh_tempo: '23-11-2026',
        kode_suplier: 'SPL001',
        suplier: 'Pt Carmela Gustavindo',
        total: 288676.55,
        dikson_persen: 0.0,
        diskon: 0.0,
        ppn: 28607.59,
        ongkos: 0.0,
        bayar: 288700.0,
        kembali: 23.45,
        no_pesanan: 'NSP0008',
        operator: 'Master',
      },
    ];
    if (format === 'xlsx') {
      exportObjectsToExcel(sample, 'Template_Import_Pembelian_Faktur.xlsx', 'Template Pembelian');
    } else {
      exportObjectsToCsv(sample, 'Template_Import_Pembelian_Faktur.csv');
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await readSpreadsheetAsRows(file);
      if (rows.length === 0) {
        toast.error('File kosong.');
        return;
      }

      const firstRow = rows[0].map((c) => c.toLowerCase().trim());
      const hasHeader = firstRow.includes('faktur') || firstRow.includes('suplier') || firstRow.includes('supplier');
      const headerIdx = (names: string[], fallbackIdx: number) => {
        if (!hasHeader) return fallbackIdx;
        for (const n of names) {
          const idx = firstRow.indexOf(n);
          if (idx !== -1) return idx;
        }
        return fallbackIdx;
      };

      const dataRows = hasHeader ? rows.slice(1) : rows;
      const toNum = (v?: string) => {
        if (!v || v === '-') return 0;
        const cleaned = v.replace(/,/g, '').trim();
        const n = parseFloat(cleaned);
        return isNaN(n) ? 0 : n;
      };

      const parsed: ParsedPurchaseImportRow[] = dataRows
        .filter((cols) => cols && cols.length > 0 && cols[headerIdx(['faktur', 'no_faktur', 'invoice'], 0)]?.trim())
        .map((cols) => {
          const faktur = cols[headerIdx(['faktur', 'no_faktur', 'invoice'], 0)] || '';
          const tanggalRaw = cols[headerIdx(['tanggal', 'tgl'], 1)] || '';
          const waktu = cols[headerIdx(['waktu', 'jam'], 2)] || '';
          const tunaiKredit = cols[headerIdx(['tunai_kredit', 'metode', 'pembayaran'], 3)] || 'Tunai';
          const nhariRaw = cols[headerIdx(['nhari', 'hari'], 4)] || '-';
          const jatuhTempoRaw = cols[headerIdx(['jatuh_tempo'], 5)] || '';
          const kodeSuplier = cols[headerIdx(['kode_suplier', 'kode_supplier'], 6)] || '';
          const suplier = cols[headerIdx(['suplier', 'supplier'], 7)] || '';
          const total = toNum(cols[headerIdx(['total'], 8)]);
          const diskonPersen = toNum(cols[headerIdx(['dikson_persen', 'diskon_persen'], 9)]);
          const diskon = toNum(cols[headerIdx(['diskon'], 10)]);
          const ppn = toNum(cols[headerIdx(['ppn'], 11)]);
          const ongkos = toNum(cols[headerIdx(['ongkos'], 12)]);
          const bayar = toNum(cols[headerIdx(['bayar'], 13)]);
          const kembali = toNum(cols[headerIdx(['kembali'], 14)]);
          const noPesanan = cols[headerIdx(['no_pesanan', 'no_sp'], 15)] || '';
          const operator = cols[headerIdx(['operator'], 16)] || '';

          const nhariNum = parseInt(nhariRaw, 10);
          return {
            invoiceNumber: faktur.trim(),
            purchaseDate: parseDateToISO(tanggalRaw) || new Date().toISOString().split('T')[0],
            purchaseTime: waktu.trim(),
            paymentMethod: tunaiKredit.trim(),
            creditDays: isNaN(nhariNum) ? null : nhariNum,
            dueDate: parseDateToISO(jatuhTempoRaw),
            supplierCode: kodeSuplier.trim(),
            supplierName: suplier.trim(),
            totalAmount: total,
            discountPercent: diskonPersen,
            discountAmount: diskon,
            taxAmount: ppn,
            shippingCost: ongkos,
            paidAmount: bayar,
            changeAmount: kembali,
            orderNumber: noPesanan.trim(),
            operatorName: operator.trim(),
          };
        });

      setParsedImportRows(parsed);
      setImportFileName(file.name);
      toast.success(`Berhasil membaca ${parsed.length} faktur dari "${file.name}".`);
    } catch (err: any) {
      toast.error('Gagal membaca file: ' + (err?.message || 'Format tidak didukung'));
    } finally {
      if (importFileInputRef.current) importFileInputRef.current.value = '';
    }
  };

  const bulkImportMutation = useMutation({
    mutationFn: async () => {
      if (!importBranchId) throw new Error('Pilih cabang penerima terlebih dahulu.');
      const res = await api.post(
        `/purchases/bulk-import?branchId=${importBranchId}&recordDebt=${recordDebtOnImport}`,
        parsedImportRows
      );
      return res.data;
    },
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['debts'] });
      toast.success(`Import selesai: ${res.importedCount} baru, ${res.updatedCount} diperbarui.`);
      setIsImportOpen(false);
      setParsedImportRows([]);
      setImportFileName('');
    },
    onError: (err: any) => {
      toast.error('Gagal import faktur: ' + (err?.response?.data?.message || err.message));
    },
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Riwayat Pembelian</h1>
          <p className="text-slate-500 text-sm">Kelola pengadaan barang dari supplier.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="flex items-center gap-1.5 border-slate-200 text-xs"
            onClick={() => handleExportPurchases('xlsx')}
          >
            <Download className="w-4 h-4 text-emerald-600" />
            Export Excel
          </Button>
          <Button
            variant="outline"
            className="flex items-center gap-1.5 border-slate-200 text-xs"
            onClick={() => handleExportPurchases('csv')}
          >
            <Download className="w-4 h-4 text-slate-500" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            className="flex items-center gap-1.5 border-slate-200 text-xs"
            onClick={() => {
              setParsedImportRows([]);
              setImportFileName('');
              if (!importBranchId && branches && branches.length > 0) {
                setImportBranchId(branches[0].id.toString());
              }
              setIsImportOpen(true);
            }}
          >
            <Upload className="w-4 h-4 text-blue-600" />
            Import Faktur
          </Button>
          <Button 
            className="flex items-center gap-2 bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-100 shadow-sm font-bold text-xs"
            onClick={() => setIsReorderOpen(true)}
          >
            <Sparkles className="w-4 h-4 text-emerald-500 animate-pulse" />
            Auto-PO
          </Button>
          <Button 
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-100 font-bold"
            onClick={() => navigate('/dashboard/purchasing/new')}
          >
            <Plus className="w-4 h-4" />
            Tambah Pembelian
          </Button>
        </div>
      </div>

      {/* Pencarian dan Filter Cabang */}
      <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
        <div className="flex items-center bg-white px-4 py-2.5 rounded-2xl shadow-sm border border-slate-100 gap-2.5 flex-1 max-w-md">
          <Search className="w-5 h-5 text-slate-400" />
          <input 
            type="text" 
            placeholder="Cari nomor invoice, ID SP/PO, supplier, cabang..." 
            className="bg-transparent border-0 outline-none text-sm text-slate-700 placeholder-slate-400 w-full focus:ring-0 focus:outline-none"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center bg-white px-3 py-2.5 rounded-2xl shadow-sm border border-slate-100 gap-2 w-full sm:w-64">
          <Store className="w-4 h-4 text-emerald-600 shrink-0" />
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="bg-transparent border-0 outline-none text-sm text-slate-700 w-full focus:ring-0 focus:outline-none font-semibold cursor-pointer"
          >
            <option value="">Semua Cabang</option>
            {branches?.map((b) => (
              <option key={b.id} value={b.id.toString()}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">Faktur</TableHead>
                <TableHead className="whitespace-nowrap">Tanggal</TableHead>
                <TableHead className="whitespace-nowrap">Waktu</TableHead>
                <TableHead className="whitespace-nowrap">Tunai/Kredit</TableHead>
                <TableHead className="whitespace-nowrap text-center">N.Hari</TableHead>
                <TableHead className="whitespace-nowrap">Jatuh Tempo</TableHead>
                <TableHead className="whitespace-nowrap">Kode Suplier</TableHead>
                <TableHead className="whitespace-nowrap">Suplier</TableHead>
                <TableHead className="whitespace-nowrap text-right">Total</TableHead>
                <TableHead className="whitespace-nowrap text-right">Diskon (%)</TableHead>
                <TableHead className="whitespace-nowrap text-right">Diskon</TableHead>
                <TableHead className="whitespace-nowrap text-right">PPN</TableHead>
                <TableHead className="whitespace-nowrap text-right">Ongkos</TableHead>
                <TableHead className="whitespace-nowrap text-right">Bayar</TableHead>
                <TableHead className="whitespace-nowrap text-right">Kembali</TableHead>
                <TableHead className="whitespace-nowrap">No. Pesanan</TableHead>
                <TableHead className="whitespace-nowrap">Operator</TableHead>
                <TableHead className="whitespace-nowrap">Cabang</TableHead>
                <TableHead className="whitespace-nowrap">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={19} className="h-32 text-center text-slate-400">
                    Memuat data...
                  </TableCell>
                </TableRow>
              ) : purchases?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={19} className="h-32 text-center text-slate-400">
                    Belum ada riwayat pembelian.
                  </TableCell>
                </TableRow>
              ) : filteredPurchases.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={19} className="h-32 text-center text-slate-400 italic">
                    Tidak ditemukan riwayat pembelian untuk pencarian "{searchQuery}".
                  </TableCell>
                </TableRow>
              ) : (
                currentEntries.map((purchase, index) => {
                  let nhari = '-';
                  if (purchase.paymentMethod === 'HUTANG' && purchase.purchaseDate && purchase.dueDate) {
                    const diffDays = Math.round(
                      (parseLocalDate(purchase.dueDate).getTime() - parseLocalDate(purchase.purchaseDate).getTime()) / (1000 * 60 * 60 * 24)
                    );
                    if (diffDays > 0) nhari = String(diffDays);
                  }
                  const spDisplay = purchase.orderNumber || `SP/${parseLocalDate(purchase.purchaseDate).getFullYear()}/${String(purchase.id).padStart(4, '0')}`;

                  return (
                  <motion.tr 
                    key={purchase.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className="cursor-pointer hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-0"
                    onClick={() => navigate(`/dashboard/purchasing/${purchase.id}`)}
                  >
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center shrink-0">
                          <ShoppingBag className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-800 font-mono text-xs">{purchase.invoiceNumber || `PO-${purchase.id}`}</p>
                          <p className="text-[10px] text-slate-400">#{purchase.id}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-600 font-mono">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {formatDateDMY(purchase.purchaseDate)}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-500 font-mono">
                      {purchase.purchaseTime || '-'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        purchase.paymentMethod === 'HUTANG'
                          ? 'bg-rose-50 text-rose-600 border-rose-200'
                          : purchase.paymentMethod === 'TRANSFER'
                            ? 'bg-blue-50 text-blue-600 border-blue-200'
                            : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                      }`}>
                        {formatPaymentMethodLabel(purchase.paymentMethod)}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-center font-mono text-slate-600">
                      {nhari}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-600 font-mono">
                      {formatDateDMY(purchase.dueDate || purchase.purchaseDate)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs font-mono text-slate-500">
                      {purchase.supplier?.code || '-'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                        <Truck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {purchase.supplier?.name || '-'}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-bold text-slate-800 font-mono text-xs">
                      <div className="flex items-center justify-end gap-1">
                        <CreditCard className="w-3 h-3 text-emerald-500 shrink-0" />
                        Rp {Number(purchase.totalAmount || 0).toLocaleString('id-ID')}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-xs text-slate-600">
                      {Number(purchase.discountPercent || 0)}%
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-xs text-rose-600">
                      Rp {Number(purchase.discountAmount || 0).toLocaleString('id-ID')}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-xs text-slate-600">
                      Rp {Number(purchase.taxAmount || 0).toLocaleString('id-ID')}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-xs text-slate-600">
                      Rp {Number(purchase.shippingCost || 0).toLocaleString('id-ID')}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-xs text-emerald-700 font-semibold">
                      Rp {Number(purchase.paidAmount ?? purchase.totalAmount ?? 0).toLocaleString('id-ID')}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono text-xs text-slate-500">
                      Rp {Number(purchase.changeAmount || 0).toLocaleString('id-ID')}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs font-mono text-slate-700 font-semibold">
                      {spDisplay}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-600">
                      {purchase.operatorName || '-'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-slate-600">
                      {purchase.branch?.name || '-'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                        purchase.status === 'RECEIVED' 
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                          : 'bg-amber-50 text-amber-600 border-amber-100'
                      }`}>
                        {purchase.status}
                      </span>
                    </TableCell>
                  </motion.tr>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalEntries={totalEntries}
          indexOfFirstEntry={indexOfFirstEntry}
          indexOfLastEntry={indexOfLastEntry}
          label="Pembelian"
        />
      </div>

      {/* dialog Rekomendasi Otomatis (Auto-PO) */}
      <Dialog
        isOpen={isReorderOpen}
        onClose={() => setIsReorderOpen(false)}
        title="Rekomendasi Pemesanan Otomatis (Auto-PO)"
        size="xl"
        footer={
          <>
            <Button variant="outline" className="rounded-xl h-11 font-bold" onClick={() => setIsReorderOpen(false)}>
              Batal
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-11 shadow-lg shadow-emerald-100 font-bold"
              onClick={handleGeneratePOs}
              disabled={isGenerating || !hasRecommendations || !!successMsg}
            >
              {isGenerating ? "Mengeksekusi..." : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate Draf PO Otomatis
                </>
              )}
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          {/* Header info */}
          <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100/50 flex gap-3 text-emerald-800">
            <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-sm text-left">
              <p className="font-bold">Analisis Cerdas Berbasis Sales Velocity (Dapat Diedit)</p>
              <p className="text-emerald-700 mt-1">
                Sistem menghitung rata-rata penjualan harian (*Sales Velocity*) dalam 30 hari terakhir. 
                Obat direkomendasikan untuk dibeli jika stok saat ini kurang dari **Reorder Point (ROP)** (asumsi *lead time* PBF 3 hari + stok pengaman minimum).
                <br />
                <span className="font-semibold text-emerald-800">💡 Tip: Anda dapat langsung mengubah Jumlah Disarankan dan Estimasi Harga Beli di tabel di bawah sebelum membuat PO!</span>
              </p>
            </div>
          </div>

          <AnimatePresence>
            {successMsg && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 p-4 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200 text-sm font-semibold"
              >
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                {successMsg}
              </motion.div>
            )}
            {errorMsg && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 p-4 bg-rose-50 text-rose-700 rounded-xl border border-rose-200 text-sm font-semibold"
              >
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                {errorMsg}
              </motion.div>
            )}
          </AnimatePresence>

          {isRecLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-sm text-slate-500 font-medium">Menganalisis performa penjualan apotek...</p>
            </div>
          ) : !localGroups || localGroups.length === 0 ? (
            <div className="text-center py-16 text-slate-400 italic">
              Tidak ada produk obat yang perlu dipesan ulang saat ini. Semua stok dalam kondisi aman!
            </div>
          ) : (
            <div className="space-y-6">
              {/* Search & Filter PBF di dalam Popup Auto-PO */}
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center sticky top-0 z-10 bg-white py-1">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Cari nama obat, SKU, PBF/supplier, atau cabang..."
                    value={reorderSearch}
                    onChange={(e) => setReorderSearch(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <select
                  value={reorderSupplierFilter}
                  onChange={(e) => setReorderSupplierFilter(e.target.value)}
                  className="h-10 sm:w-64 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="">Semua PBF / Supplier ({localGroups.length})</option>
                  {localGroups.map((g) => (
                    <option key={g.supplierId} value={String(g.supplierId)}>
                      {g.supplierName} ({g.items.length} item)
                    </option>
                  ))}
                </select>
              </div>

              {filteredReorderGroups.length === 0 ? (
                <div className="text-center py-12 text-slate-400 italic text-sm">
                  Tidak ada obat/PBF yang cocok dengan pencarian "{reorderSearch}".
                </div>
              ) : filteredReorderGroups.map((group) => {
                const isUnmapped = group.supplierId === 0;
                
                return (
                  <div key={group.supplierId} className="border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                    {/* Supplier Header */}
                    <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Truck className="w-5 h-5 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-slate-800 truncate">{group.supplierName}</h3>
                            {!isUnmapped && (
                              <button
                                type="button"
                                onClick={() => {
                                  setIsReorderOpen(false);
                                  navigate('/dashboard/master/suppliers');
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
                                title="Buka Master PBF / Supplier"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Master PBF
                              </button>
                            )}
                          </div>
                          {group.supplierPhone && (
                            <span className="text-[11px] font-medium text-slate-400">Telp/WA: {group.supplierPhone}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {isUnmapped ? (
                          <span className="px-2.5 py-1 text-[10px] font-bold text-amber-700 bg-amber-50 rounded-full border border-amber-200">
                            PILIH PBF DI KOLOM SUPPLIER AGAR BISA DIBUAT PO
                          </span>
                        ) : (
                          <>
                            {group.supplierPhone && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                onClick={() => openWhatsAppPbf(group)}
                              >
                                <MessageCircle className="w-3.5 h-3.5 mr-1" />
                                WA PBF
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                              disabled={generatingSupplierId === group.supplierId}
                              onClick={() => handleGenerateSingleSupplierPO(group)}
                            >
                              <Sparkles className="w-3.5 h-3.5 mr-1" />
                              {generatingSupplierId === group.supplierId ? 'Membuat...' : 'Buat PO PBF Ini'}
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Table of items */}
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-white hover:bg-white">
                            <TableHead className="font-bold text-xs">Nama Obat</TableHead>
                            <TableHead className="font-bold text-xs">Link PBF / Supplier</TableHead>
                            <TableHead className="font-bold text-xs text-center">Stok Saat Ini</TableHead>
                            <TableHead className="font-bold text-xs text-center">Safety Stock</TableHead>
                            <TableHead className="font-bold text-xs text-center">Avg Jual/Hari</TableHead>
                            <TableHead className="font-bold text-xs text-center">Ambang ROP</TableHead>
                            <TableHead className="font-bold text-xs text-center w-24">Jml Pesan</TableHead>
                            <TableHead className="font-bold text-xs text-right w-36">Est. Harga Beli</TableHead>
                            <TableHead className="font-bold text-xs text-right w-36">Est. Subtotal</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {group.items.map((item) => {
                            const estSubtotal = item.suggestedQuantity * item.lastPurchasePrice;
                            return (
                              <TableRow key={`${item.productId}-${item.branchId}`} className="hover:bg-slate-50/50">
                                <TableCell className="text-left font-semibold text-slate-700">
                                  <div>
                                    <p className="text-sm">{item.productName}</p>
                                    <p className="text-[10px] text-slate-400 font-medium">
                                      SKU: {item.sku || '-'} · {item.branchName}
                                    </p>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1">
                                    <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <select
                                      value={group.supplierId > 0 ? String(group.supplierId) : ''}
                                      disabled={linkingProductId === item.productId}
                                      onChange={(e) => handleLinkProductSupplier(group.supplierId, item, e.target.value)}
                                      className="h-8 max-w-[165px] rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                    >
                                      <option value="">-- Pilih PBF --</option>
                                      {suppliersList?.map((sup: any) => (
                                        <option key={sup.id} value={String(sup.id)}>
                                          {sup.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </TableCell>
                                <TableCell className="text-center font-bold text-slate-700">{item.currentStock}</TableCell>
                                <TableCell className="text-center text-slate-500 font-medium">{item.minimumStock}</TableCell>
                                <TableCell className="text-center">
                                  <div className="flex flex-col items-center">
                                    <span className="font-bold text-slate-700">{item.avgDailySales}</span>
                                    {item.periodDays ? (
                                      <span className="text-[10px] text-slate-400 whitespace-nowrap">
                                        ({item.totalSoldPeriod ?? 0} / {item.periodDays} hr)
                                      </span>
                                    ) : null}
                                  </div>
                                </TableCell>
                                <TableCell className="text-center text-rose-500 font-bold">{item.reorderPoint}</TableCell>
                                <TableCell className="text-center">
                                  <input
                                    type="number"
                                    value={item.suggestedQuantity}
                                    onChange={(e) => handleItemChange(group.supplierId, item.productId, item.branchId, 'suggestedQuantity', parseFloat(e.target.value) || 0)}
                                    className="w-20 px-2 py-1 text-center font-bold rounded-lg border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none text-xs"
                                  />
                                </TableCell>
                                <TableCell className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <span className="text-xs text-slate-400 font-mono">Rp</span>
                                    <input
                                      type="number"
                                      value={item.lastPurchasePrice}
                                      onChange={(e) => handleItemChange(group.supplierId, item.productId, item.branchId, 'lastPurchasePrice', parseFloat(e.target.value) || 0)}
                                      className="w-24 px-2 py-1 text-right font-bold rounded-lg border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none text-xs font-mono"
                                    />
                                  </div>
                                </TableCell>
                                <TableCell className="text-right font-black text-emerald-600">
                                  Rp {estSubtotal.toLocaleString()}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Dialog>

      {/* Modal Import Faktur Pembelian (Excel / CSV) */}
      <Dialog
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        title="Import Data Pembelian Faktur (Excel / CSV)"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsImportOpen(false)}>Batal</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={bulkImportMutation.isPending || parsedImportRows.length === 0 || !importBranchId}
              onClick={() => bulkImportMutation.mutate()}
            >
              {bulkImportMutation.isPending ? 'Mengimpor...' : `Proses Import (${parsedImportRows.length} Faktur)`}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl space-y-2 text-amber-800 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-sm">Format Kolom Faktur Pembelian (17 Kolom)</p>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-[11px] bg-white border-amber-300 text-amber-800 hover:bg-amber-100"
                  onClick={() => handleDownloadPurchaseTemplate('xlsx')}
                >
                  <Download className="w-3 h-3 mr-1" /> Template Excel
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-[11px] bg-white border-amber-300 text-amber-800 hover:bg-amber-100"
                  onClick={() => handleDownloadPurchaseTemplate('csv')}
                >
                  <Download className="w-3 h-3 mr-1" /> Template CSV
                </Button>
              </div>
            </div>
            <p className="font-mono text-[10px] bg-white/70 p-2 rounded-lg border border-amber-200 overflow-x-auto">
              faktur, tanggal, waktu, tunai_kredit, nhari, jatuh_tempo, kode_suplier, suplier, total, dikson_persen, diskon, ppn, ongkos, bayar, kembali, no_pesanan, operator
            </p>
            <p className="text-[11px]">
              *Supplier baru akan dibuat otomatis jika belum terdaftar. Nomor faktur yang sama pada cabang yang sama akan diperbarui (upsert).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Pilih Cabang Tujuan</label>
              <select
                value={importBranchId}
                onChange={(e) => setImportBranchId(e.target.value)}
                disabled={role !== 'ADMIN' && role !== 'OWNER' && !!authBranchId}
                className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:bg-slate-50"
              >
                <option value="">-- Pilih Cabang --</option>
                {branches?.map((b) => (
                  <option key={b.id} value={b.id.toString()}>{b.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={recordDebtOnImport}
                  onChange={(e) => setRecordDebtOnImport(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                Catat ke Hutang Pembelian jika metode Kredit/Hutang
              </label>
            </div>
          </div>

          <div
            className="flex items-center justify-center py-8 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50 hover:border-emerald-500 transition-colors cursor-pointer"
            onClick={() => importFileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={importFileInputRef}
              className="hidden"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportFileChange}
            />
            <div className="text-center">
              <div className="w-12 h-12 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center mx-auto mb-2.5">
                <FileSpreadsheet className="w-6 h-6 text-emerald-600" />
              </div>
              <p className="text-sm font-bold text-slate-800">
                {importFileName ? `File terpilih: ${importFileName}` : 'Upload File Excel (.xlsx/.xls) atau CSV'}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">Mendukung .xlsx, .xls, dan .csv</p>
            </div>
          </div>

          {parsedImportRows.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                Preview Data ({parsedImportRows.length} faktur siap diimpor, menampilkan 5 baris pertama)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-3 py-2">Faktur</th>
                      <th className="px-3 py-2">Tanggal</th>
                      <th className="px-3 py-2">Supplier</th>
                      <th className="px-3 py-2">Metode</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2">No. SP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedImportRows.slice(0, 5).map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50/50">
                        <td className="px-3 py-2 font-mono font-bold text-slate-800">{r.invoiceNumber}</td>
                        <td className="px-3 py-2 text-slate-600">{r.purchaseDate}</td>
                        <td className="px-3 py-2 text-slate-700">{r.supplierName}</td>
                        <td className="px-3 py-2 text-slate-600">{r.paymentMethod}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700">
                          Rp {r.totalAmount.toLocaleString('id-ID')}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-500">{r.orderNumber || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
};

export default PurchasesPage;
