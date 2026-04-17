import React, { useEffect, useState } from "react";
import { collection, query, onSnapshot, orderBy, doc, getDoc } from "firebase/firestore";
import { db } from "@/src/lib/firebase";
import { useAuth } from "@/src/contexts/AuthContext";
import { motion } from "motion/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, Star, Users, Info } from "lucide-react";
import { UserAvatar } from "@/src/components/UserAvatar";

const PopularMemberCard: React.FC<{ member: any }> = ({ member }) => {
  const [realData, setRealData] = useState<any>(null);

  useEffect(() => {
    if (member.isRealUser && member.userId) {
      const unsub = onSnapshot(doc(db, "users", member.userId), (snap) => {
        if (snap.exists()) setRealData({ id: snap.id, ...snap.data() });
      });
      return () => unsub();
    }
  }, [member.userId, member.isRealUser]);

  const isAdmin = (member.isRealUser && realData ? realData.role === "admin" || realData.role === "owner" : member.role === "admin" || member.role === "owner");
  const displayName = member.isRealUser 
    ? (realData?.displayName || (isAdmin ? "ADMIN" : member.name)) 
    : (isAdmin ? "ADMIN" : member.name);
  
  // Map profilePhotoURL to photoURL for UserAvatar compatibility
  const avatarData = member.isRealUser && realData ? {
    ...realData,
    photoURL: realData.profilePhotoURL || realData.photoURL
  } : member;

  const isVerified = member.isRealUser 
    ? (realData?.verificationStatus?.toLowerCase() === "verified" || realData?.isVerified === true)
    : member.verified;
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      className="bg-zinc-900/50 border border-white/10 rounded-2xl p-6 flex flex-col items-center text-center gap-4 group hover:border-blue-500/50 transition-all relative overflow-hidden"
    >
      {/* Background Glow */}
      <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      
      {/* Avatar Section */}
      <div className="relative">
        <UserAvatar 
          user={avatarData} 
          size="lg" 
          showAdminBadge={false} 
          className="shadow-[0_0_15px_rgba(59,130,246,0.3)]"
        />
        
        {isVerified && (
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-blue-600 rounded-full p-1 border-2 border-zinc-950 shadow-lg">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
        )}
      </div>

      {/* Info Section */}
      <div className="space-y-1 z-10">
        <h3 className="text-lg font-bold text-white group-hover:text-blue-400 transition-colors">
          {displayName}
        </h3>
        <p className="text-[10px] text-gray-500 uppercase tracking-[0.2em] font-medium">
          {member.isRealUser ? "Verified Operative" : "Featured Member"}
        </p>
      </div>

      {/* Tags Section */}
      <div className="flex flex-wrap justify-center gap-2 z-10">
        {member.isPopular && (
          <Badge className="bg-gradient-to-r from-orange-600 to-orange-500 text-white border-none px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-lg shadow-orange-600/20">
            Popular
          </Badge>
        )}
        {member.isMostPopular && (
          <Badge className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-none px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-lg shadow-purple-600/20">
            Most Popular
          </Badge>
        )}
      </div>
    </motion.div>
  );
};

const SmallAvatar: React.FC<{ member: any }> = ({ member }) => {
  const [realData, setRealData] = useState<any>(null);

  useEffect(() => {
    if (member.isRealUser && member.userId) {
      const unsub = onSnapshot(doc(db, "users", member.userId), (snap) => {
        if (snap.exists()) setRealData({ id: snap.id, ...snap.data() });
      });
      return () => unsub();
    }
  }, [member.userId, member.isRealUser]);

  const avatarData = member.isRealUser && realData ? {
    ...realData,
    photoURL: realData.profilePhotoURL || realData.photoURL
  } : member;

  return (
    <UserAvatar 
      user={avatarData} 
      size="sm" 
      showAdminBadge={false} 
      className="border-2 border-zinc-950 rounded-full overflow-hidden" 
    />
  );
};

export default function PopularMembers() {
  const { profile } = useAuth();
  const [popularMembers, setPopularMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubPopular = onSnapshot(
      query(collection(db, "popular_people"), orderBy("createdAt", "desc")), 
      (snap) => {
        setPopularMembers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      (err) => {
        console.error("Popular members listener error:", err);
        setLoading(false);
      }
    );

    return () => unsubPopular();
  }, []);

  if (!profile?.verified) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="bg-zinc-900/50 border border-white/10 rounded-3xl p-12 max-w-md mx-auto">
          <ShieldCheck className="w-16 h-16 text-orange-600 mx-auto mb-6 opacity-20" />
          <h2 className="text-2xl font-bold text-white mb-4 text-balance">Verification Required</h2>
          <p className="text-gray-400 mb-8">
            Access to the Popular Members directory is restricted to verified operatives only.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
        <div className="space-y-2">
          <div className="flex items-center gap-3 text-orange-600 mb-2">
            <Users className="w-6 h-6" />
            <span className="text-xs font-bold uppercase tracking-[0.3em]">Protocol Directory</span>
          </div>
          <h1 className="text-4xl font-black text-white tracking-tight">
            POPULAR <span className="text-orange-600 text-stroke-orange">MEMBERS</span>
          </h1>
          <p className="text-gray-500 max-w-xl">
            Recognizing the most influential and active operatives within the Inferno Protocol network.
          </p>
        </div>
        
        <div className="flex items-center gap-4 p-4 bg-zinc-900/30 rounded-2xl border border-white/5">
          <div className="flex -space-x-3">
            {popularMembers.slice(0, 3).map((m, i) => (
              <SmallAvatar key={i} member={m} />
            ))}
          </div>
          <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">
            {popularMembers.length} Featured
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <div key={i} className="h-64 bg-zinc-900/50 rounded-2xl animate-pulse border border-white/5" />
          ))}
        </div>
      ) : popularMembers.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {popularMembers.map(member => (
            <PopularMemberCard key={member.id} member={member} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-zinc-900/30 rounded-3xl border border-dashed border-white/10">
          <Users className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
          <h3 className="text-xl font-medium text-gray-400">No popular members featured yet.</h3>
          <p className="text-gray-500 mt-2">The administration is currently reviewing operative standings.</p>
        </div>
      )}
    </div>
  );
}
