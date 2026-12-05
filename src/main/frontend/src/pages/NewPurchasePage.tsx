import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import api from '../api/api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Trash, Plus, ShoppingCart, ArrowLeft, Save, Package, Search, ChevronDown, X, FileText, TrendingUp, CheckCircle2, Unlink } from 'lucide-react';

import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { toast } from '../components/ui/Toast';

const detailSchema = z.object({
  productId: z.string().min(1, 'Produk wajib dipilih'),
  quantity: z.number().min(0.0001, 'Qty minimal 0.0001'),
  unitPrice: z.number().min(0, 'Harga minimal 0'),
  discountPercent: z.number().min(0).max(100).optional().default(0),
  discountAmount: z.number().min(0).optional().default(0),
  batchNumber: z.string().min(1, 'Batch wajib diisi'),
  expiryDate: z.string().min(1, 'Expired date wajib diisi'),
});

const purchaseSchema = z.object({
  supplierId: z.string().min(1, 'Supplier wajib dipilih'),
  branchId: z.string().min(1, 'Cabang wajib dipilih'),
  purchaseDate: z.string().min(1, 'Tanggal wajib diisi'),
  dueDate: z.string().optional(),
  invoiceNumber: z.string().optional(),
  orderNumber: z.string().optional(),
  status: z.string().default('RECEIVED'),
  paymentMethod: z.string().min(1, 'Metode pembayaran wajib dipilih'),
  notes: z.string().optional(),
  discountPercent: z.number().min(0).max(100).optional().default(0),
  discountAmount: z.number().min(0).optional().default(0),
  taxAmount: z.number().min(0).optional().default(0),
  shippingCost: z.number().min(0).optional().default(0),
  paidAmount: z.number().min(0).optional().default(0),
  details: z.array(detailSchema).min(1, 'Minimal 1 item'),
});

type PurchaseFormValues = z.infer<typeof purchaseSchema>;

interface ProductSearchSelectProps {
  products: any[];
  value: string;
  onChange: (value: string) => void;
}

