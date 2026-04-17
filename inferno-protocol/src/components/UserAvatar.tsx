import React from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Shield, Check, Zap } from "lucide-react";
import { motion } from "motion/react";

export interface AvatarStyle {
  key: string;
  background: string;
  color: string;
  border: string;
  isAdmin?: boolean;
}

export const USER_AVATAR_STYLES: AvatarStyle[] = [
  { key: "orange", background: "bg-orange-600/20", color: "text-orange-600", border: "border-orange-600/20" },
  { key: "blue", background: "bg-blue-600/20", color: "text-blue-500", border: "border-blue-500/20" },
  { key: "green", background: "bg-green-600/20", color: "text-green-500", border: "border-green-500/20" },
  { key: "purple", background: "bg-purple-600/20", color: "text-purple-500", border: "border-purple-500/20" },
  { key: "red", background: "bg-red-600/20", color: "text-red-500", border: "border-red-500/20" },
];

export const ADMIN_AVATAR_STYLES: AvatarStyle[] = [
  { key: "shield-gold", background: "bg-yellow-600/10", color: "text-yellow-500", border: "border-yellow-500/50 shadow-[0_0_10px_rgba(234,179,8,0.3)]", isAdmin: true },
  { key: "shield-silver", background: "bg-slate-400/10", color: "text-slate-300", border: "border-slate-300/50 shadow-[0_0_10px_rgba(203,213,225,0.3)]", isAdmin: true },
  { key: "cyber-cyan", background: "bg-cyan-600/10", color: "text-cyan-400", border: "border-cyan-400/50 shadow-[0_0_10px_rgba(34,211,238,0.3)]", isAdmin: true },
  { key: "cyber-purple", background: "bg-fuchsia-600/10", color: "text-fuchsia-400", border: "border-fuchsia-400/50 shadow-[0_0_10px_rgba(192,38,211,0.3)]", isAdmin: true },
];

interface UserAvatarProps {
  user: any;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  showAdminBadge?: boolean;
  showVerifiedBadge?: boolean;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({ 
  user, 
  size = "md", 
  className = "", 
  showAdminBadge = true,
  showVerifiedBadge = false
}) => {
  const isAdmin = user?.role === "admin" || user?.role === "owner";
  const defaultDisplayName = isAdmin ? "ADMIN" : (user?.displayName || user?.name || user?.email?.split('@')[0]);
  const styleKey = user?.avatarStyle?.key || (isAdmin ? "shield-gold" : "orange");
  
  const allStyles = [...USER_AVATAR_STYLES, ...ADMIN_AVATAR_STYLES];
  let selectedStyle = allStyles.find(s => s.key === styleKey) || USER_AVATAR_STYLES[0];
  
  const sizeClasses = {
    sm: "w-8 h-8 text-xs",
    md: "w-10 h-10 text-sm",
    lg: "w-16 h-16 text-xl",
    xl: "w-24 h-24 text-4xl",
  };

  const badgeSize = {
    sm: "w-3 h-3 p-0.5",
    md: "w-4 h-4 p-0.5",
    lg: "w-5 h-5 p-1",
    xl: "w-7 h-7 p-1.5",
  };

  const isVerified = user?.status === "approved" || user?.verified === true;

  // Calculate Green Status Duration
  const getGreenDays = () => {
    let total = user?.greenStatusDurationDays || 0;
    if (user?.greenStatusStartedAt && user?.rankData?.rankColor === 'green') {
      const start = new Date(user.greenStatusStartedAt).getTime();
      const now = new Date().getTime();
      total = Math.floor((now - start) / (1000 * 60 * 60 * 24));
    }
    return total;
  };

  const greenDays = getGreenDays();
  const isElite = greenDays >= 90;

  return (
    <div className={`relative flex-shrink-0 ${className}`}>
      {/* Elite Wings (Center Background Glow) */}
      {isElite && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[140%] h-[140%] pointer-events-none z-0">
          <div className="absolute inset-0 bg-orange-500/10 blur-xl rounded-full animate-pulse" />
        </div>
      )}

      <Avatar className={`${sizeClasses[size]} ${selectedStyle.background} ${selectedStyle.border} border flex items-center justify-center transition-all duration-300 relative z-10`}>
        <AvatarImage src={user?.photoURL} />
        <AvatarFallback className={`bg-transparent ${selectedStyle.color} font-black italic uppercase`}>
          {(user?.displayName || (isAdmin ? "ADMIN" : null) || user?.name || user?.email?.charAt(0).toUpperCase() || "?").charAt(0)}
        </AvatarFallback>
      </Avatar>
      
      {/* Admin Badge (Bottom Right) */}
      {isAdmin && showAdminBadge && (
        <div className={`absolute -bottom-1 -right-1 rounded-full bg-zinc-950 border border-white/20 flex items-center justify-center shadow-lg ${badgeSize[size]} z-20`}>
          <Shield className="w-full h-full text-orange-500 fill-orange-500/20" />
        </div>
      )}

      {/* Verified / Elite Badge Overlay (Top Right) */}
      {!isAdmin && showVerifiedBadge && isVerified && (
        <>
          {isElite ? (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex items-center justify-center z-40 pointer-events-none">
              <div className="relative flex items-center justify-center">
                {/* Left Wing */}
                <motion.div 
                  initial={{ x: 5, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  className="absolute right-[4px] bottom-0 text-orange-500 filter drop-shadow-[0_0_3px_rgba(249,115,22,0.8)]"
                >
                  <svg width="24" height="16" viewBox="0 0 24 16" fill="currentColor">
                    <path d="M24 2C18 2 12 6 8 10C4 6 0 2 0 2C0 8 4 14 12 16C20 14 24 8 24 2Z" className="opacity-80" />
                    <path d="M24 0C20 0 14 3 10 7C6 3 0 0 0 0C0 6 4 12 12 14C20 12 24 6 24 0Z" />
                  </svg>
                </motion.div>
                
                {/* Right Wing */}
                <motion.div 
                  initial={{ x: -5, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  className="absolute left-[4px] bottom-0 text-orange-500 filter drop-shadow-[0_0_3px_rgba(249,115,22,0.8)] scale-x-[-1]"
                >
                  <svg width="24" height="16" viewBox="0 0 24 16" fill="currentColor">
                    <path d="M24 2C18 2 12 6 8 10C4 6 0 2 0 2C0 8 4 14 12 16C20 14 24 8 24 2Z" className="opacity-80" />
                    <path d="M24 0C20 0 14 3 10 7C6 3 0 0 0 0C0 6 4 12 12 14C20 12 24 6 24 0Z" />
                  </svg>
                </motion.div>

                {/* Center Elite Icon */}
                <div className="relative bg-zinc-950 border border-orange-500 p-1 rounded-full shadow-[0_0_10px_rgba(249,115,22,0.5)] z-10 scale-110">
                  <Zap className="w-3 h-3 text-orange-500 fill-orange-500" />
                </div>

                {/* Orange Glow Effect */}
                <div className="absolute inset-0 bg-orange-500/20 blur-sm rounded-full -z-10 animate-pulse" />
              </div>
            </div>
          ) : (
            <div className="absolute -top-0.5 -right-0.5 w-[14px] h-[14px] bg-[#22c55e] rounded-full flex items-center justify-center text-white border-2 border-zinc-950 z-30 shadow-sm transition-transform hover:scale-110">
              <Check className="w-[10px] h-[10px] stroke-[4px]" />
            </div>
          )}
        </>
      )}
    </div>
  );
};
