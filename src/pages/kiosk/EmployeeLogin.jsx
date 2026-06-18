import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Layout from '../../components/Layout.jsx';
import rightSideImage from '../../assets/login_bg.png';
import logo from '../../assets/prithvi-logo.jpg';
import { FiUser, FiLock, FiEye, FiEyeOff, FiRefreshCw } from 'react-icons/fi';

const EmployeeLogin = () => {
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const { employeeLogin } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        const result = await employeeLogin(identifier, password);
        if (result.success) {
            navigate('/kiosk/products');
        } else {
            setError(result.error);
        }
        setLoading(false);
    };

    return (
        <Layout showFooter={false} showThemeToggle={false}>
            <div className="relative w-full h-[100dvh] overflow-hidden flex items-center justify-center lg:justify-start bg-slate-900 animate-page-zoom-out">
                {/* Background Image with Overlay */}
                <div className="absolute inset-0 z-0">
                    <img
                        src={rightSideImage}
                        alt="Background"
                        className="absolute inset-0 w-full h-full object-cover object-center opacity-70 lg:opacity-100"
                    />
                    <div className="absolute inset-0 bg-black/20 lg:bg-black/10"></div>
                </div>

                {/* Top Left Logo */}
                <img
                    src={logo}
                    alt="Logo"
                    className="absolute top-6 left-6 w-24 sm:w-32 z-20 object-contain drop-shadow-md"
                />

                {/* Login Card Container */}
                <div className="relative z-10 w-full max-w-[360px] sm:max-w-[380px] px-6 mx-auto lg:mx-0 lg:ml-24 xl:ml-32">
                    <div className="bg-white/20 backdrop-blur-3xl rounded-[2.5rem] p-8 sm:p-10 shadow-2xl border border-white/30 lg:border-white/40 animate-in fade-in slide-in-from-bottom-8 duration-700">
                        <div className="mb-8 text-center text-white">
                            <p className="text-[13px] font-black uppercase tracking-[0.3em] mb-1 drop-shadow-sm animate-venum-glow animate-venum-pulse">Welcome to PM2</p>
                            <h2 className="text-2xl sm:text-3xl font-black tracking-tight uppercase leading-none drop-shadow-md">Employee Access</h2>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-5">
                            {error && (
                                <div className="bg-red-500/20 border border-red-500/30 text-white px-4 py-3 rounded-2xl text-[11px] font-black animate-shake text-center uppercase tracking-wider w-full">
                                    {error}
                                </div>
                            )}

                            <div className="space-y-1">
                                <label className="text-[11px] font-black text-white/60 ml-1 uppercase tracking-[0.2em]">Employee ID</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Enter ID"
                                        value={identifier}
                                        onChange={(e) => setIdentifier(e.target.value)}
                                        className="w-full px-6 py-4 rounded-2xl bg-white/10 border border-white/10 focus:bg-white/20 focus:border-orange-500/50 text-white placeholder:text-white/30 transition-all outline-none font-black text-sm pr-14"
                                        required
                                    />
                                    <div className="absolute right-2 top-1/2 -translate-y-1/2 w-12 h-10 flex items-center justify-center bg-white/10 rounded-xl text-white/60">
                                        <FiUser size={20} />
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-[11px] font-black text-white/60 ml-1 uppercase tracking-[0.2em]">Password</label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        placeholder="••••••••"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full px-6 py-4 rounded-2xl bg-white/10 border border-white/10 focus:bg-white/20 focus:border-orange-500/50 text-white placeholder:text-white/30 transition-all outline-none font-black text-sm pr-14"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 w-12 h-10 flex items-center justify-center bg-white/10 rounded-xl text-white/60 hover:text-white transition-colors"
                                    >
                                        {showPassword ? <FiEyeOff size={20} /> : <FiEye size={20} />}
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-black uppercase tracking-widest shadow-xl shadow-orange-500/30 transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-60 text-sm flex items-center justify-center gap-3"
                            >
                                {loading ? <FiRefreshCw className="animate-spin" size={18} /> : 'Sign In'}
                            </button>
                        </form>

                        <div className="mt-8 flex flex-col gap-4 items-center">
                            <button
                                onClick={() => navigate('/login')}
                                className="text-[10px] font-black text-white hover:text-orange-200 uppercase tracking-widest transition-all drop-shadow-sm"
                            >
                                <div className="flex items-center gap-2">
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                    </svg>
                                    <span>Switch to Unified Login</span>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </Layout>
    );
};

export default EmployeeLogin;
