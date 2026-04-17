import { useAuth } from "@/src/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Users, ArrowRight, Shield, ClipboardList, Info, Globe } from "lucide-react";
import { useEffect, useState } from "react";
import { collection, query, where, onSnapshot, doc, getDoc, orderBy } from "firebase/firestore";
import { db } from "@/src/lib/firebase";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

const translations = {
  en: {
    unitProtocols: "Unit Protocols",
    reviewRules: "Review your accepted rules and the latest unit protocols.",
    rulesAccepted: "Rules You Accepted",
    memberRules: "Member Rules",
    latestUpdates: "Latest Protocol Updates",
    noRules: "No record of accepted rules found.",
    noMemberRules: "No additional member rules assigned."
  },
  bn: {
    unitProtocols: "ইউনিট প্রোটোকল",
    reviewRules: "আপনার গৃহীত নিয়ম এবং সর্বশেষ ইউনিট প্রোটোকল পর্যালোচনা করুন।",
    rulesAccepted: "আপনার গৃহীত নিয়ম",
    memberRules: "সদস্য নিয়ম",
    latestUpdates: "সর্বশেষ প্রোটোকল আপডেট",
    noRules: "গৃহীত নিয়মের কোনো রেকর্ড পাওয়া যায়নি।",
    noMemberRules: "কোন অতিরিক্ত সদস্য নিয়ম বরাদ্দ করা হয়নি।"
  },
  hi: {
    unitProtocols: "इकाई प्रोटोकॉल",
    reviewRules: "अपने स्वीकृत नियमों और नवीनतम इकाई प्रोटोकॉल की समीक्षा करें।",
    rulesAccepted: "आपके द्वारा स्वीकृत नियम",
    memberRules: "सदस्य नियम",
    latestUpdates: "नवीनतम प्रोटोकॉल अपडेट",
    noRules: "स्वीकृत नियमों का कोई रिकॉर्ड नहीं मिला।",
    noMemberRules: "कोई अतिरिक्त सदस्य नियम आवंटित नहीं किए गए।"
  }
};

export default function Teams() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [teamsData, setTeamsData] = useState<any[]>([]);
  const [latestRules, setLatestRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<'en' | 'bn' | 'hi'>('en');

  const t = translations[language];

  const joinedTeamIds = profile?.joinedTeams || [];

  useEffect(() => {
    if (joinedTeamIds.length === 0) {
      setLoading(false);
      return;
    }

    const unsubTeams = onSnapshot(collection(db, "teams"), (snap) => {
      const allTeams = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const filtered = allTeams.filter(t => joinedTeamIds.includes(t.id));
      setTeamsData(filtered);
      setLoading(false);
    }, (err) => {
      console.error("Teams listener error:", err);
      setLoading(false);
    });

    // Fetch latest rules
    const unsubRules = onSnapshot(query(collection(db, "rules"), orderBy("order", "asc")), (snap) => {
      setLatestRules(snap.docs.map(d => d.data()));
    }, (err) => console.error("Rules listener error:", err));

    return () => {
      unsubTeams();
      unsubRules();
    };
  }, [joinedTeamIds]);

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <div className="mb-12">
        <h1 className="text-4xl font-bold tracking-tight text-white mb-2 flex items-center gap-3">
          <Users className="w-8 h-8 text-orange-600" />
          My Teams
        </h1>
        <p className="text-gray-400">All protocol units you are currently assigned to.</p>
      </div>

      {teamsData.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teamsData.map((team: any, i: number) => (
            <motion.div
              key={team.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <Card 
                className="bg-zinc-900/50 border-white/10 overflow-hidden group hover:border-orange-600/50 transition-all"
              >
                <div className="aspect-video w-full overflow-hidden relative">
                  {team.imageUrl ? (
                    <img 
                      src={team.imageUrl} 
                      alt={team.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full bg-zinc-800 flex items-center justify-center">
                      <Shield className="w-12 h-12 text-zinc-700" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                </div>
                <CardHeader>
                  <CardTitle className="text-xl group-hover:text-orange-500 transition-colors">{team.name}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {team.description || "Active protocol unit."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Dialog>
                    <DialogTrigger render={<Button variant="outline" className="w-full border-white/10 text-white hover:bg-white/5 gap-2" />}>
                        <ClipboardList className="w-4 h-4 text-orange-600" />
                        View Rules
                    </DialogTrigger>
                    <DialogContent className="bg-zinc-950 border-white/10 text-white max-w-2xl">
                      <DialogHeader className="flex flex-row items-center justify-between">
                        <div>
                          <DialogTitle className="text-2xl flex items-center gap-2">
                            <Shield className="w-6 h-6 text-orange-600" />
                            {t.unitProtocols}: {team.name}
                          </DialogTitle>
                          <DialogDescription>{t.reviewRules}</DialogDescription>
                        </div>
                        <div className="flex items-center gap-2 bg-zinc-900/50 p-1 rounded-lg border border-white/10 h-fit mt-2">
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
                      </DialogHeader>
                      <ScrollArea className="max-h-[60vh] pr-4">
                        <div className="space-y-6 py-4">
                          {/* Accepted Rules */}
                          <div className="space-y-3">
                            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                              <Info className="w-4 h-4" />
                              {t.rulesAccepted}
                            </h4>
                            <div className="p-4 bg-orange-600/5 rounded-xl border border-orange-600/20 text-sm text-gray-300 font-mono whitespace-pre-wrap">
                              {profile?.rulesAcceptedText || t.noRules}
                            </div>
                          </div>

                          {/* Member Rules */}
                          <div className="space-y-3">
                            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                              <Shield className="w-4 h-4" />
                              {t.memberRules}
                            </h4>
                            <div className="p-4 bg-orange-600/5 rounded-xl border border-orange-600/20 text-sm text-gray-300 font-mono whitespace-pre-wrap">
                              {profile?.memberRulesAcceptedText || t.noMemberRules}
                            </div>
                          </div>

                          {/* Latest Rules */}
                          <div className="space-y-3">
                            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
                              <ClipboardList className="w-4 h-4" />
                              {t.latestUpdates}
                            </h4>
                            <div className="space-y-2">
                              {latestRules.map((rule, idx) => (
                                <div key={idx} className="p-4 bg-black/30 rounded-xl border border-white/5 text-sm text-gray-400">
                                  {rule.content}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </ScrollArea>
                    </DialogContent>
                  </Dialog>
                  <Button 
                    variant="ghost" 
                    className="w-full justify-between text-orange-500 hover:text-orange-400 hover:bg-orange-600/10 group/btn"
                    onClick={() => navigate(`/teams/${team.id}`)}
                  >
                    Unit Details
                    <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="text-center py-24 bg-zinc-900/30 rounded-3xl border border-dashed border-white/10">
          <Users className="w-16 h-16 text-zinc-800 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">No Teams Joined</h2>
          <p className="text-gray-500 mb-8 max-w-md mx-auto">
            You haven't joined any teams yet. Apply to a team from the dashboard to get started.
          </p>
          <Button onClick={() => navigate("/dashboard")} className="bg-orange-600 hover:bg-orange-700">
            Browse Teams
          </Button>
        </div>
      )}
    </div>
  );
}
