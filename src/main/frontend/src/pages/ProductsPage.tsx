import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import api from '../api/api';
import { Button } from '../components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { Pagination } from '../components/ui/Pagination';
import { Plus, Search, Edit2, Trash2, Package, Barcode, Trash, Upload, Download, FileSpreadsheet } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { cn } from '../lib/utils';
import { readSpreadsheetAsRows, parseCsvTextAsRows, exportObjectsToExcel, exportObjectsToCsv } from '../lib/spreadsheet';
import { Dialog } from '../components/ui/Dialog';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { toast } from '../components/ui/Toast';
import { confirm } from '../components/ui/ConfirmDialog';

const productUnitPriceSchema = z.object({
  priceLabel: z.string().min(1, 'Label wajib diisi'),
  price: z.number().min(0, 'Harga minimal 0'),
});

const productUnitSchema = z.object({
  unitName: z.string().min(1, 'Satuan wajib diisi'),
  conversionToBase: z.number().min(1, 'Minimal 1'),
  baseUnit: z.boolean(),
  pricePerUnit: z.number().min(0, 'Harga minimal 0'),
  additionalPrices: z.array(productUnitPriceSchema).default([]),
});

const productSchema = z.object({
  name: z.string().min(3, 'Nama minimal 3 karakter'),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  categoryId: z.string().optional(),
  branchId: z.string().optional(),
  active: z.boolean().default(true),
  purchasePrice: z.number().min(0, 'Harga beli minimal 0').default(0),
  units: z.array(productUnitSchema).min(1, 'Minimal 1 satuan'),
  stockBranchId: z.string().optional(),
  initialStock: z.number().min(0, 'Minimal 0').optional(),
  initialPurchasePrice: z.number().min(0, 'Harga minimal 0').optional(),
});

type ProductFormValues = z.infer<typeof productSchema>;

interface ProductUnitPrice {
  id?: number;
  priceLabel: string;
  price: number;
}

interface ProductUnit {
  id?: number;
  unitName: string;
  conversionToBase: number;
  baseUnit: boolean;
  pricePerUnit: number;
  additionalPrices?: ProductUnitPrice[];
}

interface Product {
  id: number;
  name: string;
  sku: string;
  barcode: string;
  category: { id: number; name: string } | null;
  branch: { id: number; name: string } | null;
  active: boolean;
  purchasePrice?: number;
  units: ProductUnit[];
}

interface Category {
  id: number;
  name: string;
}

