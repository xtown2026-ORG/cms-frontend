import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import xtownDarkLogo from '../assets/Xtown-dark-logo.png';
import xtownWhiteLogo from '../assets/X-white-logo.png';
import api from '../config/api';
import {
    FiCheckCircle, FiClock, FiPlay, FiCheck,
    FiAlertCircle, FiUser, FiPackage, FiHash,
    FiLogOut, FiRefreshCw, FiCalendar, FiChevronDown
} from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import ThemeToggle from '../components/ThemeToggle';
import Loading from '../components/Loading';

const getIstDateString = () => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date());

    const map = {};
    for (const part of parts) {
        if (part.type !== 'literal') map[part.type] = part.value;
    }
    return `${map.year}-${map.month}-${map.day}`;
};

const KitchenDisplay = () => {
    const navigate = useNavigate();
    const { isDark } = useTheme();
    const [productionData, setProductionData] = useState({ items: [], stats: { total_orders: 0, total_items: 0 } });
    const [loading, setLoading] = useState(true);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [kitchenUser, setKitchenUser] = useState(null);
    const [tablePage, setTablePage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [showRowsDropdown, setShowRowsDropdown] = useState(false);

    const handleLogout = async () => {
        try {
            await api.post('/auth/logout');
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            localStorage.removeItem('kitchenToken');
            localStorage.removeItem('kitchenUser');
            navigate('/kitchen/login');
        }
    };

    const fetchOrders = useCallback(async (showLoading = false) => {
        try {
            if (showLoading) setLoading(true);
            const userStr = localStorage.getItem('kitchenUser');
            const user = userStr ? JSON.parse(userStr) : null;

            if (!user) {
                navigate('/kitchen/login');
                return;
            }
            setKitchenUser(user);

            const params = new URLSearchParams();
            params.append('limit', '500');
            params.append('date', getIstDateString());

            const response = await api.get(`/kitchen/today?${params.toString()}`);

            if (response.data) {
                const items = response.data.items || [];
                const computedTotalItems = items.reduce((sum, item) => {
                    const value = Number(
                        item?.total_quantity ??
                        item?.total ??
                        item?.qty ??
                        item?.quantity ??
                        item?.count ??
                        0
                    );
                    return sum + (Number.isFinite(value) ? value : 0);
                }, 0);

                setProductionData({
                    items,
                    stats: {
                        total_orders: response.data.total_orders ?? response.data.total_eligible_bills ?? 0,
                        total_items: response.data.total_items ?? computedTotalItems,
                        last_updated: response.data.last_updated
                    }
                });
            }
        } catch (error) {
            console.error('Failed to fetch kitchen data:', error);
            if (error.response?.status === 401) {
                navigate('/kitchen/login');
            }
        } finally {
            if (showLoading) setLoading(false);
        }
    }, [navigate]);

    useEffect(() => {
        const token = localStorage.getItem('kitchenToken');
        if (!token) {
            navigate('/kitchen/login');
            return;
        }

        fetchOrders(true);
        const interval = setInterval(() => fetchOrders(false), 15000);
        const timeInterval = setInterval(() => setCurrentTime(new Date()), 1000);

        return () => {
            clearInterval(interval);
            clearInterval(timeInterval);
        };
    }, [fetchOrders, navigate]);

    const summaryData = useMemo(() => {
        const grouped = {};
        const normalizeBranch = (branchValue) => {
            const branch = String(branchValue || '').trim().toUpperCase();
            if (!branch) return null;

            // Updated Mapping Logic: Matches Full Unit Names from Backend
            if (branch.includes('SULTHANPET') || branch.includes('SULTANPET') || branch.includes('SPT')) return 'SPT';
            if (branch.includes('KUNDADAM') || branch.includes('KDM')) return 'KDM';
            if (branch.includes('VEDHARANYAM') || branch.includes('VEDAN') || branch.includes('VED')) return 'VED';
            if (branch.includes('POOMALUR') || branch.includes('POOMALARU') || branch.includes('POOMAL') || branch.includes('PML')) return 'PML';
            if (branch.includes('MANGALAM') || branch.includes('MGL')) return 'MGL';

            if (branch === '1' || /^UNIT\s*1$/i.test(branch)) return 'KDM';
            if (branch === '2' || /^UNIT\s*2$/i.test(branch)) return 'SPT';
            if (branch === '3' || /^UNIT\s*3$/i.test(branch)) return 'MGL';
            if (branch === '4' || /^UNIT\s*4$/i.test(branch)) return 'PML';
            if (branch === '5' || /^UNIT\s*5$/i.test(branch)) return 'VED';
            return null;
        };
        const fallbackBranch = normalizeBranch(
            kitchenUser?.unit?.code ||
            kitchenUser?.unit?.name ||
            kitchenUser?.division_unit
        );
        const resolveUnitBreakdown = (rawItem) => {
            const breakdown =
                rawItem.units ??
                rawItem.unit_breakdown ??
                rawItem.unitBreakdown ??
                rawItem.unit_wise ??
                rawItem.unitWise ??
                rawItem.branches;

            if (Array.isArray(breakdown)) {
                return breakdown
                    .map((entry) => {
                        const branch = normalizeBranch(
                            entry?.branch ||
                            entry?.branch_name ||
                            entry?.unit ||
                            entry?.unit_name ||
                            entry?.unit_code ||
                            entry?.division_unit ||
                            entry?.name ||
                            entry?.code
                        );
                        const qty = Number(entry?.qty ?? entry?.quantity ?? entry?.count ?? 0);
                        return branch && Number.isFinite(qty) ? { branch, qty } : null;
                    })
                    .filter(Boolean);
            }

            if (typeof breakdown === 'object') {
                return Object.entries(breakdown)
                    .map(([branchName, qtyValue]) => {
                        let branch = normalizeBranch(branchName);
                        if (!branch && /^UNIT\s*\d+$/i.test(String(branchName || '')) && fallbackBranch) {
                            branch = fallbackBranch;
                        }
                        const qty = Number(qtyValue);
                        return branch && Number.isFinite(qty) ? { branch, qty } : null;
                    })
                    .filter(Boolean);
            }

            // Handles flat payload on item itself: { name: "Test", total: 3, Mangalam: 3 }
            return Object.entries(rawItem || {})
                .map(([key, value]) => {
                    let branch = normalizeBranch(key);
                    if (!branch && /^UNIT\s*\d+$/i.test(String(key || '')) && fallbackBranch) {
                        branch = fallbackBranch;
                    }
                    if (!branch) return null;
                    const qty = Number(value);
                    return Number.isFinite(qty) ? { branch, qty } : null;
                })
                .filter(Boolean);
        };

        for (const rawItem of productionData.items || []) {
            const itemName =
                rawItem.item_name ||
                rawItem.name ||
                rawItem.name_en ||
                rawItem.itemName ||
                rawItem.item?.name_en ||
                rawItem.item?.name ||
                rawItem.title ||
                'Unknown Item';
            const branch =
                normalizeBranch(
                    rawItem.branch ||
                    rawItem.branch_name ||
                    rawItem.unit ||
                    rawItem.unit_name ||
                    rawItem.unit_code ||
                    rawItem.division_unit ||
                    rawItem.unit?.code ||
                    rawItem.unit?.name ||
                    rawItem.order?.unit?.code ||
                    rawItem.order?.unit?.name
                ) || fallbackBranch;
            const qty = Number(
                rawItem.total_quantity ??
                rawItem.total ??
                rawItem.qty ??
                rawItem.quantity ??
                rawItem.totalQty ??
                rawItem.count ??
                0
            );
            const price = Number(
                rawItem.price ??
                rawItem.unit_price ??
                rawItem.base_price ??
                rawItem.rate ??
                rawItem.item?.price ??
                0
            );

            if (!grouped[itemName]) {
                grouped[itemName] = { itemName, KDM: 0, SPT: 0, VED: 0, PML: 0, MGL: 0, unassigned: 0, price: 0 };
            }

            const unitBreakdown = resolveUnitBreakdown(rawItem);
            if (unitBreakdown.length > 0) {
                for (const part of unitBreakdown) {
                    grouped[itemName][part.branch] += part.qty;
                }
            } else if (branch) {
                grouped[itemName][branch] += Number.isFinite(qty) ? qty : 0;
            } else {
                grouped[itemName].unassigned += Number.isFinite(qty) ? qty : 0;
            }

            if (!grouped[itemName].price && Number.isFinite(price) && price > 0) {
                grouped[itemName].price = price;
            }
        }

        const rows = Object.values(grouped)
            .map((entry) => {
                const total = entry.KDM + entry.SPT + entry.VED + entry.PML + entry.MGL + entry.unassigned;
                return { ...entry, total };
            })
            .sort((a, b) => b.total - a.total);

        return { rows };
    }, [productionData.items, kitchenUser]);



    const totalTablePages = Math.max(1, Math.ceil(summaryData.rows.length / rowsPerPage));
    const paginatedRows = useMemo(() => {
        const start = (tablePage - 1) * rowsPerPage;
        return summaryData.rows.slice(start, start + rowsPerPage);
    }, [summaryData.rows, tablePage, rowsPerPage]);

    useEffect(() => {
        setTablePage((prev) => Math.min(prev, totalTablePages));
    }, [totalTablePages]);

    useEffect(() => {
        if (!showRowsDropdown) return;
        const handleClickOutside = () => setShowRowsDropdown(false);
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, [showRowsDropdown]);

    const getQuantityClass = (value) => {
        if (value < 10) return 'bg-red-100 text-red-700';
        if (value <= 25) return 'bg-yellow-100 text-yellow-700';
        return 'bg-green-100 text-green-700';
    };

    if (loading) return (
        <div className="min-h-screen bg-[var(--surface-main)] flex items-center justify-center">
            <Loading />
        </div>
    );

    return (
        <div className="kitchen-wrapper min-h-screen bg-[var(--surface-main)] text-[var(--text-primary)] p-4 sm:p-6 lg:p-8">
            <style>{`
                @media (max-height: 600px) and (orientation: landscape) {
                    .kitchen-wrapper {
                        padding: 0.75rem !important;
                    }
                    .kitchen-header {
                        margin-bottom: 1rem !important;
                        padding: 1rem !important;
                        flex-direction: row !important;
                        align-items: center !important;
                        gap: 1rem !important;
                    }
                    .kitchen-title {
                        font-size: 1.25rem !important;
                    }
                    .kitchen-clock {
                        font-size: 1.5rem !important;
                    }
                    .kitchen-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                        gap: 0.75rem !important;
                    }
                    .kitchen-footer {
                        position: relative !important;
                        padding-top: 0.5rem !important;
                        padding-bottom: 0.5rem !important;
                        backdrop-filter: none !important;
                        background: transparent !important;
                        border-top: 1px solid var(--border-default) !important;
                        margin-top: 2rem !important;
                    }
                    .kitchen-footer-spacer {
                        display: none !important;
                    }
                }
            `}</style>
            <div className="max-w-[1600px] mx-auto">
                {/* Header */}
                <div className="kitchen-header flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-10 bg-[var(--surface-card)] p-6 rounded-[2.5rem] border border-[var(--border-default)] shadow-xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--brand-primary)]/5 rounded-full blur-3xl -mr-32 -mt-32" />

                    <div className="flex items-center gap-5 relative z-10">
                        <div className="w-16 h-16 bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-secondary)] rounded-2xl flex items-center justify-center text-white shadow-xl">
                            <FiPackage size={32} />
                        </div>
                        <div>
                            <h1 className="kitchen-title text-3xl font-black uppercase tracking-tighter leading-none mb-1">
                                Kitchen Dashboard
                            </h1>
                            <p className="text-xs font-black text-[var(--text-secondary)] uppercase tracking-[0.3em] opacity-60">
                                {kitchenUser?.unit?.name || 'Unit Access'} • {currentTime.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-6 relative z-10">
                        <div className="hidden md:flex items-center px-8 border-r border-[var(--border-default)]">
                            <div className="text-center">
                                <p className="text-[10px] font-black uppercase text-[var(--text-secondary)] opacity-40 mb-1">Total Items</p>
                                <p className="text-3xl font-black text-[var(--brand-primary)]">{productionData.stats.total_items}</p>
                            </div>
                        </div>

                        {/* Clock */}
                        <div className="flex flex-col items-end">
                            <div className="kitchen-clock text-3xl font-black text-[var(--brand-primary)] tabular-nums leading-none tracking-tighter">
                                {currentTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></div>
                                <span className="text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)] opacity-40">Live Sync Active</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mb-6 text-2xl md:text-3xl font-bold text-center bg-yellow-50 text-amber-900 p-4 rounded-xl shadow-md border border-amber-100">
                    இன்றைக்கு என்ன சமையல்பண்ணலாம்? 🤔
                </div>

                {/* Branch-wise Kitchen Summary Table */}
                <div className="mb-8 rounded-[2rem] bg-white border border-slate-200 shadow-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-4">
                            <h2 className="text-lg sm:text-xl font-black uppercase tracking-wide text-slate-800">Kitchen Summary Table</h2>

                        </div>
                        <span className="text-[11px] uppercase tracking-widest text-slate-500 font-bold">KDM • SPT • VED • PML • MGL</span>
                    </div>

                    <div className="overflow-x-auto max-h-[420px]">
                        <table className="min-w-full text-sm">
                            <thead className="sticky top-0 z-10 bg-slate-100/95 backdrop-blur">
                                <tr className="text-slate-700">
                                    <th className="text-center px-4 py-3 font-black uppercase tracking-wider">S.No</th>
                                    <th className="text-left px-4 py-3 font-black uppercase tracking-wider">Item Name</th>
                                    <th className="text-center px-4 py-3 font-black uppercase tracking-wider">KDM</th>
                                    <th className="text-center px-4 py-3 font-black uppercase tracking-wider">SPT</th>
                                    <th className="text-center px-4 py-3 font-black uppercase tracking-wider">VED</th>
                                    <th className="text-center px-4 py-3 font-black uppercase tracking-wider">PML</th>
                                    <th className="text-center px-4 py-3 font-black uppercase tracking-wider">MGL</th>
                                    <th className="text-center px-4 py-3 font-black uppercase tracking-wider">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {summaryData.rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-8 text-center text-slate-500 font-semibold">
                                            No branch-wise items found for today.
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedRows.map((row) => (
                                        <tr key={row.itemName} className="border-t border-slate-100 hover:bg-slate-50 transition-colors">
                                            <td className="px-4 py-3 text-center text-slate-700 font-bold">
                                                {summaryData.rows.indexOf(row) + 1}
                                            </td>
                                            <td className="px-4 py-3 font-bold text-slate-800 whitespace-nowrap">{row.itemName}</td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-block min-w-[56px] rounded-lg px-2 py-1 font-black text-base ${getQuantityClass(row.KDM)}`}>{row.KDM}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-block min-w-[56px] rounded-lg px-2 py-1 font-black text-base ${getQuantityClass(row.SPT)}`}>{row.SPT}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-block min-w-[56px] rounded-lg px-2 py-1 font-black text-base ${getQuantityClass(row.VED)}`}>{row.VED}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-block min-w-[56px] rounded-lg px-2 py-1 font-black text-base ${getQuantityClass(row.PML)}`}>{row.PML}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-block min-w-[56px] rounded-lg px-2 py-1 font-black text-base ${getQuantityClass(row.MGL)}`}>{row.MGL}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center text-slate-800 font-black text-lg">{row.total}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {summaryData.rows.length > 0 && (
                        <div className="border-t border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50">
                            <div className="text-xs font-bold text-slate-600">
                                Showing {(tablePage - 1) * rowsPerPage + 1}-
                                {Math.min(tablePage * rowsPerPage, summaryData.rows.length)} of {summaryData.rows.length}
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="relative shrink-0">
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setShowRowsDropdown(!showRowsDropdown);
                                        }}
                                        className="bg-white border-2 border-[var(--brand-primary)] rounded-xl py-2.5 text-[12px] font-semibold text-slate-700 cursor-pointer outline-none transition-all shadow-sm flex items-center justify-center relative w-[130px]"
                                    >
                                        {rowsPerPage} Pages
                                        <FiChevronDown size={14} className={`absolute right-3 transition-transform duration-300 ${showRowsDropdown ? 'rotate-180' : ''} text-[var(--brand-primary)]`} />
                                    </button>

                                    {showRowsDropdown && (
                                        <div
                                            onClick={(e) => e.stopPropagation()}
                                            className="absolute bottom-full left-0 mb-2 w-[130px] bg-white border-2 border-[var(--brand-primary)] rounded-2xl shadow-2xl z-[100] py-1 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300"
                                        >
                                            {[10, 20, 50, 100].map((limit) => (
                                                <button
                                                    key={limit}
                                                    onClick={() => {
                                                        setRowsPerPage(limit);
                                                        setTablePage(1);
                                                        setShowRowsDropdown(false);
                                                    }}
                                                    className={`w-full py-3.5 text-center text-[12px] font-medium transition-all
                                                        ${rowsPerPage === limit
                                                            ? "bg-[var(--brand-primary)] text-white"
                                                            : "text-slate-700 hover:bg-[var(--brand-primary)]/10 hover:text-[var(--brand-primary)]"}`}
                                                >
                                                    {limit} Pages
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <button
                                    onClick={() => setTablePage((prev) => Math.max(1, prev - 1))}
                                    disabled={tablePage === 1}
                                    className="h-8 px-3 rounded-md border border-slate-300 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    Prev
                                </button>
                                <span className="text-xs font-bold text-slate-700 min-w-[70px] text-center">
                                    {tablePage} / {totalTablePages}
                                </span>
                                <button
                                    onClick={() => setTablePage((prev) => Math.min(totalTablePages, prev + 1))}
                                    disabled={tablePage === totalTablePages}
                                    className="h-8 px-3 rounded-md border border-slate-300 bg-white text-xs font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Items Grid */}
                <div className="space-y-4">
                    {productionData.items.length === 0 ? (
                        <div className="bg-[var(--surface-card)] rounded-[2.5rem] border-2 border-dashed border-[var(--border-default)] p-24 text-center">
                            <div className="w-20 h-20 bg-[var(--surface-muted)] rounded-3xl flex items-center justify-center mx-auto mb-8">
                                <FiRefreshCw size={40} className="text-[var(--text-secondary)] opacity-20 animate-spin-slow" />
                            </div>
                            <h3 className="text-2xl font-black text-[var(--text-primary)] uppercase tracking-tight mb-2">No Active Items</h3>
                            <p className="text-[var(--text-secondary)] font-medium max-w-sm mx-auto uppercase text-xs tracking-widest opacity-60">All items have been processed for today or no orders have been placed yet.</p>
                        </div>
                    ) : (
                        <div className="kitchen-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {productionData.items.map((item, idx) => (
                                <div
                                    key={`${item.name || 'item'}-${idx}`}
                                    className="group relative bg-[var(--surface-card)] rounded-[2rem] border border-[var(--border-default)] p-6 shadow-sm hover:shadow-xl transition-all duration-300 hover:scale-[1.02] flex flex-col justify-between overflow-hidden"
                                >
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-[var(--brand-primary)]/5 rounded-full blur-2xl -mr-8 -mt-8 transition-opacity group-hover:opacity-100" />

                                    <div className="relative z-10">
                                        <div className="flex justify-between items-start mb-4">
                                            <span className="inline-block px-3 py-1 rounded-lg bg-[var(--surface-muted)] border border-[var(--border-default)] text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
                                                {item.category || 'Food'}
                                            </span>
                                        </div>

                                        <h3 className="text-2xl font-black text-[var(--text-primary)] mb-1 leading-tight line-clamp-2">
                                            {item.name}
                                        </h3>
                                    </div>

                                    <div className="mt-6 flex items-end justify-between relative z-10 border-t border-[var(--border-default)] pt-4">
                                        <div className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)] opacity-50">
                                            Prepare
                                        </div>
                                        <div className="text-4xl font-black text-[var(--brand-primary)] tabular-nums leading-none">
                                            {item.total_quantity ?? item.total ?? item.quantity ?? 0}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Fixed Footer */}
                <div className="kitchen-footer fixed bottom-0 left-0 right-0 bg-[var(--surface-card)]/95 backdrop-blur-xl border-t border-[var(--border-default)] px-6 py-4 z-50 transition-all duration-300">
                    <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row items-center justify-between gap-4">

                        {/* Left: Logout */}
                        <div className="flex items-center w-full md:w-auto justify-center md:justify-start order-2 md:order-1">
                            <button
                                onClick={handleLogout}
                                className="group flex items-center gap-2 text-rose-500 hover:text-rose-600 transition-colors"
                            >
                                <div className="p-2 rounded-xl bg-rose-500/10 group-hover:bg-rose-500/20 transition-colors">
                                    <FiLogOut size={20} />
                                </div>
                                <span className="font-bold text-xs uppercase tracking-widest hidden sm:block">Logout</span>
                            </button>
                        </div>

                        {/* Center: Branding */}
                        <div className="flex items-center gap-3 order-3 md:order-2 opacity-80 hover:opacity-100 transition-opacity">
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)]">Powered by</span>
                            <img
                                src={isDark ? xtownWhiteLogo : xtownDarkLogo}
                                alt="XTOWN"
                                className="h-5 object-contain"
                            />
                        </div>

                        {/* Right: Actions & Links */}
                        <div className="flex items-center gap-6 w-full md:w-auto justify-center md:justify-end order-1 md:order-3">
                            <div className="hidden sm:flex items-center gap-4 text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                                <Link to="/policies/terms" className="hover:text-[var(--brand-primary)] transition-colors">Terms</Link>
                                <Link to="/policies/privacy" className="hover:text-[var(--brand-primary)] transition-colors">Privacy</Link>
                                <Link to="/policies/refund" className="hover:text-[var(--brand-primary)] transition-colors">Refund</Link>
                                <Link to="/policies/shipping" className="hover:text-[var(--brand-primary)] transition-colors">Shipping</Link>
                            </div>

                            <div className="h-8 w-px bg-[var(--border-default)] hidden sm:block"></div>

                            <ThemeToggle variant="inline" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Spacer for fixed footer */}
            <div className="kitchen-footer-spacer h-24"></div>
        </div>
    );
};

export default KitchenDisplay;
