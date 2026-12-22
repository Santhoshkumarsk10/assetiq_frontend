'use client';

export default function PageLoader({ label = 'Loading...', fullScreen = false, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-slate-500 ${
        fullScreen ? 'min-h-screen' : 'py-16'
      } ${className}`}
    >
      <div className="relative w-14 h-14 flex items-center justify-center">
        {/* Outer teal ring */}
        <div className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-teal-500 border-r-teal-500/35 animate-spin-slow" />
        {/* Inner navy/indigo reverse ring */}
        <div className="absolute inset-[5px] rounded-full border-[2.5px] border-transparent border-b-[#1e1b4b] border-l-indigo-500/40 animate-spin-reverse" />
        {/* Center AssetCare Logo Icon */}
        <img
          src="/images/logo-icon.png"
          alt="AssetCare"
          className="w-6 h-6 object-contain animate-pulse"
        />
      </div>
      {label && <span className="text-xs sm:text-sm font-medium text-slate-500">{label}</span>}
    </div>
  );
}