const ProductsPage: React.FC = () => {
  const { branchId, role } = useSelector((state: RootState) => state.auth);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [importData, setImportData] = useState<string>('');
  const [importedRows, setImportedRows] = useState<string[][]>([]);
  const [importedFileName, setImportedFileName] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [viewBranchId, setViewBranchId] = useState<string>('');
  const [showInactive, setShowInactive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const entriesPerPage = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, viewBranchId, showInactive]);

  useEffect(() => {
    if (branchId) {
      setViewBranchId(branchId.toString());
      setSelectedBranchId(branchId.toString());
    }
  }, [branchId]);

  const queryClient = useQueryClient();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await readSpreadsheetAsRows(file);
      setImportedRows(rows);
      setImportedFileName(file.name);
      setImportData(rows.map((r) => r.join(',')).join('\n'));
      toast.success(`File "${file.name}" terbaca (${rows.length} baris).`);
    } catch (err: any) {
      toast.error('Gagal membaca file: ' + (err?.message || 'Format tidak didukung'));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const formatUnitPriceExport = (unit?: ProductUnit) => {
    if (!unit) return '';
    let base = String(unit.pricePerUnit || 0);
    if (unit.additionalPrices && unit.additionalPrices.length > 0) {
      const extras = unit.additionalPrices
        .filter((ap) => ap.priceLabel && ap.price > 0)
        .map((ap) => `${ap.priceLabel}:${ap.price}`);
      if (extras.length > 0) {
        base += '|' + extras.join('|');
      }
    }
    return base;
  };

  const buildProductExportRows = (list: Product[]) => {
    return list.map((p: any) => {
      const baseUnit = p.units?.find((u: ProductUnit) => u.baseUnit) || p.units?.[0];
      const otherUnits = (p.units || [])
        .filter((u: ProductUnit) => u !== baseUnit)
        .sort((a: ProductUnit, b: ProductUnit) => a.conversionToBase - b.conversionToBase);
      const midUnit = otherUnits[0];
      const largeUnit = otherUnits[1];
      const invStock = viewBranchId
        ? inventory?.find((inv: any) => inv.product?.id === p.id)?.stockQuantity ?? 0
        : '';

      return {
        Nama: p.name || '',
        SKU: p.sku || '',
        Kategori: p.category?.name || '',
        Barcode: p.barcode || '',
        Sat1: baseUnit?.unitName || 'PCS',
        Harga1: formatUnitPriceExport(baseUnit),
        Sat2: midUnit?.unitName || '',
        Harga2: formatUnitPriceExport(midUnit),
        Isi2: midUnit?.conversionToBase || '',
        Sat3: largeUnit?.unitName || '',
        Harga3: formatUnitPriceExport(largeUnit),
        Isi3: largeUnit?.conversionToBase || '',
        Stok: invStock,
        Supplier: p.supplier?.name || '',
        HargaBeli: p.purchasePrice || 0,
        Batch: '',
        ExpiredDate: '',
      };
    });
  };

  const handleExportProducts = (format: 'xlsx' | 'csv') => {
    const list = filtered || [];
    if (list.length === 0) {
      toast.error('Tidak ada data obat untuk diekspor.');
      return;
    }
    const rows = buildProductExportRows(list);
    const stamp = new Date().toISOString().split('T')[0];
    if (format === 'xlsx') {
      exportObjectsToExcel(rows, `Data_Obat_Grapi_${stamp}.xlsx`, 'Data Obat');
    } else {
      exportObjectsToCsv(rows, `Data_Obat_Grapi_${stamp}.csv`);
    }
    toast.success(`Berhasil mengekspor ${rows.length} data obat ke ${format.toUpperCase()}.`);
  };

  const handleDownloadProductTemplate = (format: 'xlsx' | 'csv') => {
    const sample = [
      {
        Nama: 'Amoxicillin 500mg',
        SKU: 'AMX500',
        Kategori: 'Obat Keras',
        Barcode: '8991234567890',
        Sat1: 'Tablet',
        Harga1: '1500|Grosir:1200',
        Sat2: 'Strip',
        Harga2: '14000',
        Isi2: 10,
        Sat3: 'Box',
        Harga3: '135000',
        Isi3: 100,
        Stok: 100,
        Supplier: 'PT. Kimia Farma Trading',
        HargaBeli: 1000,
        Batch: 'BATCH-001',
        ExpiredDate: '2027-12-31',
      },
    ];
    if (format === 'xlsx') {
      exportObjectsToExcel(sample, 'Template_Import_Obat_Grapi.xlsx', 'Template Obat');
    } else {
      exportObjectsToCsv(sample, 'Template_Import_Obat_Grapi.csv');
    }
  };

  const { register, handleSubmit, control, reset, watch, setValue, formState: { errors } } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      active: true,
      purchasePrice: 0,
      units: [{ unitName: 'PCS', conversionToBase: 1, baseUnit: true, pricePerUnit: 0, additionalPrices: [] }],
      stockBranchId: '',
      initialStock: 0,
      initialPurchasePrice: 0,
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "units"
  });

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ['products'],
    queryFn: async () => {
      const res = await api.get('/products');
      return res.data;
    },
  });

  const { data: categories } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await api.get('/categories');
      return res.data;
    },
  });

  const { data: branches } = useQuery<any[]>({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/branches');
      return res.data;
    },
  });

  const { data: inventory } = useQuery<any[]>({
    queryKey: ['inventory', viewBranchId],
    queryFn: async () => {
      if (!viewBranchId) return [];
      const res = await api.get(`/inventory/branch/${viewBranchId}`);
      return res.data;
    },
    enabled: !!viewBranchId
  });

  const createMutation = useMutation({
    mutationFn: (data: ProductFormValues) => api.post('/products', {
      ...data,
      categoryId: data.categoryId ? parseInt(data.categoryId) : null,
      stockBranchId: data.stockBranchId ? parseInt(data.stockBranchId) : null,
      branchId: data.branchId ? parseInt(data.branchId) : null,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Produk berhasil ditambahkan');
      handleCloseModal();
    },
    onError: (error: any) => {
      toast.error('Gagal menambah produk: ' + (error.response?.data?.message || error.message));
    }
  });

  const updateMutation = useMutation({
    mutationFn: (data: { id: number; values: ProductFormValues }) =>
      api.put(`/products/${data.id}`, {
        ...data.values,
        categoryId: data.values.categoryId ? parseInt(data.values.categoryId) : null,
        branchId: data.values.branchId ? parseInt(data.values.branchId) : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Data produk berhasil diperbarui');
      handleCloseModal();
    },
    onError: (error: any) => {
      toast.error('Gagal memperbarui data: ' + (error.response?.data?.message || error.message));
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/products/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Produk berhasil dihapus');
    },
    onError: (error: any) => {
      toast.error('Gagal menghapus produk: ' + (error.response?.data?.message || error.response?.data || error.message));
    }
  });

  const bulkCreateMutation = useMutation({
    mutationFn: (data: { items: any[], branchId?: string }) => 
      api.post(`/products/bulk${data.branchId ? `?branchId=${data.branchId}` : ''}`, data.items),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success('Berhasil mengimpor produk');
      setIsImportModalOpen(false);
      setImportData('');
      setSelectedBranchId('');
    },
    onError: (error: any) => {
      toast.error('Gagal impor: ' + (error.response?.data?.message || error.message));
    }
  });

  const handleOpenModal = (product?: Product) => {
    if (product) {
      setSelectedProduct(product);
      reset({
        name: product.name,
        sku: product.sku,
        barcode: product.barcode,
        categoryId: product.category?.id.toString(),
        branchId: product.branch?.id?.toString() || '',
        active: product.active,
        purchasePrice: product.purchasePrice || 0,
        units: product.units.map(u => ({
          unitName: u.unitName,
          conversionToBase: u.conversionToBase,
          baseUnit: u.baseUnit,
          pricePerUnit: u.pricePerUnit,
          additionalPrices: u.additionalPrices?.map(ap => ({
            priceLabel: ap.priceLabel,
            price: ap.price
          })) || []
        })),
        stockBranchId: viewBranchId || '',
        initialStock: 0,
        initialPurchasePrice: product.purchasePrice || 0,
      });
    } else {
      setSelectedProduct(null);
      reset({
        name: '',
        sku: '',
        barcode: '',
        categoryId: '',
        branchId: branchId?.toString() || viewBranchId || '',
        active: true,
        purchasePrice: 0,
        units: [{ unitName: 'PCS', conversionToBase: 1, baseUnit: true, pricePerUnit: 0, additionalPrices: [] }],
        stockBranchId: '',
        initialStock: 0,
        initialPurchasePrice: 0,
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedProduct(null);
    reset();
  };

  const onSubmit = (data: ProductFormValues) => {
    console.log("Payload data ", data);
    if (selectedProduct) {
      updateMutation.mutate({ id: selectedProduct.id, values: data });
    } else {
      createMutation.mutate(data);
    }
  };

  const filtered = products?.filter(p => {
    if (!showInactive && !p.active) return false;

    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          p.sku?.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;

    // Filter by branch if a branch is selected
    if (viewBranchId) {
      const isForBranch = !p.branch || p.branch.id.toString() === viewBranchId;
      if (!isForBranch) return false;
      const hasInventory = inventory?.some(inv => inv.product.id === p.id);
      return !!hasInventory;
    }

    return true;
  }).sort((a, b) => b.id - a.id);

  const totalEntries = filtered?.length || 0;
  const totalPages = Math.ceil(totalEntries / entriesPerPage);
  const indexOfLastEntry = currentPage * entriesPerPage;
  const indexOfFirstEntry = indexOfLastEntry - entriesPerPage;
  const currentEntries = filtered?.slice(indexOfFirstEntry, indexOfLastEntry) || [];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Daftar Produk</h1>
          <p className="text-slate-500 text-sm">Kelola inventori obat dan alat kesehatan.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="flex items-center gap-1.5 border-slate-200 text-xs"
            onClick={() => handleExportProducts('xlsx')}
          >
            <Download className="w-4 h-4 text-emerald-600" />
            Export Excel
          </Button>
          <Button
            variant="outline"
            className="flex items-center gap-1.5 border-slate-200 text-xs"
            onClick={() => handleExportProducts('csv')}
          >
            <Download className="w-4 h-4 text-slate-500" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            className="flex items-center gap-1.5 border-slate-200 text-xs"
            onClick={() => {
              setImportedRows([]);
              setImportedFileName('');
              setImportData('');
              setIsImportModalOpen(true);
            }}
          >
            <Upload className="w-4 h-4 text-blue-600" />
            Import
          </Button>
          <Button
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-100"
            onClick={() => handleOpenModal()}
          >
            <Plus className="w-4 h-4" />
            Tambah Produk
          </Button>
        </div>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Cari nama, SKU, atau barcode..."
                className="pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">Filter Cabang:</label>
              <select
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none min-w-[180px] disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-50"
                value={viewBranchId}
                onChange={(e) => setViewBranchId(e.target.value)}
                disabled={role !== 'ADMIN' && role !== 'OWNER' && !!branchId}
              >
                {(role === 'ADMIN' || role === 'OWNER' || !branchId) && <option value="">Semua Cabang (Tanpa Filter)</option>}
                {branches?.map(branch => (
                  <option key={branch.id} value={branch.id.toString()}>{branch.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto shrink-0 bg-slate-50 px-3 py-2 rounded-xl border border-slate-150 hover:bg-slate-100/75 transition-colors">
            <input
              type="checkbox"
              id="show-inactive-checkbox"
              className="w-4 h-4 text-emerald-600 border-slate-350 rounded focus:ring-emerald-500 cursor-pointer accent-emerald-600"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
            />
            <label htmlFor="show-inactive-checkbox" className="text-xs text-slate-700 font-bold uppercase tracking-wide cursor-pointer select-none">
              Tampilkan Produk Non-aktif
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produk</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Cabang</TableHead>
                <TableHead>SKU/Barcode</TableHead>
                {viewBranchId && <TableHead>Stok</TableHead>}
                <TableHead>Harga Beli</TableHead>
                <TableHead>Harga (Base)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={viewBranchId ? 9 : 8} className="h-32 text-center text-slate-400">
                    Memuat data...
                  </TableCell>
                </TableRow>
              ) : filtered?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={viewBranchId ? 9 : 8} className="h-32 text-center text-slate-400">
                    Tidak ada data ditemukan.
                  </TableCell>
                </TableRow>
              ) : (
                currentEntries?.map((product, index) => {
                  const baseUnit = product?.units?.find(u => u.baseUnit);
                  return (
                    <motion.tr 
                      key={product.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="group border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors"
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-slate-50 rounded-lg flex items-center justify-center shrink-0">
                            <Package className="w-5 h-5 text-slate-400" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 truncate">{product.name}</p>
                            <div className="flex flex-wrap gap-1 mt-0.5">
                               <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold uppercase tracking-tight">
                                  {baseUnit?.unitName || '-'}
                               </span>
                               {product.units?.filter(u => !u.baseUnit).map(u => (
                                  <span key={u.id || u.unitName} className="text-[10px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-bold uppercase tracking-tight">
                                     1 {u.unitName} = {u.conversionToBase} {baseUnit?.unitName}
                                  </span>
                               ))}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="px-2 py-1 bg-emerald-50 text-emerald-600 rounded-md text-xs font-medium whitespace-nowrap">
                          {product.category?.name || 'Tanpa Kategori'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={cn(
                          "px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap",
                          product.branch
                            ? "bg-blue-50 text-blue-600 border border-blue-100"
                            : "bg-slate-50 text-slate-500 border border-slate-200"
                        )}>
                          {product.branch?.name || 'Global'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1 text-xs text-slate-500">
                          <p className="flex items-center gap-1">
                            <span className="font-semibold text-slate-700">SKU:</span> {product.sku || '-'}
                          </p>
                          <p className="flex items-center gap-1">
                            <Barcode className="w-3 h-3" /> {product.barcode || '-'}
                          </p>
                        </div>
                      </TableCell>
                      {viewBranchId && (
                        <TableCell>
                          <div className={cn(
                             "inline-flex items-center px-2 py-1 rounded-lg font-bold text-sm",
                             (inventory?.find(inv => inv.product.id === product.id)?.stockQuantity || 0) > 0 
                               ? "bg-emerald-50 text-emerald-700" 
                               : "bg-red-50 text-red-600"
                          )}>
                            {inventory?.find(inv => inv.product.id === product.id)?.stockQuantity || 0}
                          </div>
                        </TableCell>
                      )}
                      <TableCell className="font-mono text-slate-700 font-semibold whitespace-nowrap">
                        Rp {(product.purchasePrice || 0).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-medium text-slate-800 whitespace-nowrap">
                        {baseUnit ? `Rp ${baseUnit.pricePerUnit.toLocaleString()}` : '-'}
                      </TableCell>
                      <TableCell>
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap",
                          product.active
                            ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                            : "bg-slate-100 text-slate-500 border border-slate-200"
                        )}>
                          {product.active ? 'Aktif' : 'Non-aktif'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:bg-emerald-50 text-slate-400 hover:text-emerald-600"
                            onClick={() => handleOpenModal(product)}
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:bg-red-50 text-slate-400 hover:text-red-600"
                            onClick={async () => {
                              const isConfirmed = await confirm({
                                title: 'Hapus Produk',
                                message: `Apakah Anda yakin ingin menghapus produk "${product.name}"?`,
                                confirmText: 'Ya, Hapus',
                                type: 'danger'
                              });
                              if (isConfirmed) {
                                deleteMutation.mutate(product.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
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
          label="Produk"
        />
      </div>

      <Dialog
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={selectedProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={handleCloseModal}>Batal</Button>
            <Button
              onClick={handleSubmit(onSubmit)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {selectedProduct ? 'Simpan Perubahan' : 'Tambah Produk'}
            </Button>
          </>
        }
      >
        <form className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Nama Produk</label>
                <Input
                  {...register('name')}
                  placeholder="Contoh: Amoxicillin 500mg"
                  className={errors.name ? 'border-red-500' : ''}
                />
                {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">SKU</label>
                  <Input {...register('sku')} placeholder="SKU-XXXX" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Barcode</label>
                  <Input {...register('barcode')} placeholder="899xxxxx" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Kategori</label>
                <select
                  {...register('categoryId')}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="">Pilih Kategori</option>
                  {categories?.map(cat => (
                    <option key={cat.id} value={cat.id.toString()}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Cabang Pemilik Produk</label>
                <select
                  {...register('branchId')}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  disabled={role !== 'ADMIN' && role !== 'OWNER' && !!branchId}
                >
                  <option value="">Semua Cabang (Global)</option>
                  {branches?.map(b => (
                    <option key={b.id} value={b.id.toString()}>{b.name}</option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400">
                  Pilih cabang spesifik jika produk ini hanya ada di cabang tersebut.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700 flex items-center justify-between">
                  <span>Harga Beli (HPP Acuan)</span>
                  <span className="text-[11px] text-slate-400 font-normal">Per satuan dasar</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>
                  <Input
                    type="number"
                    min="0"
                    {...register('purchasePrice', { valueAsNumber: true })}
                    placeholder="0"
                    className="pl-9 h-10 font-semibold text-slate-800 focus:ring-emerald-500"
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Harga beli modal produk dari supplier (acuan HPP dan pengadaan).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  {...register('active')}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                />
                <label className="text-sm text-slate-700 font-medium">Produk Aktif</label>
              </div>

              {!selectedProduct && (
                <div className="space-y-4 pt-4 border-t border-slate-100 animate-in slide-in-from-top-2 duration-300">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                    <Package className="w-4 h-4 text-emerald-600" />
                    Stok Awal & Alokasi (Opsional)
                  </h3>
                  
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Cabang Alokasi</label>
                    <select
                      {...register('stockBranchId')}
                      className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      <option value="">-- Pilih Cabang --</option>
                      {branches?.map(b => (
                        <option key={b.id} value={b.id.toString()}>{b.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Jumlah Stok</label>
                      <Input
                        type="number"
                        {...register('initialStock', { valueAsNumber: true })}
                        placeholder="0"
                        className="h-10 bg-slate-50 focus:bg-white focus:ring-emerald-500 font-semibold"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Harga Beli Dasar</label>
                      <Input
                        type="number"
                        {...register('initialPurchasePrice', { valueAsNumber: true })}
                        placeholder="Rp"
                        className="h-10 bg-slate-50 focus:bg-white focus:ring-emerald-500 font-semibold"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4 border-l border-slate-100 pl-0 md:pl-6">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold text-slate-800">Daftar Satuan (Multi-Unit)</label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8"
                  onClick={() => append({ unitName: '', conversionToBase: 1, baseUnit: false, pricePerUnit: 0, additionalPrices: [] })}
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Tambah Satuan
                </Button>
              </div>

              <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                {fields.map((field, index) => {
                  const additionalPrices = watch(`units.${index}.additionalPrices`) || [];
                  return (
                    <div key={field.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <Input
                          {...register(`units.${index}.unitName` as const)}
                          placeholder="Satuan (Pcs, Box, Strip)"
                          className="h-8"
                        />
                        {fields.length > 1 && (
                          <button
                            type="button"
                            onClick={() => remove(index)}
                            className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-md transition-colors"
                          >
                            <Trash className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400">Harga Jual Utama</label>
                          <Input
                            type="number"
                            {...register(`units.${index}.pricePerUnit` as const, { valueAsNumber: true })}
                            placeholder="Rp"
                            className="h-8 font-semibold text-emerald-600 bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400">Konversi ke Base</label>
                          <Input
                            type="number"
                            {...register(`units.${index}.conversionToBase` as const, { valueAsNumber: true })}
                            placeholder="1"
                            className="h-8"
                            disabled={watch(`units.${index}.baseUnit`)}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          {...register(`units.${index}.baseUnit` as const)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              // Ensure only one base unit
                              fields.forEach((_, i) => {
                                if (i !== index) setValue(`units.${i}.baseUnit`, false);
                              });
                              setValue(`units.${index}.conversionToBase`, 1);
                            }
                          }}
                          className="w-3 h-3 rounded text-emerald-600 focus:ring-emerald-500"
                        />
                        <label className="text-[11px] text-slate-600 font-medium">Jadikan Satuan Dasar</label>
                      </div>

                      {/* Additional Price Tiers Section */}
                      <div className="space-y-2 pt-2 border-t border-slate-200/60">
                        <label className="text-[10px] uppercase font-bold text-slate-400 block">Variasi Harga Lainnya (Medis, Grosir, dll.)</label>
                        <div className="space-y-2">
                          {additionalPrices.map((_: any, pIndex: number) => (
                            <div key={pIndex} className="flex gap-2 items-center">
                              <Input
                                placeholder="Contoh: Medis"
                                className="h-8 flex-1 text-xs"
                                {...register(`units.${index}.additionalPrices.${pIndex}.priceLabel` as const)}
                              />
                              <Input
                                type="number"
                                placeholder="Rp"
                                className="h-8 w-28 text-xs font-bold text-slate-700"
                                {...register(`units.${index}.additionalPrices.${pIndex}.price` as const, { valueAsNumber: true })}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const currentPrices = [...additionalPrices];
                                  currentPrices.splice(pIndex, 1);
                                  setValue(`units.${index}.additionalPrices`, currentPrices);
                                }}
                                className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded transition-colors"
                              >
                                <Trash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 transition-colors pl-1"
                            onClick={() => {
                              setValue(`units.${index}.additionalPrices`, [...additionalPrices, { priceLabel: '', price: 0 }]);
                            }}
                          >
                            <Plus className="w-3 h-3" />
                            Tambah Variasi Harga
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {errors.units && <p className="text-xs text-red-500">{errors.units.message}</p>}
            </div>
          </div>
        </form>
      </Dialog>

      {/* Import Modal */}
      <Dialog
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Import Produk (Bulk)"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsImportModalOpen(false)}>Batal</Button>
             <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={bulkCreateMutation.isPending}
              onClick={() => {
                 const parsePriceString = (priceStr: string) => {
                    if (!priceStr) return { pricePerUnit: 0, additionalPrices: [] };
                    const cleanStr = priceStr.trim();
                    if (cleanStr.includes('|')) {
                       const parts = cleanStr.split('|');
                       const pricePerUnit = parseFloat(parts[0]) || 0;
                       const additionalPrices: { priceLabel: string; price: number }[] = [];
                       for (let i = 1; i < parts.length; i++) {
                          const part = parts[i].trim();
                          if (part.includes(':')) {
                             const [label, priceVal] = part.split(':');
                             const price = parseFloat(priceVal) || 0;
                             if (label && label.trim() && price > 0) {
                                additionalPrices.push({
                                   priceLabel: label.trim(),
                                   price: price
                                });
                             }
                          }
                       }
                       return { pricePerUnit, additionalPrices };
                    }
                    return { pricePerUnit: parseFloat(cleanStr) || 0, additionalPrices: [] };
                 };

                 const parseDateFlexible = (raw?: string): string | null => {
                    if (!raw || !raw.trim()) return null;
                    const s = raw.trim();
                    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
                    const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
                    if (dmy) {
                       return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
                    }
                    return null;
                 };

                 const rawRows = importedRows.length > 0 ? importedRows : parseCsvTextAsRows(importData);
                 const dataRows = rawRows.filter((cols, idx) => {
                    if (!cols || cols.length === 0 || !cols[0]?.trim()) return false;
                    if (idx === 0) {
                       const firstCol = cols[0].trim().toLowerCase();
                       if (firstCol === 'nama' || firstCol === 'name' || firstCol === 'nama obat' || firstCol === 'nama_obat' || firstCol === 'produk') {
                          return false;
                       }
                    }
                    return true;
                 });

                 if (dataRows.length === 0) {
                    toast.error('Tidak ada data produk yang valid untuk diimpor.');
                    return;
                 }

                 const data = dataRows.map(cols => {
                    const [
                       name, sku, categoryName, barcode,
                       baseUnit, basePrice, 
                       midUnit, midPrice, midConv, 
                       largeUnit, largePrice, largeConv,
                       stock, supplier, purchasePrice,
                       batchNumber, expiryDateRaw
                    ] = cols;
                    
                    const units = [];
                    // 1. Satuan Dasar
                    const parsedBase = parsePriceString(basePrice || '');
                    units.push({
                       unitName: baseUnit?.trim() || 'PCS',
                       pricePerUnit: parsedBase.pricePerUnit,
                       additionalPrices: parsedBase.additionalPrices,
                       conversionToBase: 1,
                       baseUnit: true
                    });

                    // 2. Satuan Tengah (Strip)
                    if (midUnit && midUnit.trim()) {
                       const parsedMid = parsePriceString(midPrice || '');
                       units.push({
                          unitName: midUnit.trim(),
                          pricePerUnit: parsedMid.pricePerUnit,
                          additionalPrices: parsedMid.additionalPrices,
                          conversionToBase: parseInt(midConv) || 1,
                          baseUnit: false
                       });
                    }

                    // 3. Satuan Besar (Box)
                    if (largeUnit && largeUnit.trim()) {
                       const parsedLarge = parsePriceString(largePrice || '');
                       units.push({
                          unitName: largeUnit.trim(),
                          pricePerUnit: parsedLarge.pricePerUnit,
                          additionalPrices: parsedLarge.additionalPrices,
                          conversionToBase: parseInt(largeConv) || 1,
                          baseUnit: false
                       });
                    }

                    return {
                       name: name?.trim(),
                       sku: sku?.trim(),
                       categoryName: categoryName?.trim(),
                       barcode: barcode?.trim(),
                       initialStock: parseFloat(stock) || 0,
                       supplierName: supplier?.trim(),
                       purchasePrice: purchasePrice ? (parseFloat(purchasePrice) || 0) : 0,
                       batchNumber: batchNumber?.trim() || undefined,
                       expiryDate: parseDateFlexible(expiryDateRaw),
                       units
                    };
                 });
                 bulkCreateMutation.mutate({ items: data, branchId: selectedBranchId });
              }}
            >
              {bulkCreateMutation.isPending ? 'Mengimpor...' : 'Proses Import'}
            </Button>
          </>
        }
      >
        <div className="space-y-6">
            <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex gap-3 text-amber-700 text-sm animate-in fade-in duration-200">
               <Download className="w-5 h-5 shrink-0" />
               <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                     <p className="font-bold text-base">Panduan Import Migrasi Obat (Excel / CSV)</p>
                     <div className="flex items-center gap-1.5">
                        <Button
                           type="button"
                           variant="outline"
                           size="sm"
                           className="h-7 text-[11px] bg-white border-amber-300 text-amber-800 hover:bg-amber-100"
                           onClick={() => handleDownloadProductTemplate('xlsx')}
                        >
                           <Download className="w-3 h-3 mr-1" /> Template Excel
                        </Button>
                        <Button
                           type="button"
                           variant="outline"
                           size="sm"
                           className="h-7 text-[11px] bg-white border-amber-300 text-amber-800 hover:bg-amber-100"
                           onClick={() => handleDownloadProductTemplate('csv')}
                        >
                           <Download className="w-3 h-3 mr-1" /> Template CSV
                        </Button>
                     </div>
                  </div>
                  <p className="opacity-80 leading-relaxed text-[11px]">
                     Format: <b>Nama, SKU, Kategori, Barcode, Sat1, Harga1, Sat2, Harga2, Isi2, Sat3, Harga3, Isi3, Stok, Supplier, HargaBeli, Batch, ExpiredDate</b>
                  </p>
                  <div className="mt-2 p-3 bg-white/60 rounded-xl border border-amber-200 text-[11px] space-y-1">
                     <p><b>Mendukung Upsert:</b> Jika SKU/Nama obat sudah ada, data akan diperbarui otomatis tanpa duplikat.</p>
                     <p className="text-emerald-700 font-bold mt-1 flex items-center gap-1">🔥 Multi-Harga Dinamis (Kolom Harga):</p>
                     <p className="text-slate-600 pl-1 leading-relaxed">
                        Contoh: <code className="bg-white/80 px-1.5 py-0.5 rounded font-mono font-bold text-emerald-800 text-[10px]">1500|Medis:1300|Grosir:1200</code>
                     </p>
                     <p className="text-amber-600 font-medium pt-0.5">*Kolom Stok, Supplier, HargaBeli, Batch & ExpiredDate bersifat opsional.</p>
                  </div>
               </div>
            </div>

           <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700">Pilih Cabang (Untuk Alokasi Stok):</label>
              <select
                className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-slate-50"
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                disabled={role !== 'ADMIN' && role !== 'OWNER' && !!branchId}
              >
                {(role === 'ADMIN' || role === 'OWNER' || !branchId) && <option value="">-- Pilih Cabang --</option>}
                {branches?.map(branch => (
                  <option key={branch.id} value={branch.id.toString()}>{branch.name}</option>
                ))}
              </select>
              <p className="text-[10px] text-slate-500">*Wajib dipilih jika ingin memasukkan stok awal.</p>
           </div>

           <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700">Preview / Paste Data CSV (Opsional jika tidak upload file):</label>
              <textarea 
                className="w-full h-36 rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-[10px] focus:ring-2 focus:ring-emerald-500 focus:outline-none focus:bg-white transition-all"
                placeholder="Nama,SKU,Kategori,Barcode,Sat1,Harga1,Sat2,Harga2,Isi2,Sat3,Harga3,Isi3,Stok,Supplier,HargaBeli&#10;Amoxicillin,AMX01,Obat,89912345,Tablet,1500,Strip,14000,10,Box,135000,100,50,PT. Sehat,1000"
                value={importData}
                onChange={(e) => {
                  setImportData(e.target.value);
                  setImportedRows([]);
                  setImportedFileName('');
                }}
              />
           </div>

           <div 
             className="flex items-center justify-center py-8 border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/50 group hover:border-emerald-500 transition-colors cursor-pointer"
             onClick={() => fileInputRef.current?.click()}
           >
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
              />
              <div className="text-center">
                 <div className="w-14 h-14 bg-white rounded-2xl shadow-sm border border-slate-100 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                    <FileSpreadsheet className="w-7 h-7 text-emerald-600" />
                 </div>
                 <p className="text-sm font-bold text-slate-800">
                   {importedFileName ? `File terpilih: ${importedFileName}` : 'Upload File Excel (.xlsx/.xls) atau CSV'}
                 </p>
                 <p className="text-xs text-slate-400 mt-1">Mendukung .xlsx, .xls, dan .csv</p>
              </div>
           </div>
        </div>
      </Dialog>
    </div>
  );
};

export default ProductsPage;
