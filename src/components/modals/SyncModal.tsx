import React, { useState, useEffect } from 'react';
import { X, QrCode, Users, Copy, Check, Link, Eye, EyeOff } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { PeerPresence, SyncRoomConfig } from '../../types/synapse';

interface SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  roomPassword?: string;
  onUpdateConfig: (config: SyncRoomConfig) => void;
  peers: PeerPresence[];
  isConnected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  isOpen,
  onClose,
  roomId,
  roomPassword = '',
  onUpdateConfig,
  peers,
  isConnected,
  onConnect,
  onDisconnect,
}) => {
  const [activeTab, setActiveTab] = useState<'qr' | 'peers'>('qr');
  const [copiedLink, setCopiedLink] = useState(false);
  const [inputRoomId, setInputRoomId] = useState(roomId);
  const [inputPassword, setInputPassword] = useState(roomPassword);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    setInputRoomId(roomId);
    setInputPassword(roomPassword);
  }, [roomId, roomPassword]);

  if (!isOpen) return null;

  const sharePayload = JSON.stringify({
    app: 'synapse-p2p',
    room: inputRoomId,
    pwd: inputPassword,
  });

  const pairingUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(
    inputRoomId
  )}&key=${encodeURIComponent(inputPassword)}`;

  const handleCopyLink = () => {
    void navigator.clipboard.writeText(pairingUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#10141d] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Device Sync & Pairing
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              End-to-end encrypted WebRTC room sync.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-2 border-b border-slate-200 dark:border-slate-800 flex gap-4 text-xs">
          <button
            onClick={() => setActiveTab('qr')}
            className={`py-2.5 border-b-2 font-medium flex items-center gap-1.5 ${
              activeTab === 'qr'
                ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 dark:text-slate-400'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Pairing QR</span>
          </button>
          <button
            onClick={() => setActiveTab('peers')}
            className={`py-2.5 border-b-2 font-medium flex items-center gap-1.5 ${
              activeTab === 'peers'
                ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 dark:text-slate-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Connected Peers ({peers.length})</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'qr' ? (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-sm shrink-0">
                <QRCodeSVG value={sharePayload} size={160} />
              </div>

              <div className="flex-1 w-full space-y-3">
                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                    Room ID
                  </label>
                  <input
                    type="text"
                    value={inputRoomId}
                    onChange={(e) => setInputRoomId(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                    Encryption Passphrase
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={inputPassword}
                      onChange={(e) => setInputPassword(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-[#090b10] border border-slate-200 dark:border-slate-800 rounded-xl pl-3 pr-9 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() =>
                      onUpdateConfig({
                        roomId: inputRoomId.trim(),
                        password: inputPassword.trim(),
                      })
                    }
                    className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs"
                  >
                    Update Room
                  </button>
                  <button
                    onClick={handleCopyLink}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs flex items-center gap-1.5"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Link className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {peers.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                  No other devices connected yet. Scan the QR code on another device to sync.
                </div>
              ) : (
                peers.map((peer, idx) => (
                  <div
                    key={peer.user?.id || idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#141923] border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
                        style={{
                          backgroundColor: peer.user?.clientColor || '#06b6d4',
                        }}
                      >
                        {peer.user?.name?.[0]?.toUpperCase() || 'P'}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {peer.user?.name || `Device ${idx + 1}`}
                        </p>
                        <p className="text-[11px] text-slate-400">Connected</p>
                      </div>
                    </div>
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            Status: {isConnected ? 'Connected' : 'Disconnected'}
          </span>
          <div className="flex items-center gap-2">
            {isConnected ? (
              <button
                onClick={onDisconnect}
                className="px-3.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 font-medium"
              >
                Disconnect
              </button>
            ) : (
              <button
                onClick={onConnect}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-medium"
              >
                Connect
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SyncModal;
