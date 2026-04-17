import { useAuth } from "@/src/contexts/AuthContext";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion } from "motion/react";
import { ArrowLeft, Shield, ClipboardCheck, Calendar, LogOut, AlertTriangle, Globe } from "lucide-react";
import { useEffect, useState } from "react";
import { doc, getDoc, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/src/lib/firebase";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const translations = {
  en: {
    acceptedProtocol: "Accepted Protocol Rules",
    acceptedProtocolDesc: "The rules you agreed to when joining this unit.",
    acceptedMember: "Accepted Member Rules",
    acceptedMemberDesc: "Personalized rules assigned to you by the administrator.",
    noRules: "No record of accepted rules found.",
    noMemberRules: "No additional member rules were assigned."
  },
  bn: {
    acceptedProtocol: "গৃহীত প্রোটোকল নিয়ম",
    acceptedProtocolDesc: "এই ইউনিটে যোগদানের সময় আপনি যে নিয়মগুলিতে সম্মত হয়েছেন।",
    acceptedMember: "গৃহীত সদস্য নিয়ম",
    acceptedMemberDesc: "প্রশাসক দ্বারা আপনাকে নির্ধারিত ব্যক্তিগতকৃত নিয়ম।",
    noRules: "গৃহীত নিয়মের কোনো রেকর্ড পাওয়া যায়নি।",
    noMemberRules: "কোন অতিরিক্ত সদস্য নিয়ম বরাদ্দ করা হয়নি।"
  },
  hi: {
    acceptedProtocol: "स्वीकृत प्रोटोकॉल नियम",
    acceptedProtocolDesc: "वे नियम जिनसे आप इस इकाई में शामिल होते समय सहमत हुए थे।",
    acceptedMember: "स्वीकृत सदस्य नियम",
    acceptedMemberDesc: "प्रशासक द्वारा आपको आवंटित व्यक्तिगत नियम।",
    noRules: "स्वीकृत नियमों का कोई रिकॉर्ड नहीं मिला।",
    noMemberRules: "कोई अतिरिक्त सदस्य नियम आवंटित नहीं किए गए थे।"
  }
};

