import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../config/api';
import { FiArrowLeft, FiCheckCircle, FiXCircle, FiClock } from 'react-icons/fi';
import Loading from '../../components/Loading';
import { getScanItemName, getScanOrderDisplayId, resolveSingleScannedItem } from '../../utils/qrScan';

const QRVerify = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [scanResult, setScanResult] = useState(null);
    const [errorData, setErrorData] = useState(null);

    useEffect(() => {
        if (token) {
            verifyQr(token);
        } else {
            setErrorData({ type: 'ERROR', message: 'No token provided' });
            setLoading(false);
        }
    }, [token]);

    const verifyQr = async (tokenStr) => {
        try {
            setLoading(true);
            // Try v2 endpoint first
            let res;
            try {
                res = await api.post('/v2/orders/scan-qr', { token: tokenStr });
            } catch (v2Err) {
                console.warn("v2 scan failed, trying v1...", v2Err);
                res = await api.post('/orders/scan-qr', { token: tokenStr });
            }

            if (res.data && res.data.success) {
                setScanResult(res.data);
                setErrorData(null);
            } else {
                throw new Error(res.data?.message || "Verification returned invalid status");
            }
        } catch (err) {
            console.error("Scan error", err);
            const resData = err.response?.data || {};

            if (resData.used_at) {
                setErrorData({
                    type: 'ALREADY_SCANNED',
                    message: 'Already Scanned',
                    date: resData.used_at,
                    orderCode: resData.order_code || "Unknown"
                });
            } else if (resData.status === 'QR_EXPIRED') {
                setErrorData({
                    type: 'EXPIRED',
                    message: resData.message || 'QR Expired'
                });
            } else {
                setErrorData({
                    type: 'ERROR',
                    message: resData.message || resData.error || err.message || 'Verification Failed'
                });
            }
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <Loading />;
    }

    const scannedItem = resolveSingleScannedItem(scanResult);
    const displayOrderId = getScanOrderDisplayId(scanResult);
    const displayItemName = getScanItemName(scannedItem);

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center py-6 px-4">
            {/* Header / Back Navigation */}
            <div className="w-full max-w-md mb-6 flex items-center justify-between">
                <button
                    onClick={() => navigate('/admin/dashboard')}
                    className="flex items-center gap-2 text-gray-600 font-semibold hover:text-gray-900"
                >
                    <FiArrowLeft size={20} />
                    <span>Home</span>
                </button>
            </div>

            {/* Success State */}
            {scanResult && (
                <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden animate-slide-up pb-6">
                    {/* Green Header */}
                    <div className="bg-emerald-500 pt-10 pb-10 px-8 text-center text-white relative">
                        <div className="w-20 h-20 bg-emerald-400/30 rounded-full flex items-center justify-center mx-auto mb-4 backdrop-blur-sm border-2 border-white/40 shadow-inner">
                            <FiCheckCircle size={40} strokeWidth={3} />
                        </div>
                        <h2 className="text-3xl font-extrabold mb-2 tracking-tight drop-shadow-sm">Verified</h2>
                        <p className="text-emerald-50 font-medium text-lg opacity-90">
                            QR matched successfully
                         </p>
                    </div>

                    <div className="px-6 -mt-6 relative z-10">
                        {/* Accepted At Box */}
                        <div className="bg-slate-50 rounded-2xl p-5 mb-6 border border-slate-200 shadow-sm">
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Accepted At</p>
                            <p className="text-2xl font-black text-slate-800">
                                {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).toLowerCase()}
                            </p>
                        </div>
                    </div>

                    <div className="px-8 mb-6">
                        <div className="bg-slate-50 rounded-2xl p-5 mb-8 border border-slate-200 shadow-sm space-y-3">
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Order ID</p>
                                <p className="font-black text-slate-900">#{displayOrderId}</p>
                            </div>
                            <div className="space-y-4 mb-6">
                                {scanResult.verified_item ? (
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm space-y-3">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Verified Item</p>
                                                <p className="font-black text-slate-800 text-lg leading-tight uppercase">
                                                    {scanResult.verified_item.item_name}
                                                </p>
                                            </div>
                                            <span className="font-black text-[var(--brand-primary)] text-xl bg-amber-50 px-3 py-1 rounded-lg border border-amber-100">
                                                x{scanResult.verified_item.quantity || 1}
                                            </span>
                                        </div>
                                        
                                        <div className="pt-3 border-t border-dashed border-slate-200 flex items-center gap-2">
                                            <FiClock className="text-slate-400" size={14} />
                                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                                Date: {new Date(scanResult.verified_item.bill_date).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-center italic text-slate-400 text-sm">
                                        No item details found
                                    </div>
                                )}
                            </div>

                            <div className="border-t border-dashed border-slate-200 pt-6 mb-8 flex justify-between items-center px-2">
                                <span className="font-bold text-xs uppercase tracking-widest text-slate-400">Status</span>
                                <span className="text-xl font-black text-emerald-600 uppercase tracking-tighter italic">Verified Successfully</span>
                            </div>
                        </div>

                        <button
                            onClick={() => navigate('/admin/dashboard')}
                            className="w-full py-4 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition-all shadow-lg text-lg active:scale-95"
                        >
                            Back to Home
                        </button>
                    </div>
                </div>
            )}

            {/* Already Scanned State */}
            {errorData && errorData.type === 'ALREADY_SCANNED' && (
                <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden animate-slide-up text-center p-8 pt-12 border border-amber-200">
                    <div className="w-20 h-20 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-6">
                        <FiXCircle size={40} className="text-amber-500" />
                    </div>
                    <h2 className="text-2xl font-bold text-amber-600 mb-2">Already Scanned</h2>
                    <p className="text-gray-500 text-sm mb-8 px-4 leading-relaxed">
                        Order <span className="font-bold text-gray-700">#{errorData.orderCode}</span> was already verified on:<br />
                        <span className="font-bold text-gray-800 block mt-3 p-3 bg-gray-50 rounded-lg border border-gray-100 text-base">
                            {new Date(errorData.date).toLocaleString('en-IN', {
                                day: 'numeric', month: 'numeric', year: 'numeric',
                                hour: '2-digit', minute: '2-digit', second: '2-digit',
                                hour12: true
                            })}
                        </span>
                    </p>
                    <button
                        onClick={() => navigate('/admin/dashboard')}
                        className="w-full py-4 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition-all shadow-lg text-lg active:scale-95"
                    >
                        Back to Home
                    </button>
                </div>
            )}

            {/* Expired State */}
            {errorData && errorData.type === 'EXPIRED' && (
                <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden animate-slide-up text-center p-8 pt-12 border border-red-200">
                    <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
                        <FiClock size={40} className="text-red-500" />
                    </div>
                    <h2 className="text-2xl font-bold text-red-600 mb-2">QR Expired</h2>
                    <p className="text-gray-500 text-sm mb-8 px-4 leading-relaxed">
                        {errorData.message}
                    </p>
                    <button
                        onClick={() => navigate('/admin/dashboard')}
                        className="w-full py-4 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition-all shadow-lg text-lg active:scale-95"
                    >
                        Back to Home
                    </button>
                </div>
            )}

            {/* Generic Error State */}
            {errorData && errorData.type === 'ERROR' && (
                <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden animate-slide-up text-center p-8 pt-12">
                    <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
                        <FiXCircle size={40} className="text-red-500" />
                    </div>
                    <h2 className="text-2xl font-bold text-red-500 mb-2">Verification Failed</h2>
                    <p className="text-gray-500 mb-8 px-4">
                        {errorData.message}
                    </p>
                    <button
                        onClick={() => navigate('/admin/dashboard')}
                        className="w-full py-4 bg-[var(--brand-primary)] hover:bg-amber-500 text-black font-bold rounded-xl text-lg shadow-lg"
                    >
                        Back to Home
                    </button>
                </div>
            )}

        </div>
    );
};

export default QRVerify;
