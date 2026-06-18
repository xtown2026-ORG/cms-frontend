import { useState, useEffect } from "react";
// import QRCode from 'qrcode';
import { useNavigate } from "react-router-dom";
import api, { API_BASE_URL } from "../../config/api.js";
import Loading from "../../components/Loading.jsx";
import {
    FiPackage, FiCheckCircle, FiClock, FiXCircle,
    FiSearch, FiRefreshCw, FiArrowLeft, FiShoppingCart, FiPrinter
} from "react-icons/fi";
import { useAuth } from "../../context/AuthContext.jsx";
import { useTheme } from "../../context/ThemeContext.jsx";
import Layout from "../../components/Layout.jsx";


const formatQrCode = (code) => {
    if (!code || typeof code !== 'string') return null;
    if (code.startsWith('data:') || code.startsWith('http')) return code;
    // If it starts with / or has an extension (dot), treat as URL path
    if (code.startsWith('/') || code.includes('.')) {
        return `${API_BASE_URL}${code.startsWith('/') ? '' : '/'}${code}`;
    }
    // Otherwise treat as raw base64 string
    return `data:image/png;base64,${code}`;
};

// Converts any date value to a local YYYY-MM-DD string (avoids UTC offset showing wrong day)
const toLocalDateStr = (value) => {
    if (!value) return '';
    const str = String(value);
    let d;

    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        // Plain date string — treat as local midnight
        d = new Date(str + 'T00:00:00');
    } else {
        // Full datetime string
        d = new Date(value);
    }

    if (isNaN(d.getTime())) return str;

    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${day}/${m}/${y}`;
};

const VoucherItem = ({ item, order, isDark, fetchedData, voucherIndex = 0 }) => {
    const [qrCode, setQrCode] = useState(null);
    const [loadingQr, setLoadingQr] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const resolveQr = async () => {
            // 1. Try to get the local prop QR first
            let effectiveQr =
                item.qrImage || item.qr_code || item.qr ||
                fetchedData?.items?.find(i => i.id === item.id)?.qrImage ||
                fetchedData?.qrImage || fetchedData?.qr_code || fetchedData?.qr ||
                order.qrImage || order.qr_code || order.qr;

            if (effectiveQr && !loadingQr) {
                setQrCode(formatQrCode(effectiveQr));
            }

            // 2. Always fetch fresh QR for robustness and to get all tokens
            setLoadingQr(true);

            try {
                const endpoint = `/orders/${order.id}/qr`;
                const res = await api.get(endpoint, {
                    validateStatus: (status) => status < 500
                });

                if (res.status === 200) {
                    const data = res.data || {};
                    if (data.qrTokens && Array.isArray(data.qrTokens)) {
                        // Find token matching this bill, this product, and this specific instance index
                        const match = data.qrTokens.find(t => 
                            Number(t.bill_id) === Number(item.bill_id) && 
                            Number(t.item_id) === Number(item.item_id) &&
                            Number(t.item_index) === Number(item._voucherIndex || voucherIndex)
                        );
                        
                        if (match && isMounted) {
                            setQrCode(formatQrCode(match.qrImage));
                            // Store the used status if available
                            item.is_used = match.is_used;
                        } else if (data.qrTokens.length > 0 && !match && isMounted) {
                            // Fallback: check matching item_id and bill_id if index matching failed
                            const itemMatch = data.qrTokens.find(t => 
                                Number(t.bill_id) === Number(item.bill_id) && 
                                Number(t.item_id) === Number(item.item_id)
                            );
                            if (itemMatch) setQrCode(formatQrCode(itemMatch.qrImage));
                        }
                    }
                }
            } catch (err) {
                console.warn("QR fetch failed", err);
            } finally {
                if (isMounted) setLoadingQr(false);
            }
        };

        resolveQr();
        return () => { isMounted = false; };
        // Removed fetchedData dep to prevent loop, added order.id
    }, [order.id, item.id, item.bill_id]);

    const quantity = item.quantity || item.qty || 1;
    const isBill = !!item.bill_date;
    // Support flattened sub-item structures: name may be on item directly or nested inside item.item
    const deepName =
        item.name_en || item.name ||
        item.item?.name_en || item.item?.name ||
        item.items?.[0]?.item?.name_en || item.items?.[0]?.item?.name;
    const name = deepName || item.product_name || item.product?.name_en || item.product?.name || (isBill ? `Voucher ${item.id}` : 'Product');
    const price = item.price || item.unit_price || item.amount || item.product?.price || 0;
    const totalPrice = Number(item.total_price || (parseFloat(price) * quantity));

    // If tokens are still loading, show the item. If tokens exist, match specifically.
    const tokens = fetchedData?.qrTokens;
    if (tokens && tokens.length > 0) {
        const matchingToken = tokens.find(t => 
            Number(t.bill_id) === Number(item.bill_id) && 
            Number(t.item_id) === Number(item.item_id) &&
            Number(t.item_index) === Number(item._voucherIndex || voucherIndex)
        );
        // Hide only if we found a matching token AND it is marked as used
        if (matchingToken && matchingToken.is_used) {
            return null;
        }
    } else if (item.is_used) {
        return null;
    }

    return (
        <div className="p-4 rounded-3xl bg-[var(--surface-muted)]/40 border border-[var(--border-default)] flex flex-col items-center gap-3 transition-all">
            <div className="w-full flex justify-between items-start">
                <div className="flex flex-col min-w-0">
                    <span className="font-black text-[var(--text-primary)] text-sm uppercase leading-tight truncate">
                        {name}
                    </span>
                    <span className="text-[10px] font-bold text-[var(--text-secondary)] opacity-60">
                        Qty: {quantity} × ₹{parseFloat(price).toFixed(2)}
                    </span>
                    {(item.bill_date || item.date) && (
                        <span className="text-[9px] font-black text-[var(--brand-primary)] uppercase tracking-widest mt-1">
                            {toLocalDateStr(item.bill_date || item.date)}
                        </span>
                    )}
                </div>
                <span className="font-black text-[var(--text-primary)] text-sm shrink-0">
                    ₹{parseFloat(totalPrice).toFixed(2)}
                </span>
            </div>

            {/* QR Section - Simplified: No Expired/Used labels as they are filtered out at order level */}
            {(order?.qrToken || order?.token || fetchedData?.qrTokens?.length > 0) && (
            <div className="flex flex-col items-center gap-2 mt-2 w-full">
                <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden">
                    {loadingQr ? (
                        <div className="w-40 h-40 flex items-center justify-center">
                            <FiRefreshCw className="animate-spin text-[var(--brand-primary)]" size={32} />
                        </div>
                    ) : qrCode ? (
                        <img src={qrCode} alt="Item QR" className="w-40 h-40 object-contain" />
                    ) : (
                        <div className="w-40 h-40 flex flex-col items-center justify-center bg-slate-50 text-slate-400">
                            <FiPackage size={32} className="mb-2 opacity-20" />
                            <span className="text-[10px] font-bold uppercase opacity-50 text-center px-1">No QR</span>
                        </div>
                    )}
                </div>
                {qrCode && !item.is_used && (
                    <p className="text-[9px] font-black uppercase tracking-widest text-[var(--brand-primary)]">Scan to pick up</p>
                )}
            </div>
            )}
        </div>
    );
};

const OrderCard = ({ order, isDark, onRemove }) => {
    const [fetchedData, setFetchedData] = useState(null);
    const [loadingOrder, setLoadingOrder] = useState(false);

    useEffect(() => {
        let isMounted = true;
        const fetchOrderData = async (isPolling = false) => {
            const status = String(order.status || '').toUpperCase();
            if (['DELIVERED', 'COMPLETED', 'PICKED_UP'].includes(status)) {
                if (isMounted) onRemove(order.id);
                return;
            }
            if (isMounted && !isPolling) setLoadingOrder(true);
            try {
                const res = await api.get(`/orders/${order.id}/qr`);
                if (isMounted) setFetchedData(res.data);

                if (res.data?.isUsed || res.data?.is_used || res.data?.status === 'DELIVERED') {
                    if (isMounted) onRemove(order.id);
                }
            } catch (err) {
                console.warn("Order data fetch failed", err);
            } finally {
                if (isMounted && !isPolling) setLoadingOrder(false);
            }
        };

        fetchOrderData();
        const poll = setInterval(() => fetchOrderData(true), 10000);
        return () => {
            isMounted = false;
            clearInterval(poll);
        };
    }, [order.id]);

    const getStatusStyles = (status) => {
        switch (String(status).toLowerCase()) {
            case 'paid': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
            case 'pending': return 'bg-amber-50 text-amber-600 border-amber-100';
            case 'failed':
            case 'unpaid': return 'bg-rose-50 text-rose-600 border-rose-100';
            default: return 'bg-slate-50 text-slate-600 border-slate-100';
        }
    };

    // Flatten dayBills into sub-items first (each dayBill may contain multiple ordered items).
    // Sub-items inherit bill_date and bill_id from their parent bill so dates display correctly.
    const flattenDayBills = (dayBills) => {
        const result = [];
        if (!Array.isArray(dayBills)) return result;
        
        dayBills.forEach((bill) => {
            const subItems = bill.items && bill.items.length > 0 ? bill.items : null;
            if (subItems) {
                subItems.forEach((si) => {
                    const baseItem = si.item || si;
                    // Ensure we have a consistent Product ID (item_id)
                    const productId = Number(si.item_id || baseItem.id || si.product_id);
                    
                    result.push({
                        ...baseItem,
                        id: si.id || baseItem.id, 
                        item_id: productId,
                        bill_id: Number(bill.id),
                        item_index: Number(si.item_index || 0),
                        quantity: Number(si.quantity || si.qty || baseItem.quantity || baseItem.qty || 1),
                        price: si.price || si.unit_price || baseItem.price || 0,
                        total_price: si.total_price || si.amount || null,
                        bill_date: bill.bill_date || si.date || bill.scheduled_date || bill.order_date || bill.meal_date || bill.date || bill.createdAt,
                        is_used: false
                    });
                });
            } else {
                result.push({
                    ...bill,
                    bill_id: Number(bill.id),
                    bill_date: bill.bill_date || bill.createdAt
                });
            }
        });
        return result;
    };

    // Expand items by quantity: each unit of an item gets its own voucher card
    const expandItemsByQuantity = (itemList) => {
        const expanded = [];
        itemList.forEach((item) => {
            const qty = parseInt(item.quantity || item.qty || 1, 10);
            const unitPrice = qty > 0 
                ? Number(item.total_price || 0) / qty 
                : Number(item.total_price || 0);
            
            for (let i = 0; i < qty; i++) {
                expanded.push({ 
                    ...item, 
                    _voucherIndex: i, 
                    quantity: 1, 
                    qty: 1,
                    total_price: Number(unitPrice.toFixed(2)) // Each unit gets its proportional price
                });
            }
        });
        return expanded;
    };

    const rawItems = (order.dayBills && order.dayBills.length > 0)
        ? flattenDayBills(order.dayBills)
        : (fetchedData?.ordered_items && fetchedData.ordered_items.length > 0) ? fetchedData.ordered_items :
            (fetchedData?.items && fetchedData.items.length > 0) ? fetchedData.items :
                (order.ordered_items && order.ordered_items.length > 0) ? order.ordered_items :
                    (order.Items && order.Items.length > 0) ? order.Items :
                        [];

    const expandedItems = expandItemsByQuantity(rawItems);
    
    const items = expandedItems.filter(item => {
        // Fallback protection: If tokens are not yet loaded, show all items
        if (!fetchedData || !fetchedData.qrTokens) return true; 

        const tokens = fetchedData.qrTokens;
        if (tokens.length === 0) return true;

        const matchingToken = tokens.find(t => 
            Number(t.bill_id) === Number(item.bill_id) && 
            Number(t.item_id) === Number(item.item_id) &&
            Number(t.item_index) === Number(item._voucherIndex)
        );

        // Standard filter: Only hide if the token exists AND is already used
        return !matchingToken || !matchingToken.is_used;
    });

    const visibleTotal = items.reduce((sum, item) => {
        const price = parseFloat(item.total_price || item.price || 0);
        return sum + price;
    }, 0);

    return (
        <div className="p-6 rounded-[2.5rem] border-2 transition-all bg-[var(--surface-card)] border-[var(--border-default)] shadow-xl flex flex-col gap-4">
            <div className="space-y-6">
                <div className="flex justify-between items-start">
                    <div>
                        <p className="text-[10px] font-black uppercase text-[var(--text-secondary)] tracking-[0.2em] mb-1">Order ID</p>
                        <p className="font-black text-[var(--brand-primary)] text-lg uppercase leading-none">
                            #{fetchedData?.order_id || order.id}
                        </p>
                        <p className="text-[9px] font-medium opacity-40 mt-1 uppercase tracking-tighter">
                            {new Date(order.createdAt).toLocaleString()}
                        </p>
                    </div>
                    <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${getStatusStyles(order.payment_status)}`}>
                        {order.payment_status || 'PENDING'}
                    </div>
                </div>

                {/* Individual Item QR Tickets (No scroll) */}
                <div className="space-y-4">
                    <p className="text-[9px] font-black uppercase tracking-[0.3em] opacity-30 text-center">Items & Vouchers</p>
                    <div className="space-y-4">
                        {items.length > 0 ? (
                            items.map((item, idx) => (
                                <VoucherItem
                                    key={`${item.id ?? idx}-${item._voucherIndex ?? 0}`}
                                    item={item}
                                    order={order}
                                    isDark={isDark}
                                    fetchedData={fetchedData}
                                    voucherIndex={item._voucherIndex ?? 0}
                                />
                            ))
                        ) : (
                            <div className="text-center py-6 text-[10px] font-bold uppercase opacity-20 italic bg-[var(--surface-muted)]/20 rounded-3xl border border-dashed border-[var(--border-default)]">
                                {loadingOrder ? "Fetching vouchers..." : "No active vouchers remains"}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="pt-6 border-t border-dashed border-[var(--border-default)] flex justify-between items-center">
                <span className="font-black uppercase tracking-[0.2em] text-[11px] text-[var(--text-secondary)]">Total Paid:</span>
                <span className="text-2xl font-black text-[var(--text-primary)]">₹{visibleTotal.toFixed(2)}</span>
            </div>
        </div>
    );
};