export default function TeamDetails() {
  const { teamId } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [team, setTeam] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [leaveReason, setLeaveReason] = useState("");
  const [isLeaving, setIsLeaving] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [language, setLanguage] = useState<'en' | 'bn' | 'hi'>('en');

  const t = translations[language];

  useEffect(() => {
    const fetchTeam = async () => {
      if (!teamId) return;
      try {
        const docRef = doc(db, "teams", teamId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setTeam({ id: docSnap.id, ...docSnap.data() });
        }
      } catch (e) {
        console.error("Error fetching team:", e);
      } finally {
        setLoading(false);
      }
    };
    fetchTeam();
  }, [teamId]);

  const isJoined = profile?.joinedTeams?.includes(teamId);

  const handleLeaveRequest = async () => {
    if (!leaveReason.trim()) {
      toast.error("Please provide a reason for leaving.");
      return;
    }

    setIsLeaving(true);
    try {
      await addDoc(collection(db, "notifications"), {
        userId: profile.uid,
        userName: profile.displayName,
        userEmail: profile.email,
        teamId: team.id,
        teamName: team.name,
        reason: leaveReason,
        status: "pending",
        type: "leave_request",
        createdAt: serverTimestamp()
      });
      console.log("Leave request saved to notifications collection");
      toast.success("Your leave request has been sent to admin for approval");
      setShowLeaveModal(false);
      setLeaveReason("");
    } catch (error) {
      console.error("Error sending leave request:", error);
      toast.error("Failed to send leave request. Please try again.");
    } finally {
      setIsLeaving(false);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  if (!team || !isJoined) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-white mb-4">Team not found or access denied</h1>
        <Button onClick={() => navigate("/teams")} variant="outline">Back to Teams</Button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <Button 
        variant="ghost" 
        onClick={() => navigate("/teams")} 
        className="mb-8 text-gray-400 hover:text-white gap-2"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Teams
      </Button>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-8"
      >
        {/* Banner Section */}
        <div className="relative h-[300px] rounded-3xl overflow-hidden border border-white/10">
          {team.imageUrl ? (
            <img 
              src={team.imageUrl} 
              alt={team.name} 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full bg-zinc-900 flex items-center justify-center">
              <Shield className="w-24 h-24 text-zinc-800" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
          <div className="absolute bottom-8 left-8">
            <h1 className="text-5xl font-black tracking-tighter text-white mb-2">{team.name}</h1>
            <div className="flex items-center gap-4">
              <Badge className="bg-orange-600 text-white border-none px-3 py-1">Active Member</Badge>
            </div>
          </div>
        </div>

        {/* Rules Section */}
        <div className="flex justify-end mb-4">
          <div className="flex items-center gap-2 bg-zinc-900/50 p-1 rounded-lg border border-white/10">
            <Globe className="w-4 h-4 text-gray-500 ml-2" />
            <select 
              value={language} 
              onChange={(e) => setLanguage(e.target.value as any)}
              className="bg-transparent text-xs text-white outline-none border-none pr-2 cursor-pointer"
            >
              <option value="en" className="bg-zinc-900">English</option>
              <option value="bn" className="bg-zinc-900">Bangla</option>
              <option value="hi" className="bg-zinc-900">Hindi</option>
            </select>
          </div>
        </div>

        {profile?.isVerified && (
          <div className="grid grid-cols-1 gap-8">
            <Card className="bg-zinc-900/50 border-white/10 overflow-hidden">
              <CardHeader className="border-b border-white/5 bg-white/[0.02]">
                <CardTitle className="text-2xl flex items-center gap-3">
                  <ClipboardCheck className="w-6 h-6 text-orange-600" />
                  {t.acceptedProtocol}
                </CardTitle>
                <CardDescription>{t.acceptedProtocolDesc}</CardDescription>
              </CardHeader>
              <CardContent className="p-8">
                <div className="prose prose-invert max-w-none">
                  <div className="whitespace-pre-wrap text-gray-300 leading-relaxed font-mono text-sm bg-black/30 p-6 rounded-2xl border border-white/5">
                    {profile?.rulesAcceptedText || t.noRules}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-white/10 overflow-hidden">
              <CardHeader className="border-b border-white/5 bg-white/[0.02]">
                <CardTitle className="text-2xl flex items-center gap-3">
                  <Shield className="w-6 h-6 text-orange-600" />
                  {t.acceptedMember}
                </CardTitle>
                <CardDescription>{t.acceptedMemberDesc}</CardDescription>
              </CardHeader>
              <CardContent className="p-8">
                <div className="prose prose-invert max-w-none">
                  <div className="whitespace-pre-wrap text-gray-300 leading-relaxed font-mono text-sm bg-black/30 p-6 rounded-2xl border border-white/5">
                    {profile?.memberRulesAcceptedText || t.noMemberRules}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-center gap-4 pt-8">
          <Button 
            onClick={() => navigate("/tasks")} 
            className="bg-white text-black hover:bg-gray-200 px-8 h-12 rounded-xl font-bold flex-1 sm:flex-none"
          >
            Go to Team Tasks
          </Button>

          <Dialog open={showLeaveModal} onOpenChange={setShowLeaveModal}>
            <DialogTrigger render={
              <Button 
                variant="outline"
                className="border-red-500/50 text-red-500 hover:bg-red-500/10 px-8 h-12 rounded-xl font-bold flex-1 sm:flex-none gap-2"
              >
                <LogOut className="w-4 h-4" /> Request to Leave Team
              </Button>
            } />
            <DialogContent className="bg-zinc-950 border-white/10 text-white">
              <DialogHeader>
                <DialogTitle className="text-red-500 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5" /> Request to Leave {team.name}
                </DialogTitle>
                <DialogDescription className="text-gray-400">
                  Your request will be sent to the administration for review.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="reason" className="text-sm font-medium text-gray-300">
                    Reason for leaving (Required)
                  </Label>
                  <textarea
                    id="reason"
                    className="w-full min-h-[120px] bg-black/50 border border-white/10 rounded-xl p-4 text-white text-sm focus:border-orange-600/50 outline-none transition-all resize-none"
                    placeholder="Please explain why you wish to leave this unit..."
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    required
                  />
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button 
                  variant="ghost" 
                  onClick={() => setShowLeaveModal(false)}
                  disabled={isLeaving}
                >
                  Cancel
                </Button>
                <Button 
                  className="bg-red-600 hover:bg-red-700 text-white font-bold"
                  onClick={handleLeaveRequest}
                  disabled={isLeaving}
                >
                  {isLeaving ? "Sending..." : "Confirm Request"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </motion.div>
    </div>
  );
}
