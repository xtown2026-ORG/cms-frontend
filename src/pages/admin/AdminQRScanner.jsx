import React, { useState, useCallback } from 'react';
import QRScanner from '../../components/QRScanner';
import api from '../../config/api';
import { FiArrowLeft, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { getScanItemName, getScanOrderDisplayId, resolveSingleScannedItem } from '../../utils/qrScan';

const AdminQRScanner = () => {
    const [showScanner, setShowScanner] = useState(false);
    const [scanResult, setScanResult] = useState(null);
    const [errorData, setErrorData] = useState(null);
    const navigate = useNavigate();

    const startScan = useCallback(() => {
        setScanResult(null);
        setErrorData(null);
        setShowScanner(true);
    }, []);

    const verifyQr = useCallback(async (tokenStr) => {
        try {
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
            } else {
                setErrorData({
                    type: 'ERROR',
                    message: resData.message || resData.error || err.message || 'Verification Failed'
                });
            }
        }
    }, []);

    const handleScan = useCallback((val) => {
        setShowScanner(false);
        let qrToken = val;
        if (val.includes('/qr-verify/')) {
            qrToken = val.split('/qr-verify/').pop();
        }
        verifyQr(qrToken);
    }, [verifyQr]);

    const handleClose = useCallback(() => setShowScanner(false), []);
    const handleError = useCallback((err) => console.warn(err), []);

    const scannedItem = resolveSingleScannedItem(scanResult);
    const displayOrderId = getScanOrderDisplayId(scanResult);
    const displayItemName = getScanItemName(scannedItem);

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center py-6 px-4">
            {/* Header / Back Navigation */}
            <div className="w-full max-w-md mb-6 flex items-center justify-between">
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center gap-2 text-gray-600 font-semibold hover:text-gray-900"
                >
                    <FiArrowLeft size={20} />
                    <span>Back</span>
                </button>
            </div>

            {/* Default State: Scan Button */}
            {!scanResult && !errorData && (
                <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8 flex flex-col items-center justify-center min-h-[400px] text-center borderBorder-[var(--border-default)]">
                    <div className="w-20 h-20 bg-[var(--brand-primary)]/10 rounded-full flex items-center justify-center mb-6">
                        <span className="text-4xl">📷</span>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">Scan Order QR</h2>
                    <p className="text-gray-500 mb-8">Point your camera at the customer's QR code to verify the order.</p>

                    <button
                        onClick={startScan}
                        className="w-full py-4 bg-[var(--brand-primary)] hover:bg-amber-500 text-black font-bold rounded-xl text-lg shadow-lg transform transition-all hover:-translate-y-1"
                    >
                        Click to Scan
                    </button>
                </div>
            )}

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
                        <div className="bg-slate-50 rounded-2xl p-5 mb-8 border border-slate-200 shadow-sm space-y-4">
                            <div className="flex items-center justify-between gap-3 border-b border-dashed border-slate-200 pb-3">
                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Order ID</p>
                                <p className="font-black text-slate-900">#{displayOrderId}</p>
                            </div>
                            
                            {scanResult.verified_item && (
                                <div className="space-y-1">
                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Verified Item</p>
                                    <p className="font-black text-slate-900 text-lg leading-tight uppercase">
                                        {scanResult.verified_item.item_name}
                                    </p>
                                    <div className="flex items-center justify-between pt-1">
                                        <p className="text-xs font-bold text-emerald-600">Quantity: 1</p>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                                            {new Date(scanResult.verified_item.bill_date).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={startScan}
                            className="w-full py-4 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition-all shadow-lg text-lg active:scale-95"
                        >
                            Scan Next QR
                        </button>
                    </div>
                </div>
            )}

            {/* Already Scanned State */}
            {errorData && errorData.type === 'ALREADY_SCANNED' && (
                <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden animate-slide-up text-center p-8 pt-12">
                    <h2 className="text-2xl font-bold text-red-500 mb-2">Already Scanned</h2>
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
                        className="px-6 py-2 bg-blue-500 hover:bg-blue-600 text-white font-bold rounded-lg transition-colors text-sm shadow-md"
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
                        onClick={startScan}
                        className="w-full py-4 bg-[var(--brand-primary)] hover:bg-amber-500 text-black font-bold rounded-xl text-lg shadow-lg transform transition-all hover:-translate-y-1"
                    >
                        Try Again
                    </button>
                </div>
            )}

            {showScanner && (
                <QRScanner
                    onScan={handleScan}
                    onClose={handleClose}
                    onError={handleError}
                />
            )}
        </div>
    );
};

export default AdminQRScanner;
