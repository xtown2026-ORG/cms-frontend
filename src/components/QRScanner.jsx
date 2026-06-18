import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { FiX } from 'react-icons/fi';

const QRScanner = ({ onScan, onClose, onError }) => {
    const scannerRef = useRef(null);
    const isScanning = useRef(false);

    useEffect(() => {
        // Initialize Low-level QR Code Reader
        const html5QrCode = new Html5Qrcode("reader", { verbose: false });
        scannerRef.current = html5QrCode;

        let isMounted = true;
        let scanned = false;

        const startScanner = async () => {
            try {
                await html5QrCode.start(
                    { facingMode: "environment" },
                    {
                        fps: 25, // Increased FPS for faster detection
                        qrbox: { width: 200, height: 200 }, // Optimized scan area
                        aspectRatio: 1.0
                    },
                    (decodedText) => {
                        if (!scanned && isMounted) {
                            scanned = true; // Lock to prevent multiple scans
                            onScan(decodedText);
                            stopScanner();
                        }
                    },
                    (errorMessage) => {
                        // Suppress verbose error messages if needed
                    }
                );
                isScanning.current = true;
            } catch (err) {
                console.error("Camera start error:", err);
                if (onError && isMounted) onError(err);
            }
        };

        const stopScanner = async () => {
            if (scannerRef.current && isScanning.current) {
                try {
                    isScanning.current = false;
                    await scannerRef.current.stop();
                    await scannerRef.current.clear();
                } catch (err) {
                    console.warn("Stop error:", err);
                }
            }
        };

        startScanner();

        // Cleanup
        return () => {
            isMounted = false;
            stopScanner();
        };
    }, [onScan, onError]);

    return createPortal(
        <div className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl overflow-hidden shadow-2xl relative">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                    <h3 className="font-bold text-lg dark:text-white">Scan QR Code</h3>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
                    >
                        <FiX size={24} className="text-gray-500 dark:text-gray-400" />
                    </button>
                </div>

                <div className="p-6 bg-black">
                    <div id="reader" className="overflow-hidden rounded-xl"></div>
                </div>

                <div className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                    Point your camera at a QR code to scan
                </div>
            </div>
        </div>,
        document.body
    );
};

export default QRScanner;