const MyOrders = ({ layout: LayoutComponent }) => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { isDark } = useTheme();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");

    const fetchOrders = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/orders`);
            if (res.data?.orders) {

                setOrders(res.data.orders);
            }
        } catch (err) {
            console.error("Error fetching orders:", err);
            setError("Failed to load your orders");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrders();
    }, []);

    const handleRemoveOrder = (orderId) => {
        setOrders(prev => prev.filter(o => o.id !== orderId));
    };



    const filteredOrders = orders.filter(order => {
        // 1. Common Filters: Status
        const payStatus = String(order.payment_status || '').toUpperCase();

        // Only show orders that are PAID/SUCCESS
        if (payStatus !== 'PAID' && payStatus !== 'SUCCESS') {
            return false;
        }

        // 2. QR Validity Filter (The new requirement)
        // An order should only be visible if it has at least one valid QR token for today or future.
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        // Check dayBills for at least one unused item for today or future
        const hasValidQR = order.dayBills?.some(bill => {
            const billDate = bill.bill_date ? new Date(bill.bill_date) : null;
            if (billDate) billDate.setHours(0, 0, 0, 0);

            // Hide if bill is in the past
            const isFutureOrToday = billDate && billDate >= today;
            
            // Show only if there are items in the bill
            const hasItems = bill.items && bill.items.length > 0;
            
            // Show if there is at least one unused token
            const hasUnusedToken = order.qrTokens?.some(t => !t.is_used) || 
                                  (!order.qrTokens && !bill.is_printed && order.status !== 'DELIVERED');
            
            return isFutureOrToday && hasItems && hasUnusedToken;
        });

        if (!hasValidQR) {
            return false;
        }

        // 3. Visibility Logic
        const isStaff = ['admin', 'employee', 'kiosk', 'unit_admin'].includes(user?.role);

        if (isStaff) {
            // Staff see all active PAID orders matching search
        } else {
            // Regular users: Strict check on ID or EmpCode
            const matchesId = user?.id && order.user_id && String(order.user_id) === String(user.id);
            const matchesCode = user?.emp_code && (
                String(order.emp_code || '').toLowerCase() === String(user.emp_code).toLowerCase() ||
                String(order.employeeCode || '').toLowerCase() === String(user.emp_code).toLowerCase()
            );

            if (!matchesId && !matchesCode) return false;
        }

        // 4. Search Filter
        const search = searchTerm.toLowerCase();
        return String(order.code || "").toLowerCase().includes(search) || String(order.id).includes(search);
    });



    const content = (
        <div className="max-w-6xl mx-auto px-4 py-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-2 rounded-xl transition-all bg-[var(--surface-muted)] hover:bg-[var(--surface-card)] text-[var(--text-primary)]"
                    >
                        <FiArrowLeft size={20} />
                    </button>
                    <h1 className="text-3xl font-black tracking-tight flex items-center gap-3 text-[var(--text-primary)]">
                        <FiPackage className="text-[var(--brand-primary)]" /> My Orders
                    </h1>
                </div>
                <button
                    onClick={fetchOrders}
                    className="flex items-center gap-2 px-6 py-3 bg-[var(--brand-primary)] text-[var(--text-inverse)] rounded-xl font-black text-sm shadow-lg hover:scale-[1.02] active:scale-95 transition-all"
                >
                    <FiRefreshCw className={loading ? "animate-spin" : ""} /> Refresh
                </button>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
                {/* Search Bar - Style matched to Units page */}
                <div className="relative w-full md:max-w-md group mx-auto md:mx-0">
                    <input
                        type="text"
                        placeholder="Search by Order Code..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full px-10 sm:px-12 py-2.5 sm:py-3 text-center rounded-xl border transition-all outline-none font-bold text-xs sm:text-sm shadow-sm
                            bg-[var(--surface-card)] border-[var(--border-default)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--brand-primary)]/20 focus:border-[var(--brand-primary)] hover:border-[var(--brand-primary)]/50"
                    />
                    <FiSearch
                        className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 transition-colors duration-300 text-[var(--text-secondary)] group-focus-within:text-[var(--brand-primary)]"
                        size={18}
                    />
                </div>
            </div>

            {loading && orders.length === 0 ? (
                <Loading />
            ) : filteredOrders.length === 0 ? (
                <div className="text-center py-20 opacity-30">
                    <FiShoppingCart size={64} className="mx-auto mb-4" />
                    <p className="text-xl font-bold uppercase tracking-widest">No matching orders found</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
                    {filteredOrders.map((order) => (
                        <OrderCard key={order.id} order={order} isDark={isDark} onRemove={handleRemoveOrder} />
                    ))}
                </div>
            )}
        </div>
    );

    const ActualLayout = LayoutComponent || Layout;

    return (
        <ActualLayout>
            <div className="min-h-screen transition-colors duration-300 bg-[var(--surface-main)] text-[var(--text-primary)] no-scrollbar">
                {content}
            </div>
        </ActualLayout>
    );
};

export default MyOrders;
