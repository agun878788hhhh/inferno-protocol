import React, { useEffect, useState } from "react";
import { collection, query, where, onSnapshot, orderBy, doc, getDoc, updateDoc } from "firebase/firestore";
import { db, auth } from "@/src/lib/firebase";
import { useAuth } from "@/src/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Star, Mail, User as UserIcon, LogOut, Key, ClipboardList, Shield, Info, Users, Banknote, ChevronRight, Edit2, Check } from "lucide-react";
import { signOut, sendPasswordResetEmail } from "firebase/auth";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UserAvatar, USER_AVATAR_STYLES, ADMIN_AVATAR_STYLES, AvatarStyle } from "@/src/components/UserAvatar";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

const PopularMemberItem: React.FC<{ member: any }> = ({ member }) => {
  const [realData, setRealData] = useState<any>(null);

  useEffect(() => {
    if (member.isRealUser && member.userId) {
      getDoc(doc(db, "users", member.userId)).then(snap => {
        if (snap.exists()) setRealData(snap.data());
      });
    }
  }, [member]);

  const displayName = member.isRealUser ? (realData?.displayName || member.name) : member.name;
  const photoURL = member.isRealUser ? realData?.photoURL : null;

  return (
    <div className="flex items-center justify-between p-3 bg-black/20 rounded-xl border border-white/5 group hover:border-orange-600/30 transition-all">
      <div className="flex items-center gap-3">
        <UserAvatar 
          user={member.isRealUser && realData ? realData : member} 
          size="md" 
          showAdminBadge={false} 
        />
        <div className="flex flex-col">
          <span className="text-sm font-bold text-white group-hover:text-orange-500 transition-colors">
            {displayName}
          </span>
          <span className="text-[10px] text-gray-500 uppercase tracking-widest font-medium">
            {member.isRealUser ? "Verified Operative" : "Featured Member"}
          </span>
        </div>
      </div>
      <Badge className="bg-orange-600/10 text-orange-500 border-orange-600/20 text-[10px] uppercase tracking-tighter">
        Popular
      </Badge>
    </div>
  );
};

