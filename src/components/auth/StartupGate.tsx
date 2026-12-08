import React, { useState, useRef, useEffect } from 'react';
import {
  UserPlus,
  Link2,
  Eye,
  EyeOff,
  QrCode,
  Camera,
  Sun,
  Moon,
  ArrowRight,
  Sparkles,
  AlertCircle,
  KeyRound,
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';

export interface StoredAccount {
  displayName: string;
  roomId: string;
  roomPassword: string;
  createdAt: number;
}

interface StartupGateProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onComplete: (account: StoredAccount, mode: 'create' | 'connect') => void;
}

export const StartupGate: React.FC<StartupGateProps> = ({
  theme,
  onToggleTheme,
  onComplete,
}) => {
  const [mode, setMode] = useState<'create' | 'connect'>('create');
  const [connectMethod, setConnectMethod] = useState<'credentials' | 'qr'>('credentials');

  // Empty fields — zero autofill
  const [displayName, setDisplayName] = useState('');
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // QR Scanner state
  const [isScanning, setIsScanning] = useState(false);
  const [pairingLinkInput, setPairingLinkInput] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setIsScanning(false);
  };

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, []);

  useEffect(() => {
    if (mode !== 'connect' || connectMethod !== 'qr') {
      void stopScanner();
    }
  }, [mode, connectMethod]);

  const parsePairingPayload = (raw: string): { roomId: string; password: string } | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    // Try URL format ?room=...&key=...
    try {
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.includes('?room=')) {
        const url = new URL(trimmed.startsWith('http') ? trimmed : `https://synapse.local/${trimmed}`);
        const r = url.searchParams.get('room');
        const k = url.searchParams.get('key') || '';
        if (r) return { roomId: r, password: k };
      }
    } catch {
      // fall through
    }

    // Try JSON format {"app":"synapse-p2p","room":"...","pwd":"..."}
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed.room === 'string' && parsed.room.trim()) {
        return { roomId: parsed.room.trim(), password: String(parsed.pwd || '') };
      }
    } catch {
      // fall through
    }

    return null;
  };

  const handleStartQrScan = async () => {
    setError(null);
    setIsScanning(true);
    try {
      const html5Qr = new Html5Qrcode('startup-qr-reader');
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const parsed = parsePairingPayload(decodedText);
          if (parsed) {
            setRoomId(parsed.roomId);
            setRoomPassword(parsed.password);
            setConnectMethod('credentials');
            void stopScanner();
          } else {
            setError('QR code did not contain valid Synapse pairing credentials.');
          }
        },
        () => {
          // ignore per-frame decode misses
        }
      );
    } catch (err: any) {
      setIsScanning(false);
      setError(err?.message || 'Camera unavailable or permission denied. You can paste a pairing link below.');
    }
  };

  const handleApplyPairingLink = () => {
    setError(null);
    const parsed = parsePairingPayload(pairingLinkInput);
    if (!parsed) {
      setError('Invalid pairing link or JSON payload.');
      return;
    }
    setRoomId(parsed.roomId);
    setRoomPassword(parsed.password);
    setConnectMethod('credentials');
  };

  const handleGenerateRandomRoom = () => {
    const suffix = Math.random().toString(36).substring(2, 8);
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    setRoomId(`room-${suffix}`);
    setRoomPassword(key);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'create' && !displayName.trim()) {
      setError('Please enter your name or handle.');
      return;
    }
    if (!roomId.trim()) {
      setError('Please enter a workspace / room ID.');
      return;
    }
    if (!roomPassword.trim()) {
      setError('Please enter an encryption passphrase.');
      return;
    }

    onComplete(
      {
        displayName: displayName.trim() || 'Member',
        roomId: roomId.trim(),
        roomPassword: roomPassword.trim(),
        createdAt: Date.now(),
      },
      mode
    );
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-[#090b10] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Top-right Theme Toggle */}
      <div className="fixed top-5 right-5">
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-2.5 rounded-xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 transition-all shadow-sm"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
        </button>
      </div>

      <div className="w-full max-w-md space-y-8">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-600 dark:text-cyan-400 mb-2">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight">Synapse</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-sans" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
            Local-first, encrypted workspace. Create an account or connect to an existing one.
          </p>
        </div>

        {/* Main Card */}
        <div
          className="bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800/80 rounded-2xl shadow-xl p-6 sm:p-8 space-y-6"
          style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
        >
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                mode === 'create'
                  ? 'bg-white dark:bg-[#181f2e] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create Account</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('connect');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                mode === 'connect'
                  ? 'bg-white dark:bg-[#181f2e] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Connect Existing</span>
            </button>
          </div>

          {/* Connect Method Sub-tabs */}
          {mode === 'connect' && (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConnectMethod('credentials')}
                className={`flex-1 py-1.5 px-3 rounded-lg border font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  connectMethod === 'credentials'
                    ? 'border-cyan-500/50 bg-cyan-50 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Room ID & Key</span>
              </button>
              <button
                type="button"
                onClick={() => setConnectMethod('qr')}
                className={`flex-1 py-1.5 px-3 rounded-lg border font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  connectMethod === 'qr'
                    ? 'border-cyan-500/50 bg-cyan-50 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Scan QR / Link</span>
              </button>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* QR / Pairing Link View */}
          {mode === 'connect' && connectMethod === 'qr' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090b10] p-4 text-center space-y-3">
                <div id="startup-qr-reader" className={isScanning ? 'w-full rounded-lg overflow-hidden' : 'hidden'} />
                {!isScanning && (
                  <>
                    <Camera className="w-8 h-8 mx-auto text-slate-400" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Scan the pairing QR code from your other device.
                    </p>
                    <button
                      type="button"
                      onClick={handleStartQrScan}
                      className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors"
                    >
                      Open Camera Scanner
                    </button>
                  </>
                )}
                {isScanning && (
                  <button
                    type="button"
                    onClick={() => void stopScanner()}
                    className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium"
                  >
                    Stop Camera
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Or paste pairing link
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    autoComplete="off"
                    value={pairingLinkInput}
                    onChange={(e) => setPairingLinkInput(e.target.value)}
                    placeholder="Paste ?room=...&key=... link"
                    className="flex-1 bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPairingLink}
                    className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-slate-700"
                  >
                    Load
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Form View */
            <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
              {mode === 'create' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    name="synapse_display_name"
                    autoComplete="off"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500 transition-colors"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Workspace / Room ID
                  </label>
                  {mode === 'create' && (
                    <button
                      type="button"
                      onClick={handleGenerateRandomRoom}
                      className="text-[11px] text-cyan-600 dark:text-cyan-400 hover:underline font-medium"
                    >
                      Generate random ID & key
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  name="synapse_room_id"
                  autoComplete="off"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder={mode === 'create' ? 'Choose a unique room ID' : 'Enter existing room ID'}
                  className="w-full bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Encryption Passphrase
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="synapse_room_passphrase"
                    autoComplete="new-password"
                    value={roomPassword}
                    onChange={(e) => setRoomPassword(e.target.value)}
                    placeholder="Enter secret passphrase"
                    className="w-full bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl pl-3.5 pr-10 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'connect' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Device Label (optional)
                  </label>
                  <input
                    type="text"
                    name="synapse_device_name"
                    autoComplete="off"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Laptop or Phone"
                    className="w-full bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-500 transition-colors"
                  />
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm mt-2"
              >
                <span>{mode === 'create' ? 'Create & Enter Workspace' : 'Connect to Workspace'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default StartupGate;