const ProductSearchSelect: React.FC<ProductSearchSelectProps> = ({ products, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync selected value with search term display
  useEffect(() => {
    const selectedProduct = products.find(p => p.id.toString() === value);
    if (selectedProduct) {
      setSearchTerm(selectedProduct.name);
    } else {
      setSearchTerm('');
    }
  }, [value, products]);

  // Handle outside click to close dropdown and reset search input to current value name
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        const selectedProduct = products.find(p => p.id.toString() === value);
        setSearchTerm(selectedProduct ? selectedProduct.name : '');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value, products]);

  // Filter products by name or SKU
  const filteredProducts = products.filter(p => {
    if (p.active === false) return false;
    const term = searchTerm.toLowerCase();
    return (
      p.name?.toLowerCase().includes(term) ||
      (p.sku && p.sku.toLowerCase().includes(term))
    );
  });

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          className="w-full h-9 rounded-lg border border-slate-200 bg-white pl-8 pr-8 py-1 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none placeholder:text-slate-400 font-medium"
          placeholder="Cari nama obat atau SKU..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setSearchTerm('');
                setIsOpen(false);
              }}
              className="text-slate-400 hover:text-slate-600 focus:outline-none"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none" />
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto p-1">
          {filteredProducts.length === 0 ? (
            <div className="px-3 py-2 text-xs text-slate-400 italic text-center">
              Obat tidak ditemukan
            </div>
          ) : (
            filteredProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`w-full text-left px-3 py-2 text-xs rounded-lg transition-colors flex justify-between items-center ${
                  value === p.id.toString()
                    ? 'bg-emerald-50 text-emerald-700 font-bold'
                    : 'hover:bg-slate-50 text-slate-700 font-semibold'
                }`}
                onClick={() => {
                  onChange(p.id.toString());
                  setSearchTerm(p.name);
                  setIsOpen(false);
                }}
              >
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-slate-800">{p.name}</span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-tight ${
                      p.branch ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {p.branch ? p.branch.name : 'Global'}
                    </span>
                  </div>
                  {p.sku && <span className="text-[10px] text-slate-400 font-mono">SKU: {p.sku}</span>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {p.purchasePrice ? (
                    <span className="text-[10px] text-slate-500 font-mono font-medium">
                      Beli: Rp {Number(p.purchasePrice).toLocaleString()}
                    </span>
                  ) : null}
                  {p.baseUnit && (
                    <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-bold shrink-0">
                      {p.baseUnit}
                    </span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

interface PriceIncreaseInfo {
  productName: string;
  oldPrice: number;
  newPrice: number;
  diff: number;
  pct: number;
}

const LastPurchasePriceComparison: React.FC<{ 
  branchId: string; 
  productId: string; 
  currentPrice: number;
  product?: any;
  onPriceIncreaseChange?: (info: PriceIncreaseInfo | null) => void;
}> = ({ branchId, productId, currentPrice, product, onPriceIncreaseChange }) => {
  const [lastPrice, setLastPrice] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!productId) {
      setLastPrice(null);
      return;
    }

    const fallbackPrice = product?.purchasePrice && Number(product.purchasePrice) > 0
      ? Number(product.purchasePrice)
      : null;

    if (!branchId) {
      setLastPrice(fallbackPrice);
      return;
    }

    setIsLoading(true);
    api.get(`/inventory/branch/${branchId}/product/${productId}/movements`)
      .then(res => {
        const movements = res.data || [];
        const purchaseMovement = movements.find((m: any) => 
          (m.type === 'IN' || m.type === 'ADJUSTMENT') && 
          m.purchasePrice > 0
        );
        if (purchaseMovement) {
          setLastPrice(Number(purchaseMovement.purchasePrice));
        } else {
          setLastPrice(fallbackPrice);
        }
      })
      .catch(() => setLastPrice(fallbackPrice))
      .finally(() => setIsLoading(false));
  }, [branchId, productId, product?.purchasePrice]);

  useEffect(() => {
    if (!onPriceIncreaseChange) return;
    if (lastPrice !== null && lastPrice > 0 && currentPrice > lastPrice) {
      const diff = currentPrice - lastPrice;
      const pct = (diff / lastPrice) * 100;
      onPriceIncreaseChange({
        productName: product?.name || `Produk #${productId}`,
        oldPrice: lastPrice,
        newPrice: currentPrice,
        diff,
        pct,
      });
    } else {
      onPriceIncreaseChange(null);
    }
  }, [lastPrice, currentPrice, product?.name, productId]);

  if (!productId) return null;
  if (isLoading) return <div className="text-[10px] text-slate-400">Memuat harga sebelumnya...</div>;

  const baseUnit = product?.units?.find((u: any) => u.baseUnit) || product?.units?.[0];
  const sellingPrice = baseUnit?.pricePerUnit ? Number(baseUnit.pricePerUnit) : 0;
  const newMarginPct = sellingPrice > 0 && currentPrice > 0
    ? ((sellingPrice - currentPrice) / sellingPrice) * 100
    : null;

  if (lastPrice === null) {
    return (
      <div className="flex flex-col gap-0.5 mt-1">
        <div className="text-[10px] text-slate-400">Belum ada riwayat harga beli</div>
        {sellingPrice > 0 && currentPrice > 0 && (
          <div className={`text-[10px] font-semibold ${currentPrice >= sellingPrice ? 'text-rose-600' : 'text-slate-500'}`}>
            H. Jual: Rp {sellingPrice.toLocaleString()} {newMarginPct !== null ? `(Margin ${newMarginPct.toFixed(1)}%)` : ''}
          </div>
        )}
      </div>
    );
  }

  const diff = currentPrice - lastPrice;
  const pct = lastPrice > 0 ? (diff / lastPrice) * 100 : 0;

  return (
    <div className="flex flex-col gap-0.5 mt-1">
      <div className="text-[10px] text-slate-500">
        Harga beli terakhir: <span className="font-mono text-slate-700 font-bold">Rp {lastPrice.toLocaleString()}</span>
      </div>
      {currentPrice > 0 && diff !== 0 && (
        <div className={`text-[10px] font-extrabold flex items-center gap-1 px-1.5 py-0.5 rounded w-fit ${
          diff > 0
            ? "bg-rose-50 text-rose-600 border border-rose-200"
            : "bg-emerald-50 text-emerald-600 border border-emerald-200"
        }`}>
          {diff > 0 ? (
            <>📈 NAIK +Rp {diff.toLocaleString()} (+{pct.toFixed(1)}%)</>
          ) : (
            <>📉 Turun Rp {Math.abs(diff).toLocaleString()} ({pct.toFixed(1)}%)</>
          )}
        </div>
      )}
      {currentPrice > 0 && diff === 0 && (
        <div className="text-[10px] text-slate-400 font-bold">Harga Stabil</div>
      )}
      {sellingPrice > 0 && currentPrice > 0 && (
        <div className={`text-[10px] font-semibold ${currentPrice >= sellingPrice ? 'text-rose-600 font-bold' : 'text-slate-500'}`}>
          {currentPrice >= sellingPrice
            ? `⚠️ Harga beli ≥ Harga jual (Rp ${sellingPrice.toLocaleString()})!`
            : `H. Jual: Rp ${sellingPrice.toLocaleString()} (Margin ${newMarginPct?.toFixed(1)}%)`}
        </div>
      )}
    </div>
  );
};

const NewPurchasePage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { branchId: authBranchId, role, fullName } = useSelector((state: RootState) => state.auth);
  const [selectedSpId, setSelectedSpId] = useState<string>('');
  const [priceIncreases, setPriceIncreases] = useState<Record<number, PriceIncreaseInfo>>({});

  const { register, control, handleSubmit, watch, setValue, getValues, formState: { errors } } = useForm<PurchaseFormValues>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      purchaseDate: new Date().toISOString().split('T')[0],
      dueDate: new Date().toISOString().split('T')[0],
      status: 'RECEIVED',
      paymentMethod: 'CASH',
      discountPercent: 0,
      discountAmount: 0,
      taxAmount: 0,
      shippingCost: 0,
      paidAmount: 0,
      orderNumber: '',
      details: [{ productId: '', quantity: 0, unitPrice: 0, discountPercent: 0, discountAmount: 0, batchNumber: '', expiryDate: '' }]
    }
  });

  useEffect(() => {
    if (authBranchId && !getValues('branchId')) {
      setValue('branchId', authBranchId.toString());
    }
  }, [authBranchId, setValue, getValues]);

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: "details"
  });

  const { data: suppliers } = useQuery({ queryKey: ['suppliers'], queryFn: () => api.get('/suppliers').then(res => res.data) });
  const { data: branches } = useQuery({ queryKey: ['branches'], queryFn: () => api.get('/branches').then(res => res.data) });
  const { data: products } = useQuery({ queryKey: ['products'], queryFn: () => api.get('/products').then(res => res.data) });
  const { data: inventory } = useQuery({ queryKey: ['inventory'], queryFn: () => api.get('/inventory').then(res => res.data) });
  const { data: draftPOs } = useQuery<any[]>({
    queryKey: ['draft-purchases', authBranchId, role],
    queryFn: () => {
      const params: any = {};
      if (role !== 'ADMIN' && role !== 'OWNER' && authBranchId) {
        params.branchId = authBranchId;
      }
      return api.get('/purchases/drafts', { params }).then(res => res.data);
    }
  });

  const handleSelectSp = (spIdStr: string) => {
    setSelectedSpId(spIdStr);
    setPriceIncreases({});
    if (!spIdStr) {
      setValue('orderNumber', '');
      return;
    }
    const sp = draftPOs?.find((p: any) => p.id.toString() === spIdStr);
    if (!sp) return;

    const year = sp.purchaseDate ? new Date(sp.purchaseDate + 'T00:00:00').getFullYear() : new Date().getFullYear();
    const spNo = sp.orderNumber || `SP/${year}/${sp.id.toString().padStart(4, '0')}`;

    if (sp.supplier?.id) setValue('supplierId', sp.supplier.id.toString());
    if (sp.branch?.id) setValue('branchId', sp.branch.id.toString());
    setValue('orderNumber', spNo);
    setValue('status', 'RECEIVED');
    if (sp.paymentMethod) setValue('paymentMethod', sp.paymentMethod);
    if (sp.notes) setValue('notes', sp.notes);
    setValue('discountPercent', Number(sp.discountPercent || 0));
    setValue('discountAmount', Number(sp.discountAmount || 0));

    if (sp.details && sp.details.length > 0) {
      replace(sp.details.map((d: any) => ({
        productId: d.product?.id ? d.product.id.toString() : '',
        quantity: Number(d.quantity || 0),
        unitPrice: Number(d.unitPrice || d.product?.purchasePrice || 0),
        discountPercent: Number(d.discountPercent || 0),
        discountAmount: Number(d.discountAmount || 0),
        batchNumber: d.batchNumber || '',
        expiryDate: d.expiryDate || '',
      })));
    }
    toast.success(`Data dari ${spNo} berhasil ditarik otomatis!`);
  };

  const handlePriceIncreaseReport = React.useCallback((index: number, info: PriceIncreaseInfo | null) => {
    setPriceIncreases(prev => {
      const existing = prev[index];
      if (!info && !existing) return prev;
      if (info && existing && existing.oldPrice === info.oldPrice && existing.newPrice === info.newPrice && existing.productName === info.productName) {
        return prev;
      }
      const next = { ...prev };
      if (info) {
        next[index] = info;
      } else {
        delete next[index];
      }
      return next;
    });
  }, []);

  const activePriceIncreases = Object.values(priceIncreases);

  const selectedBranchId = watch('branchId');
  const filteredProductsByBranch = products?.filter((p: any) => {
    if (!selectedBranchId) return true;

    // 1. Jika produk terikat ke cabang tertentu
    if (p.branch) {
      return p.branch.id?.toString() === selectedBranchId;
    }

    // 2. Jika produk Global (p.branch null), periksa apakah sudah tercatat di inventori cabang lain
    if (inventory && inventory.length > 0) {
      const prodInvs = inventory.filter((inv: any) => inv.product?.id === p.id);
      if (prodInvs.length > 0) {
        // Hanya tampilkan jika cabang ini memiliki catatan inventori produk tersebut
        return prodInvs.some((inv: any) => inv.branch?.id?.toString() === selectedBranchId);
      }
    }

    // 3. Produk global baru yang belum punya stok/inventori di cabang mana pun
    return true;
  }) || [];

  const detailsValues = watch('details') || [];
  const invoiceDiscPercent = watch('discountPercent') || 0;
  const invoiceDiscAmount = watch('discountAmount') || 0;
  const taxAmount = Number(watch('taxAmount') || 0) || 0;
  const shippingCost = Number(watch('shippingCost') || 0) || 0;
  const paidAmount = Number(watch('paidAmount') || 0) || 0;

  // Hitung subtotal seluruh item (setelah diskon item)
  const itemsSubtotal = detailsValues.reduce((acc, curr) => {
    const qty = curr.quantity || 0;
    const price = curr.unitPrice || 0;
    const gross = qty * price;
    let disc = 0;
    if (curr.discountPercent && curr.discountPercent > 0) {
      disc = (gross * curr.discountPercent) / 100;
    } else if (curr.discountAmount && curr.discountAmount > 0) {
      disc = curr.discountAmount;
    }
    return acc + Math.max(0, gross - disc);
  }, 0);

  // Hitung diskon faktur
  const calculatedInvDiscount = invoiceDiscPercent > 0 
    ? (itemsSubtotal * invoiceDiscPercent) / 100 
    : invoiceDiscAmount;

  const grandTotal = Math.max(0, itemsSubtotal - calculatedInvDiscount + taxAmount + shippingCost);
  const changeAmount = paidAmount > 0 ? Math.max(0, paidAmount - grandTotal) : 0;

  const createMutation = useMutation({
    mutationFn: (data: PurchaseFormValues) => {
      const nowTime = new Date().toTimeString().split(' ')[0];
      const payload = {
        ...data,
        supplier: { id: parseInt(data.supplierId) },
        branch: { id: parseInt(data.branchId) },
        dueDate: data.dueDate || data.purchaseDate,
        purchaseTime: nowTime,
        operatorName: fullName || 'Admin',
        orderNumber: data.orderNumber || '',
        subtotal: itemsSubtotal,
        discountPercent: data.discountPercent || 0,
        discountAmount: calculatedInvDiscount,
        taxAmount: Number(data.taxAmount || 0) || 0,
        shippingCost: Number(data.shippingCost || 0) || 0,
        paidAmount: Number(data.paidAmount || 0) || 0,
        changeAmount,
        totalAmount: grandTotal,
        details: data.details.map(d => {
          const qty = d.quantity || 0;
          const price = d.unitPrice || 0;
          const gross = qty * price;
          const discAmount = (d.discountPercent && d.discountPercent > 0)
            ? (gross * d.discountPercent) / 100
            : (d.discountAmount || 0);
          const subtotal = Math.max(0, gross - discAmount);
          const netPrice = qty > 0 ? (subtotal / qty) : price;

          return {
            product: { id: parseInt(d.productId) },
            quantity: qty,
            unitPrice: price,
            discountPercent: d.discountPercent || 0,
            discountAmount: discAmount,
            netUnitPrice: netPrice,
            batchNumber: d.batchNumber,
            expiryDate: d.expiryDate,
            subtotal: subtotal
          };
        })
      };
      if (selectedSpId) {
        return api.put(`/purchases/${selectedSpId}/receive`, payload);
      }
      return api.post('/purchases', payload);
    },
    onSuccess: () => {
      toast.success(selectedSpId ? 'Faktur dari SP berhasil diterima & stok diperbarui!' : 'Pembelian berhasil disimpan!');
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['draft-purchases'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-notifications'] });
      navigate('/dashboard/purchasing');
    },
    onError: (error: any) => {
      const msg = error.response?.data?.message || (typeof error.response?.data === 'string' ? error.response.data : null) || error.message || 'Terjadi kesalahan sistem';
      toast.error('Gagal menyimpan transaksi pembelian: ' + msg);
    }
  });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard/purchasing')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Tambah Pembelian Baru</h1>
            <p className="text-slate-500 text-sm">Masukkan detail invoice dari supplier.</p>
          </div>
        </div>
        <Button 
          className="bg-emerald-600 hover:bg-emerald-700" 
          onClick={handleSubmit(
            (data) => createMutation.mutate(data),
            (errs) => {
              console.error('Validation errors:', errs);
              toast.error('Mohon periksa kembali form: pastikan supplier, cabang, produk, no. batch, dan expired date sudah diisi lengkap.');
            }
          )}
          disabled={createMutation.isPending}
        >
          <Save className="w-4 h-4 mr-2" />
          {createMutation.isPending ? 'Menyimpan...' : 'Simpan Transaksi'}
        </Button>
      </div>

      {/* Tarik Otomatis dari Surat Pesanan (SP) */}
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-emerald-950">Input Faktur Otomatis dari Surat Pesanan (SP)</h2>
            <p className="text-xs text-emerald-800/80 mt-0.5">
              Pilih SP (Draft PO) yang sudah dibuat di sistem untuk mengisi supplier, cabang, dan daftar obat secara otomatis.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={selectedSpId}
            onChange={(e) => handleSelectSp(e.target.value)}
            className="flex-1 md:w-80 h-10 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          >
            <option value="">-- Input Faktur Manual (Tanpa SP) --</option>
            {draftPOs?.map((sp: any) => {
              const year = sp.purchaseDate ? new Date(sp.purchaseDate + 'T00:00:00').getFullYear() : new Date().getFullYear();
              const spNo = sp.orderNumber || `SP/${year}/${sp.id.toString().padStart(4, '0')}`;
              return (
                <option key={sp.id} value={sp.id.toString()}>
                  {spNo} — {sp.supplier?.name || 'Supplier'} ({sp.details?.length || 0} item)
                </option>
              );
            })}
          </select>
          {selectedSpId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 border-emerald-300 text-emerald-800 hover:bg-emerald-100 shrink-0"
              onClick={() => handleSelectSp('')}
              title="Lepas tautan SP"
            >
              <Unlink className="w-4 h-4 mr-1" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {selectedSpId && (
        <div className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            Mode Terima Faktur dari SP aktif (<strong className="font-mono">{watch('orderNumber')}</strong>). Lengkapi <strong>No. Invoice/Faktur PBF</strong>, <strong>Nomor Batch</strong>, dan <strong>Expired Date</strong>, lalu klik Simpan Transaksi.
          </span>
        </div>
      )}

      {/* Banner Peringatan Kenaikan Harga Beli */}
      {activePriceIncreases.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-2 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span>Perhatian: {activePriceIncreases.length} Obat Mengalami Kenaikan Harga Beli!</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {activePriceIncreases.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-rose-100 text-xs">
                <span className="font-bold text-slate-800 truncate pr-2">{item.productName}</span>
                <div className="flex items-center gap-2 shrink-0 font-mono">
                  <span className="text-slate-400 line-through">Rp {item.oldPrice.toLocaleString()}</span>
                  <span className="font-bold text-rose-600">→ Rp {item.newPrice.toLocaleString()}</span>
                  <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-extrabold text-[10px]">
                    +{item.pct.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Header Section */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-4">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-emerald-600" />
              Info Utama
            </h2>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Supplier</label>
                <select 
                  {...register('supplierId')}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="">Pilih Supplier</option>
                  {suppliers?.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                {errors.supplierId && <p className="text-xs text-red-500">{errors.supplierId.message}</p>}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Cabang Penerima</label>
                <select 
                  {...register('branchId')}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-50"
                  disabled={role !== 'ADMIN' && role !== 'OWNER' && !!authBranchId}
                >
                  <option value="">Pilih Cabang</option>
                  {branches?.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                {errors.branchId && <p className="text-xs text-red-500">{errors.branchId.message}</p>}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Metode Pembayaran</label>
                <select 
                  {...register('paymentMethod')}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="CASH">Tunai (Cash)</option>
                  <option value="TRANSFER">Transfer Bank</option>
                  <option value="HUTANG">Hutang Tempo</option>
                </select>
                {errors.paymentMethod && <p className="text-xs text-red-500">{errors.paymentMethod.message}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Tanggal</label>
                  <Input type="date" {...register('purchaseDate')} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Jatuh Tempo</label>
                  <Input type="date" {...register('dueDate')} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">No. Faktur / Invoice</label>
                  <Input {...register('invoiceNumber')} placeholder="E261122762" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">No. Pesanan (SP)</label>
                  <Input {...register('orderNumber')} placeholder="NSP0008 / SP/..." className="font-mono" />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium">Subtotal Item</span>
                  <span className="font-bold text-slate-700 font-mono">Rp {itemsSubtotal.toLocaleString()}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-50">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">Diskon Faktur (%)</label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      placeholder="0%" 
                      className="h-8 text-xs font-mono"
                      {...register('discountPercent', { valueAsNumber: true })} 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">Potongan (Rp)</label>
                    <Input 
                      type="number" 
                      placeholder="0" 
                      className="h-8 text-xs font-mono"
                      {...register('discountAmount', { valueAsNumber: true })} 
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">PPN (Rp)</label>
                    <Input 
                      type="number" 
                      step="0.01"
                      placeholder="0" 
                      className="h-8 text-xs font-mono"
                      {...register('taxAmount', { valueAsNumber: true })} 
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600">Ongkos Kirim (Rp)</label>
                    <Input 
                      type="number" 
                      step="0.01"
                      placeholder="0" 
                      className="h-8 text-xs font-mono"
                      {...register('shippingCost', { valueAsNumber: true })} 
                    />
                  </div>
                </div>

                {calculatedInvDiscount > 0 && (
                  <div className="flex justify-between items-center text-xs text-rose-600 font-semibold bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-100">
                    <span>Diskon Faktur</span>
                    <span className="font-mono font-bold">- Rp {calculatedInvDiscount.toLocaleString()}</span>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-700 font-bold">Total Pembelian</span>
                    <span className="text-xl font-black text-emerald-600 font-mono">Rp {grandTotal.toLocaleString()}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-50">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-600">Bayar (Rp)</label>
                      <Input 
                        type="number" 
                        step="0.01"
                        placeholder="0" 
                        className="h-8 text-xs font-mono"
                        {...register('paidAmount', { valueAsNumber: true })} 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-600">Kembali (Rp)</label>
                      <div className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 flex items-center text-xs font-mono font-bold text-slate-700">
                        Rp {changeAmount.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-400 text-right italic">
                    *Harga modal (HPP) stok otomatis dihitung dari harga bersih (netto) setelah diskon.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Details Section */}
        <div className="lg:col-span-2">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Package className="w-5 h-5 text-emerald-600" />
                Daftar Item
              </h2>
              <Button type="button" variant="outline" size="sm" onClick={() => append({ productId: '', quantity: 0, unitPrice: 0, discountPercent: 0, discountAmount: 0, batchNumber: '', expiryDate: '' })}>
                <Plus className="w-4 h-4 mr-1.5" />
                Tambah Item
              </Button>
            </div>

            <div className="space-y-4">
              {fields.map((field, index) => (
                <div key={field.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 relative animate-in zoom-in-95 duration-200">
                  <button 
                    type="button" 
                    onClick={() => remove(index)}
                    className="absolute -top-2 -right-2 w-8 h-8 bg-white border border-slate-200 text-slate-400 hover:text-red-500 rounded-full flex items-center justify-center shadow-sm transition-colors z-10"
                  >
                    <Trash className="w-4 h-4" />
                  </button>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="lg:col-span-2 space-y-1.5">
                      <label className="text-[10px] uppercase font-bold text-slate-400">Produk</label>
                      <Controller
                        control={control}
                        name={`details.${index}.productId` as const}
                        render={({ field }) => (
                          <ProductSearchSelect
                            products={filteredProductsByBranch}
                            value={field.value}
                            onChange={(val) => {
                              field.onChange(val);
                              if (val) {
                                const selectedProd = products?.find((p: any) => p.id?.toString() === val);
                                if (selectedProd && selectedProd.purchasePrice && (!getValues(`details.${index}.unitPrice`) || getValues(`details.${index}.unitPrice`) === 0)) {
                                  setValue(`details.${index}.unitPrice`, Number(selectedProd.purchasePrice));
                                }
                              }
                            }}
                          />
                        )}
                      />
                      {errors.details?.[index]?.productId && (
                        <p className="text-[10px] text-red-500 font-medium">{errors.details[index]?.productId?.message}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-bold text-slate-400">Jumlah (Base Unit)</label>
                      <Input 
                        type="number" 
                        step="0.0001"
                        className="h-9"
                        {...register(`details.${index}.quantity` as const, { valueAsNumber: true })} 
                      />
                      {errors.details?.[index]?.quantity && (
                        <p className="text-[10px] text-red-500 font-medium">{errors.details[index]?.quantity?.message}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-bold text-slate-400">Harga Satuan (Bruto)</label>
                      <Input 
                        type="number" 
                        className="h-9 font-mono"
                        {...register(`details.${index}.unitPrice` as const, { valueAsNumber: true })} 
                      />
                      {errors.details?.[index]?.unitPrice && (
                        <p className="text-[10px] text-red-500 font-medium">{errors.details[index]?.unitPrice?.message}</p>
                      )}
                      <LastPurchasePriceComparison 
                        branchId={selectedBranchId}
                        productId={detailsValues[index]?.productId}
                        currentPrice={detailsValues[index]?.unitPrice || 0}
                        product={products?.find((p: any) => p.id?.toString() === detailsValues[index]?.productId)}
                        onPriceIncreaseChange={(info) => handlePriceIncreaseReport(index, info)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-bold text-slate-400">Diskon Item (%)</label>
                      <Input 
                        type="number" 
                        step="0.01"
                        placeholder="0%"
                        className="h-9 font-mono"
                        {...register(`details.${index}.discountPercent` as const, { valueAsNumber: true })} 
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-bold text-slate-400">Potongan Item (Rp)</label>
                      <Input 
                        type="number" 
                        placeholder="Rp 0"
                        className="h-9 font-mono"
                        {...register(`details.${index}.discountAmount` as const, { valueAsNumber: true })} 
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-bold text-slate-400">Batch Number</label>
                      <Input 
                        className="h-9"
                        {...register(`details.${index}.batchNumber` as const)} 
                      />
                      {errors.details?.[index]?.batchNumber && (
                        <p className="text-[10px] text-red-500 font-medium">{errors.details[index]?.batchNumber?.message}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-bold text-slate-400">Expired Date</label>
                      <Input 
                        type="date"
                        min="2020-01-01"
                        max="2099-12-31"
                        className="h-9"
                        {...register(`details.${index}.expiryDate` as const)} 
                      />
                      {errors.details?.[index]?.expiryDate && (
                        <p className="text-[10px] text-red-500 font-medium">{errors.details[index]?.expiryDate?.message}</p>
                      )}
                    </div>

                    <div className="lg:col-span-4 flex flex-wrap items-center justify-between p-2.5 bg-emerald-50/50 rounded-xl border border-emerald-100/50 gap-2">
                       {(() => {
                         const qty = watch(`details.${index}.quantity`) || 0;
                         const price = watch(`details.${index}.unitPrice`) || 0;
                         const gross = qty * price;
                         const discPct = watch(`details.${index}.discountPercent`) || 0;
                         const discAmtInput = watch(`details.${index}.discountAmount`) || 0;
                         const discVal = discPct > 0 ? (gross * discPct) / 100 : discAmtInput;
                         const itemSubtotal = Math.max(0, gross - discVal);
                         const netUnit = qty > 0 ? (itemSubtotal / qty) : price;

                         return (
                           <>
                             <div className="flex flex-wrap items-center gap-3 text-xs">
                               <div>
                                 <span className="text-slate-400 mr-1">Bruto:</span>
                                 <span className="font-semibold text-slate-600 font-mono">Rp {gross.toLocaleString()}</span>
                               </div>
                               {discVal > 0 && (
                                 <div>
                                   <span className="text-slate-400 mr-1">Diskon:</span>
                                   <span className="font-bold text-rose-600 font-mono">- Rp {discVal.toLocaleString()} ({discPct > 0 ? `${discPct}%` : 'Nominal'})</span>
                                 </div>
                               )}
                               <div>
                                 <span className="text-slate-400 mr-1">Harga Bersih (HPP Netto):</span>
                                 <span className="font-bold text-emerald-700 font-mono">Rp {netUnit.toLocaleString()}</span>
                               </div>
                             </div>
                             <div className="flex items-center gap-2">
                                <span className="text-[10px] uppercase font-bold text-emerald-600">Subtotal</span>
                                <span className="text-sm font-black text-emerald-700 font-mono">
                                   Rp {itemSubtotal.toLocaleString()}
                                </span>
                             </div>
                           </>
                         );
                       })()}
                    </div>
                  </div>
                </div>
              ))}
              {errors.details && <p className="text-sm text-red-500 text-center">{errors.details.message}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NewPurchasePage;