export default function Profile() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [popularMembers, setPopularMembers] = useState<any[]>([]);
  const [salarySystemEnabled, setSalarySystemEnabled] = useState(false);
  const [joinedTeamsData, setJoinedTeamsData] = useState<any[]>([]);
  const [isEditingAvatar, setIsEditingAvatar] = useState(false);
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (profile?.avatarStyle?.key) {
      setSelectedStyle(profile.avatarStyle.key);
    }
    if (profile) {
      const isAdmin = profile.role === "admin" || profile.role === "owner";
      setNewUsername(profile.displayName || (isAdmin ? "ADMIN" : ""));
    }
  }, [profile]);

  useEffect(() => {
    const unsubSalaryConfig = onSnapshot(doc(db, "config", "salary_system"), (snapshot) => {
      if (snapshot.exists()) setSalarySystemEnabled(snapshot.data().enabled);
    });

    return () => unsubSalaryConfig();
  }, []);

  useEffect(() => {
    if (!profile?.joinedTeams || profile.joinedTeams.length === 0) {
      setJoinedTeamsData([]);
      return;
    }

    const unsubTeams = onSnapshot(collection(db, "teams"), (snapshot) => {
      const teams = snapshot.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(t => profile.joinedTeams.includes(t.id));
      setJoinedTeamsData(teams);
    });

    return () => unsubTeams();
  }, [profile?.joinedTeams]);

  useEffect(() => {
    if (!profile?.verified) return;

    const unsubPopular = onSnapshot(query(collection(db, "popular_people"), orderBy("createdAt", "desc")), (snap) => {
      setPopularMembers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => unsubPopular();
  }, [profile?.verified]);

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/login");
    toast.success("Logged out successfully");
  };

  const handleResetPassword = async () => {
    if (user?.email) {
      await sendPasswordResetEmail(auth, user.email);
      toast.success("Password reset email sent");
    }
  };

  const RankStars = ({ rankData }: { rankData: any }) => {
    const type = rankData?.rankColor || "green";
    const stars = rankData?.rankStars || 0;
    
    const colorClass = 
      type === "green" ? "text-green-500 fill-green-500" : 
      type === "yellow" ? "text-yellow-500 fill-yellow-500" : 
      type === "red" ? "text-red-500 fill-red-500" : "text-gray-500";

    return (
      <div className="flex gap-1">
        {[1, 2, 3].map((i) => (
          <Star key={i} className={`w-5 h-5 ${i <= stars ? colorClass : "text-zinc-800"}`} />
        ))}
      </div>
    );
  };

  const handleSaveAvatarStyle = async () => {
    if (!user || !selectedStyle) return;
    setIsSaving(true);
    try {
      const allStyles = [...USER_AVATAR_STYLES, ...ADMIN_AVATAR_STYLES];
      const style = allStyles.find(s => s.key === selectedStyle);
      
      await updateDoc(doc(db, "users", user.uid), {
        avatarStyle: style
      });
      
      toast.success("Identity style updated");
      setIsEditingAvatar(false);
    } catch (error) {
      console.error(error);
      toast.error("Failed to update identity style");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveUsername = async () => {
    if (!user || !newUsername.trim()) return;

    const trimmedUsername = newUsername.trim();
    const reservedUsernames = ["ADMIN", "OWNER", "BOSS", "LEADER"];
    const isAdmin = profile.role === "admin" || profile.role === "owner";

    if (!isAdmin && reservedUsernames.includes(trimmedUsername.toUpperCase())) {
      toast.error("This username is reserved and cannot be used.");
      return;
    }

    setIsSaving(true);
    try {
      await updateDoc(doc(db, "users", user.uid), {
        displayName: trimmedUsername
      });
      toast.success("Tactical callsign updated");
      setIsEditingUsername(false);
    } catch (error) {
      console.error(error);
      toast.error("Failed to update callsign");
    } finally {
      setIsSaving(false);
    }
  };

  if (!user || !profile) return null;

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card className="bg-zinc-900/50 border-white/10">
          <CardHeader className="text-center pb-2 relative">
            <div className="relative inline-block mx-auto mb-4 group">
              <UserAvatar user={profile} size="xl" showAdminBadge={true} showVerifiedBadge={true} />
              <button 
                onClick={() => setIsEditingAvatar(true)}
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-orange-600 flex items-center justify-center text-white border-2 border-zinc-900 opacity-0 group-hover:opacity-100 transition-all shadow-lg hover:scale-110 active:scale-95 z-10"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-center gap-2 group/title translate-x-3">
                <CardTitle className="text-3xl font-bold text-white uppercase italic tracking-tighter">
                  {(profile.role === "admin" || profile.role === "owner") && !profile.displayName ? "ADMIN" : profile.displayName}
                </CardTitle>
                <button 
                  onClick={() => {
                    const isAdmin = profile.role === "admin" || profile.role === "owner";
                    setNewUsername(profile.displayName || (isAdmin ? "ADMIN" : ""));
                    setIsEditingUsername(true);
                  }}
                  className="p-1.5 rounded-lg bg-white/5 opacity-0 group-hover/title:opacity-100 hover:bg-white/10 transition-all text-gray-500 hover:text-orange-500"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>
              <CardDescription className="text-gray-400 font-mono text-xs">{profile.email}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-8 pt-6">
            {/* Rank Section */}
            {profile.rankData && (
              <div className="space-y-4">
                <div className="p-6 bg-black/40 rounded-2xl border border-white/5 flex flex-col items-center gap-3">
                  <span className="text-xs text-gray-500 uppercase tracking-[0.2em] font-bold">Protocol Standing</span>
                  <RankStars rankData={profile.rankData} />
                  <span className={`text-lg font-bold capitalize tracking-tight ${
                    profile.rankData.rankColor === "green" ? "text-green-500" : 
                    profile.rankData.rankColor === "yellow" ? "text-yellow-500" : "text-red-500"
                  }`}>
                    {profile.rankData.rankColor} Status
                  </span>
                </div>
                
                {profile.rankData.rankReason && (
                  <div className="space-y-2">
                    <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2 px-1">
                      <Info className="w-3 h-3" />
                      Standing Reason
                    </h4>
                    <div className="p-4 bg-zinc-900/50 rounded-xl border border-white/5 text-sm text-gray-400 font-mono italic">
                      "{profile.rankData.rankReason}"
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Earnings Section */}
            {profile.joinedTeams && profile.joinedTeams.length > 0 && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-orange-600" />
                    Earnings
                  </h4>
                  
                  <div className="p-6 bg-black/40 rounded-2xl border border-white/5 flex flex-col items-center gap-3 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition-opacity">
                      <Banknote className="w-12 h-12 text-orange-600" />
                    </div>
                    
                    {salarySystemEnabled ? (
                      <>
                        <span className="text-xs text-gray-500 uppercase tracking-[0.2em] font-bold">Monthly Salary</span>
                        <div className="flex items-baseline gap-2">
                          <span className="text-orange-500 text-2xl font-bold">৳</span>
                          <span className="text-4xl font-black text-white tracking-tighter">
                            {(profile.salary || 0).toLocaleString()}
                          </span>
                        </div>
                        {profile.salaryNote && (
                          <p className="text-xs text-gray-500 font-medium italic mt-2">
                            Note: {profile.salaryNote}
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="text-center space-y-2">
                        <p className="text-sm text-gray-400 font-medium">
                          {profile.salaryNote ? (
                            <span className="text-orange-500/80">Earnings disabled: {profile.salaryNote}</span>
                          ) : (
                            "Monthly earnings are currently unavailable. Please contact admin for details."
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Joined Units Section */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                    <Shield className="w-4 h-4 text-orange-600" />
                    Assigned Units
                  </h4>
                  <div className="grid grid-cols-1 gap-3">
                    {joinedTeamsData.map((team) => (
                      <Link 
                        key={team.id} 
                        to={`/teams/${team.id}`}
                        className="p-4 bg-black/30 rounded-xl border border-white/5 flex items-center justify-between group hover:border-orange-600/30 transition-all"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg overflow-hidden border border-white/10">
                            {team.imageUrl ? (
                              <img src={team.imageUrl} alt={team.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            ) : (
                              <div className="w-full h-full bg-zinc-800 flex items-center justify-center">
                                <Shield className="w-5 h-5 text-zinc-600" />
                              </div>
                            )}
                          </div>
                          <div>
                            <h5 className="text-sm font-bold text-white group-hover:text-orange-500 transition-colors">{team.name}</h5>
                            <p className="text-[10px] text-gray-500 uppercase tracking-wider">Active Operative</p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-orange-500 transition-colors" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Rules Section */}
            {profile.isVerified && profile.rulesAcceptedText && (
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-orange-600" />
                  Accepted Rules
                </h4>
                <div className="p-4 bg-black/30 rounded-xl border border-white/5 text-sm text-gray-400 font-mono whitespace-pre-wrap leading-relaxed">
                  {profile.rulesAcceptedText}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3">
              {profile.isVerified && profile.teamId && (
                <Button 
                  variant="outline" 
                  className="w-full border-white/10 text-white hover:bg-white/5 h-12 rounded-xl gap-3"
                  onClick={() => navigate("/your-rules")}
                >
                  <ClipboardList className="w-4 h-4 text-orange-600" /> Your Rules
                </Button>
              )}
              <Button 
                variant="outline" 
                className="w-full border-white/10 text-white hover:bg-white/5 h-12 rounded-xl gap-3"
                onClick={handleResetPassword}
              >
                <Key className="w-4 h-4 text-orange-600" /> Reset Password
              </Button>
              <Button 
                variant="destructive" 
                className="w-full h-12 rounded-xl gap-3 bg-red-600/10 text-red-500 border border-red-500/20 hover:bg-red-600 hover:text-white transition-all"
                onClick={handleLogout}
              >
                <LogOut className="w-4 h-4" /> Logout
              </Button>
            </div>
          </CardContent>
        </Card>
      <Dialog open={isEditingAvatar} onOpenChange={setIsEditingAvatar}>
        <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[425px] rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-2">
            <DialogTitle className="text-xl font-black uppercase italic tracking-tighter flex items-center gap-2">
              <UserIcon className="w-5 h-5 text-orange-600" />
              Identify Customization
            </DialogTitle>
            <DialogDescription className="text-[10px] text-gray-400 uppercase tracking-widest font-mono">
              Select your tactical digital representation.
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 space-y-6">
            <div className="flex justify-center py-4 bg-black/40 rounded-2xl border border-white/5">
              <UserAvatar 
                user={{
                  ...profile,
                  avatarStyle: [...USER_AVATAR_STYLES, ...ADMIN_AVATAR_STYLES].find(s => s.key === selectedStyle)
                }} 
                size="xl" 
                showAdminBadge={true} 
                showVerifiedBadge={true}
              />
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-500 italic px-1">Standard Designators</Label>
                <div className="grid grid-cols-5 gap-3">
                  {USER_AVATAR_STYLES.map((style) => (
                    <button
                      key={style.key}
                      onClick={() => setSelectedStyle(style.key)}
                      className={`relative w-12 h-12 rounded-full border-2 transition-all flex items-center justify-center ${style.background} ${style.border} ${
                        selectedStyle === style.key ? "scale-110 border-white ring-2 ring-orange-600 ring-offset-2 ring-offset-black" : "opacity-50 hover:opacity-100"
                      }`}
                    >
                      <span className={`font-black italic text-xs ${style.color}`}>{profile.displayName?.charAt(0)}</span>
                      {selectedStyle === style.key && (
                        <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white flex items-center justify-center">
                          <Check className="w-3 h-3 text-orange-600 stroke-[4px]" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {(profile.role === "admin" || profile.role === "owner") && (
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-orange-600 italic px-1">Command Authority Assets</Label>
                  <div className="grid grid-cols-4 gap-3">
                    {ADMIN_AVATAR_STYLES.map((style) => (
                      <button
                        key={style.key}
                        onClick={() => setSelectedStyle(style.key)}
                        className={`relative w-12 h-12 rounded-full border-2 transition-all flex items-center justify-center ${style.background} ${style.border} ${
                          selectedStyle === style.key ? "scale-110 border-white ring-2 ring-orange-600 ring-offset-2 ring-offset-black shadow-[0_0_15px_rgba(234,179,8,0.4)]" : "opacity-50 hover:opacity-100"
                        }`}
                      >
                        <span className={`font-black italic text-xs ${style.color}`}>{profile.displayName?.charAt(0)}</span>
                        <div className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-zinc-950 border border-white/20 flex items-center justify-center">
                          <Shield className="w-2 h-2 text-white fill-white/20" />
                        </div>
                        {selectedStyle === style.key && (
                          <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white flex items-center justify-center z-10">
                            <Check className="w-3 h-3 text-orange-600 stroke-[4px]" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="p-6 pt-2">
            <Button 
              className="w-full h-12 bg-orange-600 hover:bg-orange-700 font-black uppercase tracking-widest rounded-xl italic transition-all disabled:opacity-50"
              onClick={handleSaveAvatarStyle}
              disabled={isSaving || !selectedStyle}
            >
              {isSaving ? "Authorizing..." : "Update Tactical Identity"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditingUsername} onOpenChange={setIsEditingUsername}>
        <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[425px] rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-2">
            <DialogTitle className="text-xl font-black uppercase italic tracking-tighter flex items-center gap-2">
              <Edit2 className="w-5 h-5 text-orange-600" />
              Update Callsign
            </DialogTitle>
            <DialogDescription className="text-[10px] text-gray-400 uppercase tracking-widest font-mono">
              Modify your tactical identifier within the network.
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 space-y-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-gray-500 italic px-1">Tactical Callsign</Label>
              <div className="relative">
                <input 
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Enter callsign..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl h-12 px-4 text-white font-black italic uppercase tracking-tighter focus:border-orange-600 focus:ring-1 focus:ring-orange-600 outline-none transition-all"
                  autoFocus
                />
              </div>
            </div>
          </div>

          <DialogFooter className="p-6 pt-2">
            <div className="grid grid-cols-2 gap-3 w-full">
              <Button 
                variant="outline"
                className="h-12 border-white/10 text-gray-500 font-black uppercase tracking-widest rounded-xl italic transition-all"
                onClick={() => setIsEditingUsername(false)}
              >
                Cancel
              </Button>
              <Button 
                className="h-12 bg-orange-600 hover:bg-orange-700 font-black uppercase tracking-widest rounded-xl italic transition-all disabled:opacity-50"
                onClick={handleSaveUsername}
                disabled={isSaving || !newUsername.trim()}
              >
                {isSaving ? "Syncing..." : "Update Identity"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </motion.div>
    </div>
  );
}
