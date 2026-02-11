import React, { useState, useEffect, useMemo } from 'react';
import { useMoneyData } from './hooks/useMoneyData';
import {
  PieChart,
  Wallet,
  TrendingUp,
  TrendingDown,
  Calendar,
  Plus,
  Trash2,
  ShoppingBag,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  Target,
  X,
  AlertTriangle,
  Moon,
  Sun,
  Download,
  ArrowUpCircle,
  ArrowDownCircle,
  Settings
} from 'lucide-react';

// --- Komponen Utilitas ---

const formatCurrency = (amount) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};

const formatDate = (dateString) => {
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  return new Date(dateString).toLocaleDateString('id-ID', options);
};

// --- Komponen Utama ---

export default function App() {
  // --- STATE (Refactored to Hook) ---
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [showBudgetModal, setShowBudgetModal] = useState(false);

  const {
    transactions,
    wishlist,
    monthlyBudget,
    setMonthlyBudget,
    addTransaction: addTransAction, // Rename to avoid conflict with local func
    deleteTransaction: deleteTransAction,
    setWishlist,
    isSupabaseConfigured
  } = useMoneyData();

  // State Form Transaksi
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('expense'); // 'expense' or 'income'
  const [category, setCategory] = useState('Makanan');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  // State Form Wishlist
  const [wishName, setWishName] = useState('');
  const [wishPrice, setWishPrice] = useState('');

  // Filter & Modal Hapus
  const [filterMode, setFilterMode] = useState('monthly');
  const [deleteConfig, setDeleteConfig] = useState({ isOpen: false, type: null, id: null });

  // --- EFFECT (Theme only) ---

  useEffect(() => {
    const savedTheme = localStorage.getItem('dompetPintar_theme');
    if (savedTheme === 'dark') setIsDarkMode(true);
  }, []);

  useEffect(() => {
    localStorage.setItem('dompetPintar_theme', isDarkMode ? 'dark' : 'light');
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // --- ACTIONS ---

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  const handleAddTransaction = (e) => {
    e.preventDefault();
    if (!amount || !category) return;

    const newTransaction = {
      id: Date.now(), // Temporary ID for optimistic UI
      amount: parseInt(amount),
      type,
      category: type === 'income' ? 'Pemasukan' : category,
      note,
      date
    };

    addTransAction(newTransaction);

    setAmount('');
    setNote('');
    if (type === 'income') setType('expense');
  };

  const handleAddWishlist = (e) => {
    e.preventDefault();
    if (!wishName || !wishPrice) return;

    const newItem = { id: Date.now(), name: wishName, price: parseInt(wishPrice), isBought: false };
    // We didn't implement addWishlist in hook yet, so modify setWishlist directly (local only/broken for Supabase for now unless we fix hook)
    // IMPORTANT: The hook needs addWishlist. I will fix the hook in next step or use setWishlist which won't sync to DB well.
    // For now let's just use setWishlist locally as placeholder or update the hook.
    setWishlist(prev => [newItem, ...prev]);

    setWishName('');
    setWishPrice('');
  };

  const toggleWishlist = (id) => {
    setWishlist(wishlist.map(item => item.id === id ? { ...item, isBought: !item.isBought } : item));
  };

  const initiateDelete = (type, id) => setDeleteConfig({ isOpen: true, type, id });
  const cancelDelete = () => setDeleteConfig({ isOpen: false, type: null, id: null });

  const confirmDelete = () => {
    if (deleteConfig.type === 'transaction') {
      deleteTransAction(deleteConfig.id);
    } else if (deleteConfig.type === 'wishlist') {
      setWishlist(wishlist.filter(w => w.id !== deleteConfig.id));
    }
    setDeleteConfig({ isOpen: false, type: null, id: null });
  };

  const exportCSV = () => {
    const headers = ['Tanggal', 'Tipe', 'Kategori', 'Catatan', 'Jumlah'];
    const csvContent = [
      headers.join(','),
      ...transactions.map(t =>
        `${t.date},${t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'},${t.category},"${t.note}",${t.amount}`
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Laporan_Keuangan_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  // --- STATISTICS ENGINE ---

  const stats = useMemo(() => {
    const today = new Date();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();

    let incomeTotal = 0;
    let expenseTotal = 0;
    let prevExpenseTotal = 0;
    let categoryBreakdown = {};

    transactions.forEach(t => {
      const tDate = new Date(t.date);
      let isCurrent = false;
      let isPrevious = false;

      // Filter Logic
      if (filterMode === 'daily') {
        isCurrent = tDate.toDateString() === today.toDateString();
        const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
        isPrevious = tDate.toDateString() === yesterday.toDateString();
      } else if (filterMode === 'monthly') {
        isCurrent = tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear;
        const lastMonth = new Date(today); lastMonth.setMonth(lastMonth.getMonth() - 1);
        isPrevious = tDate.getMonth() === lastMonth.getMonth() && tDate.getFullYear() === lastMonth.getFullYear();
      } else if (filterMode === 'yearly') {
        isCurrent = tDate.getFullYear() === currentYear;
        isPrevious = tDate.getFullYear() === currentYear - 1;
      }

      if (isCurrent) {
        if (t.type === 'income') {
          incomeTotal += t.amount;
        } else {
          expenseTotal += t.amount;
          // Category Breakdown
          categoryBreakdown[t.category] = (categoryBreakdown[t.category] || 0) + t.amount;
        }
      }
      if (isPrevious && t.type === 'expense') {
        prevExpenseTotal += t.amount;
      }
    });

    // Budget Logic
    const budgetProgress = monthlyBudget > 0 ? (expenseTotal / monthlyBudget) * 100 : 0;
    let budgetStatus = 'safe'; // safe, warning, danger
    if (budgetProgress > 90) budgetStatus = 'danger';
    else if (budgetProgress > 75) budgetStatus = 'warning';

    // Insight
    let suggestion = "";
    if (expenseTotal > prevExpenseTotal && prevExpenseTotal > 0) suggestion = "Pengeluaran naik! Coba kurangi jajan.";
    else if (expenseTotal < prevExpenseTotal) suggestion = "Bagus! Anda lebih hemat dari periode lalu."; else if
      (incomeTotal > 0 && expenseTotal > incomeTotal) suggestion = "Hati-hati, pengeluaran lebih besar dari pemasukan!";
    else suggestion = "Pertahankan keseimbangan keuanganmu.";

    return {
      incomeTotal,
      expenseTotal,
      balance: incomeTotal - expenseTotal,
      prevExpenseTotal,
      categoryBreakdown,
      budgetProgress,
      budgetStatus,
      suggestion
    };
  }, [transactions, filterMode, monthlyBudget]);

  // --- RENDER ---

  return (
    <div className={`${isDarkMode ? 'dark' : ''} wrapper`}>
      <div
        className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-800 dark:text-gray-100 font-sans pb-20 md:pb-0 transition-colors duration-300">

        {/* HEADER */}
        <header
          className="bg-indigo-600 dark:bg-indigo-900 text-white p-6 shadow-lg rounded-b-3xl md:rounded-none transition-colors duration-300">
          <div className="max-w-4xl mx-auto flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Wallet className="w-6 h-6" /> DompetPintar
              </h1>
              <p className="text-indigo-200 text-sm mt-1">Kelola uangmu, wujudkan impianmu.</p>
            </div>
            <div className="flex gap-2 items-center">
              <button onClick={toggleTheme}
                className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition backdrop-blur-sm"
                title={isDarkMode ? "Mode Terang" : "Mode Gelap"}>
                {isDarkMode ?
                  <Sun size={20} /> :
                  <Moon size={20} />}
              </button>
              <div className="hidden md:flex gap-2 ml-4">
                {['dashboard', 'history', 'wishlist'].map(tab => (
                  <button key={tab} onClick={() => setActiveTab(tab)}
                    className={`px-4 py-2 rounded-lg capitalize transition ${activeTab === tab ? 'bg-white text-indigo-900 font-bold' : 'text-indigo-100 hover:bg-indigo-800'}`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">

          {/* DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 animate-fade-in">

              {/* Filter & Date */}
              <div className="flex justify-center">
                <div
                  className="flex bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
                  {['daily', 'monthly', 'yearly'].map((mode) => (
                    <button key={mode} onClick={() => setFilterMode(mode)}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${filterMode === mode
                        ? 'bg-indigo-100 dark:bg-indigo-700 text-indigo-700 dark:text-indigo-100'
                        : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                    >
                      {mode === 'daily' ? 'Harian' : mode === 'monthly' ? 'Bulanan' : 'Tahunan'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Pemasukan */}
                <div
                  className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                  <div className="flex gap-3 items-center mb-2">
                    <div className="p-2 bg-green-100 dark:bg-green-900/30 text-green-600 rounded-lg">
                      <ArrowUpCircle size={20} />
                    </div>
                    <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Pemasukan</span>
                  </div>
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">
                    {formatCurrency(stats.incomeTotal)}</div>
                </div>

                {/* Pengeluaran */}
                <div
                  className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                  <div className="flex gap-3 items-center mb-2">
                    <div className="p-2 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-lg">
                      <ArrowDownCircle size={20} />
                    </div>
                    <span
                      className="text-sm font-medium text-gray-500 dark:text-gray-400">Pengeluaran</span>
                  </div>
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">
                    {formatCurrency(stats.expenseTotal)}</div>
                  {stats.prevExpenseTotal > 0 && (
                    <div className="text-xs text-gray-400 mt-1">vs lalu:
                      {formatCurrency(stats.prevExpenseTotal)}</div>
                  )}
                </div>

                {/* Sisa Saldo */}
                <div
                  className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                  <div className="flex gap-3 items-center mb-2">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-lg">
                      <Wallet size={20} />
                    </div>
                    <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Saldo
                      Bersih</span>
                  </div>
                  <div className={`text-2xl font-bold ${stats.balance < 0 ? 'text-red-500'
                    : 'text-blue-600 dark:text-blue-400'}`}>
                    {formatCurrency(stats.balance)}
                  </div>
                </div>
              </div>

              {/* Budget Progress Bar */}
              {filterMode === 'monthly' && (
                <div
                  className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                  <div className="flex justify-between items-end mb-2">
                    <div>
                      <h3 className="font-bold text-gray-800 dark:text-white flex items-center gap-2">
                        <Target className="w-4 h-4 text-indigo-500" /> Target Anggaran Bulanan
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Batas: {monthlyBudget > 0 ? formatCurrency(monthlyBudget) : 'Belum diatur'}
                      </p>
                    </div>
                    <button onClick={() => setShowBudgetModal(true)}
                      className="text-xs bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 px-3 py-1 rounded-full
                                text-gray-600 dark:text-gray-300"
                    >
                      {monthlyBudget > 0 ? 'Ubah' : 'Atur Target'}
                    </button>
                  </div>

                  {monthlyBudget > 0 && (
                    <div className="relative pt-2">
                      <div className="flex mb-2 items-center justify-between text-xs font-semibold">
                        <span className={`px-2 py-0.5 rounded ${stats.budgetStatus === 'danger'
                          ? 'bg-red-200 text-red-700' : 'bg-indigo-100 text-indigo-700'}`}>
                          {stats.budgetProgress.toFixed(0)}% Terpakai
                        </span>
                      </div>
                      <div className="overflow-hidden h-2 mb-2 text-xs flex rounded bg-gray-200 dark:bg-gray-700">
                        <div style={{ width: `${Math.min(stats.budgetProgress, 100)}%` }}
                          className={`shadow-none flex flex-col text-center whitespace-nowrap text-white
                                    justify-center transition-all duration-500 ${stats.budgetStatus === 'danger'
                              ? 'bg-red-500' : stats.budgetStatus === 'warning' ? 'bg-orange-400' : 'bg-indigo-500'
                            }`}></div>
                      </div>
                    </div>
                  )}

                  {/* Insight Box */}
                  <div
                    className="mt-4 p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-100 dark:border-indigo-800/50 flex gap-3 items-start">
                    <AlertCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <p className="text-sm text-indigo-800 dark:text-indigo-200">{stats.suggestion}</p>
                  </div>
                </div>
              )}

              {/* Input Transaksi Baru */}
              <div
                className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                <h3 className="font-bold text-lg mb-4 flex items-center gap-2 text-gray-800 dark:text-white">
                  <Plus className="w-5 h-5 text-indigo-600" /> Catat Transaksi
                </h3>

                {/* Toggle Type */}
                <div className="flex gap-2 mb-4">
                  <button type="button" onClick={() => setType('expense')}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold border transition ${type === 'expense'
                      ? 'bg-red-50 border-red-200 text-red-600 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400'
                      : 'bg-transparent border-gray-200 dark:border-gray-600 text-gray-500'
                      }`}
                  >
                    Pengeluaran
                  </button>
                  <button type="button" onClick={() => setType('income')}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold border transition ${type === 'income'
                      ? 'bg-green-50 border-green-200 text-green-600 dark:bg-green-900/30 dark:border-green-800 dark:text-green-400'
                      : 'bg-transparent border-gray-200 dark:border-gray-600 text-gray-500'
                      }`}
                  >
                    Pemasukan
                  </button>
                </div>

                <form onSubmit={handleAddTransaction} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-gray-500 dark:text-gray-400">Nominal
                      (Rp)</label>
                    <input type="number" required placeholder="0"
                      className="w-full p-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition text-gray-900 dark:text-white"
                      value={amount} onChange={(e) => setAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      className="text-xs font-semibold text-gray-500 dark:text-gray-400">Tanggal</label>
                    <input type="date" required
                      className="w-full p-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition text-gray-900 dark:text-white"
                      value={date} onChange={(e) => setDate(e.target.value)}
                    />
                  </div>

                  {type === 'expense' && (
                    <div className="space-y-1">
                      <label
                        className="text-xs font-semibold text-gray-500 dark:text-gray-400">Kategori</label>
                      <select
                        className="w-full p-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition text-gray-900 dark:text-white"
                        value={category} onChange={(e) => setCategory(e.target.value)}
                      >
                        <option>Makanan</option>
                        <option>Transportasi</option>
                        <option>Belanja</option>
                        <option>Tagihan</option>
                        <option>Hiburan</option>
                        <option>Kesehatan</option>
                        <option>Pendidikan</option>
                        <option>Lainnya</option>
                      </select>
                    </div>
                  )}

                  <div className={`${type === 'income' ? 'md:col-span-2' : ''} space-y-1`}>
                    <label
                      className="text-xs font-semibold text-gray-500 dark:text-gray-400">Catatan</label>
                    <input type="text" placeholder={type === 'income' ? "Gaji, Bonus, dll"
                      : "Makan siang, bensin, dll"}
                      className="w-full p-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition text-gray-900 dark:text-white"
                      value={note} onChange={(e) => setNote(e.target.value)}
                    />
                  </div>
                  <button type="submit"
                    className="md:col-span-2 w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-all active:scale-95">
                    Simpan {type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                  </button>
                </form>
              </div>

              {/* Ringkasan Kategori (Hanya jika ada pengeluaran) */}
              {Object.keys(stats.categoryBreakdown).length > 0 && (
                <div
                  className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                  <h3 className="font-bold text-lg mb-4 text-gray-800 dark:text-white">Breakdown Pengeluaran</h3>
                  <div className="space-y-3">
                    {Object.entries(stats.categoryBreakdown)
                      .sort(([, a], [, b]) => b - a)
                      .map(([cat, total]) => (
                        <div key={cat}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-gray-600 dark:text-gray-300">{cat}</span>
                            <span
                              className="font-semibold text-gray-800 dark:text-gray-200">{formatCurrency(total)}</span>
                          </div>
                          <div className="h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                            <div style={{ width: `${(total / stats.expenseTotal) * 100}%` }}
                              className="h-full bg-indigo-400 rounded-full"></div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* HISTORY */}
          {activeTab === 'history' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-gray-800 dark:text-white">Riwayat Transaksi</h2>
                <button onClick={exportCSV}
                  className="text-sm flex items-center gap-2 bg-white dark:bg-gray-800 text-indigo-600 dark:text-indigo-400 px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition">
                  <Download size={16} /> Export CSV
                </button>
              </div>

              <div className="space-y-3">
                {transactions.length === 0 ? (
                  <div
                    className="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-300 dark:border-gray-600">
                    <p className="text-gray-400 dark:text-gray-500">Belum ada data transaksi.</p>
                  </div>
                ) : (
                  transactions.sort((a, b) => new Date(b.date) - new Date(a.date)).map((t) => (
                    <div key={t.id}
                      className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex justify-between items-center group transition-colors">
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl
                                    shrink-0 ${t.type === 'income'
                            ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400'}`}>
                          {t.type === 'income' ? '💰' :
                            t.category === 'Makanan' ? '🍔' :
                              t.category === 'Transportasi' ? '🚗' :
                                t.category === 'Belanja' ? '🛍️' :
                                  t.category === 'Tagihan' ? '⚡' :
                                    t.category === 'Hiburan' ? '🎬' :
                                      t.category === 'Kesehatan' ? '💊' : '📝'}
                        </div>
                        <div className="overflow-hidden">
                          <h4 className="font-bold text-gray-800 dark:text-gray-100 truncate">{t.category}
                          </h4>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                            {formatDate(t.date)} • {t.note}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <p className={`font-bold ${t.type === 'income' ? 'text-green-500' : 'text-red-500'}`}>
                          {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount)}
                        </p>
                        <button onClick={() => initiateDelete('transaction', t.id)}
                          className="text-xs text-red-300 hover:text-red-500 mt-1 flex items-center gap-1
                                    ml-auto px-2 py-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20 transition"
                        >
                          <Trash2 size={12} /> Hapus
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* WISHLIST */}
          {activeTab === 'wishlist' && (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-pink-500 to-rose-500 text-white p-6 rounded-2xl shadow-lg">
                <h2 className="text-2xl font-bold flex items-center gap-2 mb-2">
                  <Target className="w-6 h-6" /> Daftar Impian
                </h2>
                <p className="text-pink-100 text-sm">
                  Catat barang yang ingin kamu beli. Fokus menabung untuk mewujudkannya!
                </p>
              </div>

              {/* Input Wishlist */}
              <form onSubmit={handleAddWishlist}
                className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex gap-2">
                <div className="flex-1 space-y-2 md:space-y-0 md:flex md:gap-2">
                  <input type="text" placeholder="Nama Barang (misal: Laptop Baru)"
                    className="w-full md:w-2/3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-pink-500 outline-none text-gray-900 dark:text-white"
                    value={wishName} onChange={(e) => setWishName(e.target.value)}
                    required
                  />
                  <input type="number" placeholder="Estimasi Harga"
                    className="w-full md:w-1/3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-pink-500 outline-none text-gray-900 dark:text-white"
                    value={wishPrice} onChange={(e) => setWishPrice(e.target.value)}
                    required
                  />
                </div>
                <button type="submit"
                  className="px-4 bg-pink-500 hover:bg-pink-600 text-white rounded-lg transition-colors shadow-md">
                  <Plus size={24} />
                </button>
              </form>

              {/* List Wishlist */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {wishlist.length === 0 ? (
                  <div className="col-span-full text-center py-10">
                    <ShoppingBag className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                    <p className="text-gray-400 dark:text-gray-500">Belum ada keinginan. Yuk tambah sekarang!
                    </p>
                  </div>
                ) : (
                  wishlist.map((item) => (
                    <div key={item.id} className={`p-4 rounded-xl border transition-all ${item.isBought
                      ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 opacity-75'
                      : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-sm'}`}>
                      <div className="flex justify-between items-start mb-2">
                        <h3 className={`font-bold text-lg ${item.isBought ? 'line-through text-gray-500'
                          : 'text-gray-800 dark:text-white'}`}>
                          {item.name}
                        </h3>
                        <button onClick={() => initiateDelete('wishlist', item.id)} className="text-gray-400
                                    hover:text-red-500 transition">
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="text-gray-600 dark:text-gray-300 font-medium mb-4">
                        {formatCurrency(item.price)}
                      </div>
                      <button onClick={() => toggleWishlist(item.id)}
                        className={`w-full py-2 rounded-lg text-sm font-bold flex items-center justify-center
                                gap-2 transition-colors ${item.isBought
                            ? 'bg-white dark:bg-gray-900 text-green-600 border border-green-200 dark:border-green-800'
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-pink-50 dark:hover:bg-pink-900/30 hover:text-pink-600'
                          }`}
                      >
                        {item.isBought ? (
                          <>
                            <CheckCircle size={16} /> Terbeli
                          </>
                        ) : (
                          <>
                            <div className="w-4 h-4 border-2 border-current rounded-full"></div> Tandai Terbeli
                          </>
                        )}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

        </main>

        {/* MOBILE NAV */}
        <div
          className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 px-6 py-3 flex justify-between items-center shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] z-40 transition-colors duration-300">
          <button onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center gap-1 ${activeTab === 'dashboard' ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400 dark:text-gray-500'}`}
          >
            <PieChart size={24} />
            <span className="text-[10px] font-bold">Beranda</span>
          </button>
          <button onClick={() => setActiveTab('history')}
            className={`flex flex-col items-center gap-1 ${activeTab === 'history' ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400 dark:text-gray-500'}`}
          >
            <Calendar size={24} />
            <span className="text-[10px] font-bold">Riwayat</span>
          </button>
          <button onClick={() => setActiveTab('wishlist')}
            className={`flex flex-col items-center gap-1 ${activeTab === 'wishlist' ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400 dark:text-gray-500'}`}
          >
            <ShoppingBag size={24} />
            <span className="text-[10px] font-bold">Wishlist</span>
          </button>
        </div>

        {/* MODAL BUDGET SETTING */}
        {showBudgetModal && (
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6 max-w-sm w-full">
              <h3 className="text-lg font-bold mb-4 text-gray-800 dark:text-white">Atur Anggaran Bulanan</h3>
              <p className="text-sm text-gray-500 mb-4">Masukkan batas pengeluaran maksimal Anda untuk bulan ini.
              </p>
              <input type="number"
                className="w-full p-3 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-indigo-500 mb-4 outline-none text-gray-900 dark:text-white"
                placeholder="0" value={monthlyBudget === 0 ? '' : monthlyBudget} onChange={(e) =>
                  setMonthlyBudget(parseInt(e.target.value) || 0)}
              />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setShowBudgetModal(false)} className="px-4 py-2 text-gray-600
                            dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Tutup</button>
                <button onClick={() => setShowBudgetModal(false)} className="px-4 py-2 bg-indigo-600 text-white
                            rounded-lg hover:bg-indigo-700">Simpan</button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL HAPUS */}
        {deleteConfig.isOpen && (
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-fade-in">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6 max-w-sm w-full">
              <div className="flex items-center gap-3 text-red-600 mb-4">
                <div className="bg-red-100 dark:bg-red-900/30 p-2 rounded-full">
                  <AlertTriangle size={24} />
                </div>
                <h3 className="text-lg font-bold">Konfirmasi Hapus</h3>
              </div>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                Yakin ingin menghapus? Data yang dihapus tidak dapat dikembalikan.
              </p>
              <div className="flex gap-3 justify-end">
                <button onClick={cancelDelete}
                  className="px-4 py-2 text-gray-600 dark:text-gray-300 font-semibold hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Batal</button>
                <button onClick={confirmDelete}
                  className="px-4 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700">Ya,
                  Hapus</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
