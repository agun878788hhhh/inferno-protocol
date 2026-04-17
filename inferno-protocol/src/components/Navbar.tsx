import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/src/contexts/AuthContext";
import { auth } from "@/src/lib/firebase";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Shield, User, LogOut, LayoutDashboard, Home, Bell, Users, ListTodo, Star, Info, Clock, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { collection, query, where, onSnapshot, doc } from "firebase/firestore";
import { db } from "@/src/lib/firebase";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/src/components/UserAvatar";

export function Navbar() {
  const { user, profile, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [pendingCount, setPendingCount] = useState(0);
  const [showRankDialog, setShowRankDialog] = useState(false);

  const rankColor = profile?.rankData?.rankColor;
  const hasCriticalRank = rankColor === "red" || rankColor === "yellow";

  useEffect(() => {
    if (user && isAdmin) {
      const q = query(collection(db, "applications"), where("status", "==", "pending"));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        setPendingCount(snapshot.size);
      }, (err) => console.error("Pending applications error:", err));
      return () => unsubscribe();
    }
  }, [user, isAdmin]);

  const handleLogout = async () => {
    await auth.signOut();
    navigate("/");
  };

  return (
    <>
    <nav className="border-b border-white/10 bg-black/50 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white">
                INFERNO <span className="text-orange-600">PROTOCOL</span>
              </span>
            </Link>
            
            <div className="hidden md:flex items-center gap-6">
              <Link to="/" className="text-sm font-medium text-gray-400 hover:text-white transition-colors">
                Home
              </Link>
              {user && (
                <Link to="/dashboard" className="text-sm font-medium text-gray-400 hover:text-white transition-colors">
                  Dashboard
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {user && (
              <div className="flex items-center gap-2">
                {/* User Rank Notification Button (Visible for RED) */}
                {rankColor === "red" && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="text-red-500 hover:text-red-400 hover:bg-red-500/10 animate-pulse hidden sm:flex"
                    onClick={() => setShowRankDialog(true)}
                  >
                    <Bell className="h-5 w-5" />
                    <span className="absolute top-2 right-2 bg-red-600 w-2 h-2 rounded-full" />
                  </Button>
                )}

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-gray-400 hover:text-white hover:bg-white/5"
                        onClick={() => navigate("/admin")}
                      >
                        <Bell className="h-5 w-5" />
                        {pendingCount > 0 && (
                          <span className="absolute -top-1 -right-1 bg-orange-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                            {pendingCount}
                          </span>
                        )}
                      </Button>
                    </div>
                    <Button 
                      render={<Link to="/admin" />} 
                      nativeButton={false}
                      variant="outline" 
                      className="hidden sm:flex border-orange-600/50 text-orange-500 hover:bg-orange-600/10 hover:text-orange-400"
                    >
                      <LayoutDashboard className="mr-2 h-4 w-4" />
                      Admin Dashboard
                    </Button>
                  </div>
                )}
              </div>
            )}
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger className="relative h-10 w-10 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2 focus-visible:ring-offset-black">
                  <UserAvatar user={profile || user} size="md" showAdminBadge={true} showVerifiedBadge={true} />
                  
                  {/* Status Risk Alert Indicator */}
                  {hasCriticalRank && (
                    <div 
                      className={`absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-black z-20 ${
                        rankColor === 'red' ? 'bg-red-600 animate-pulse shadow-[0_0_8px_rgba(220,38,38,0.8)]' : 'bg-yellow-500'
                      }`}
                    />
                  )}
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 bg-zinc-950 border-white/10 text-white" align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">{profile?.displayName || user.displayName}</p>
                        <p className="text-xs leading-none text-gray-400">{user.email}</p>
                      </div>
                    </DropdownMenuLabel>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator className="bg-white/10" />
                  <DropdownMenuGroup>
                    <DropdownMenuItem className="focus:bg-white/5 cursor-pointer" onClick={() => navigate("/profile")}>
                      <User className="mr-2 h-4 w-4" />
                      <span>Profile Settings</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="focus:bg-white/5 cursor-pointer" onClick={() => navigate("/teams")}>
                      <Users className="mr-2 h-4 w-4" />
                      <span>Teams</span>
                    </DropdownMenuItem>
                    {profile?.joinedTeams?.length > 0 && (
                      <DropdownMenuItem className="focus:bg-white/5 cursor-pointer" onClick={() => navigate("/tasks")}>
                        <ListTodo className="mr-2 h-4 w-4" />
                        <span>Tasks</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem className="focus:bg-white/5 cursor-pointer" onClick={() => navigate("/popular-members")}>
                      <Star className="mr-2 h-4 w-4" />
                      <span>Popular Members</span>
                    </DropdownMenuItem>
                    {profile?.isVerified === true && profile?.teamId && (
                      <DropdownMenuItem className="focus:bg-white/5 cursor-pointer" onClick={() => navigate("/your-rules")}>
                        <ClipboardList className="mr-2 h-4 w-4" />
                        <span>Your Rules</span>
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator className="bg-white/10" />
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={handleLogout} className="focus:bg-white/5 cursor-pointer text-red-400">
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>Log out</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-2">
                <Button 
                  variant="ghost" 
                  render={<Link to="/login" />} 
                  nativeButton={false}
                  className="text-gray-400 hover:text-white hover:bg-white/5"
                >
                  Login
                </Button>
                <Button 
                  render={<Link to="/signup" />} 
                  nativeButton={false}
                  className="bg-orange-600 hover:bg-orange-700 text-white"
                >
                  Get Started
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
    
    {/* Rank Notification Dialog */}
    <Dialog open={showRankDialog} onOpenChange={setShowRankDialog}>
      <DialogContent className="bg-zinc-950 border-white/10 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2 text-red-500">
            <Shield className="w-6 h-6" />
            Protocol Violation
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            A critical rank has been assigned to your profile by the administration.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          <div className={`p-6 rounded-2xl border flex flex-col items-center gap-4 ${
            rankColor === 'red' ? 'bg-red-500/10 border-red-500/20' : 'bg-yellow-500/10 border-yellow-500/20'
          }`}>
            <div className="flex gap-1">
              {[1, 2, 3].map(s => (
                <Star key={s} className={`w-8 h-8 ${s <= (profile?.rankData?.rankStars || 0) 
                  ? (rankColor === 'red' ? "text-red-500 fill-red-500" : "text-yellow-500 fill-yellow-500") 
                  : "text-zinc-800"}`} />
              ))}
            </div>
            <Badge className={`${rankColor === 'red' ? 'bg-red-600' : 'bg-yellow-600'} text-white border-none px-4 py-1 text-sm font-bold uppercase tracking-widest`}>
              {rankColor === 'red' ? 'Critical Status' : 'Warning Status'}
            </Badge>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
              <Info className="w-4 h-4" />
              Admin Reason
            </h4>
            <div className="p-4 bg-black/30 rounded-xl border border-white/5 text-sm text-gray-300 font-mono leading-relaxed">
              {profile?.rankData?.rankReason || "No reason provided."}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            <Clock className="w-3 h-3" />
            Assigned At: {profile?.rankData?.rankUpdatedTimestamp ? new Date(profile.rankData.rankUpdatedTimestamp).toLocaleString() : "Unknown"}
          </div>
        </div>
        
        <Button 
          className="w-full bg-zinc-900 hover:bg-zinc-800 text-white border border-white/10"
          onClick={() => setShowRankDialog(false)}
        >
          Acknowledge Protocol
        </Button>
      </DialogContent>
    </Dialog>
    </>
  );
}
