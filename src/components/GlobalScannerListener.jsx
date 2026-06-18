import { useState, useEffect } from 'react';
import socketManager from '../config/socketManager';
import { FaCheckCircle, FaTimesCircle } from 'react-icons/fa';

const GlobalScannerListener = () => {
    const [scanResult, setScanResult] = useState(null);

    useEffect(() => {
        const socket = socketManager.getSocket();

        socket.on('qr-scan-result', (data) => {
            console.log('[SOCKET] QR Scan Result Received:', data);
            setScanResult({
                status: data.success ? 'success' : 'error',
                message: data.message,
                orderId: data.order_id
            });
            setTimeout(() => setScanResult(null), 5000);
        });

        return () => {
            socket.off('qr-scan-result');
        };
    }, []);

    if (!scanResult) return null;

    return (
        <div className="fixed bottom-10 right-10 z-[9999] p-6 rounded-2xl shadow-2xl text-white flex items-center gap-4 min-w-[320px] bg-slate-900 border border-slate-700 animate-bounce-in">
            <div className={`p-2 rounded-full ${scanResult.status === 'success' ? 'bg-green-500' : 'bg-red-500'}`}>
                {scanResult.status === 'success' ? <FaCheckCircle size={24} /> : <FaTimesCircle size={24} />}
            </div>
            <div>
                <p className="text-lg font-bold">{scanResult.message}</p>
                {scanResult.orderId && <p className="text-sm opacity-80 font-mono">Order: #{scanResult.orderId}</p>}
            </div>
        </div>
    );
};

export default GlobalScannerListener;  
