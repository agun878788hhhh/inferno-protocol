import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/src/lib/firebase";
import { useAuth } from "@/src/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Globe, Info } from "lucide-react";
import { motion } from "motion/react";

const translations = {
  en: {
    title: "Your Rules",
    description: "Personalized rules assigned to you by the administration.",
    noRules: "No rules assigned yet.",
    standing: "Protocol Standing"
  },
  bn: {
    title: "আপনার নিয়ম",
    description: "প্রশাসক দ্বারা আপনাকে নির্ধারিত ব্যক্তিগতকৃত নিয়ম।",
    noRules: "এখনও কোন নিয়ম বরাদ্দ করা হয়নি।",
    standing: "প্রোটোকল স্থিতি"
  },
  hi: {
    title: "आपके नियम",
    description: "प्रशासक द्वारा आपको आवंटित व्यक्तिगत नियम।",
    noRules: "अभी तक कोई नियम आवंटित नहीं किया गया है।",
    standing: "प्रोटोकॉल स्थिति"
  }
};

export default function YourRules() {
  const { user } = useAuth();
  const [ruleData, setRuleData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<'en' | 'bn' | 'hi'>('en');

  const t = translations[language];

  useEffect(() => {
    if (!user) return;

    const unsub = onSnapshot(doc(db, "member_rules", user.uid), (snapshot) => {
      if (snapshot.exists()) {
        setRuleData(snapshot.data());
      } else {
        setRuleData(null);
      }
      setLoading(false);
    }, (err) => {
      console.error("Error fetching member rules:", err);
      setLoading(false);
    });

    return () => unsub();
  }, [user]);

  if (loading) return <div className="min-h-screen flex items-center justify-center text-white">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-white mb-2 flex items-center gap-3">
              <Shield className="w-8 h-8 text-orange-600" />
              {t.title}
            </h1>
            <p className="text-gray-400">{t.description}</p>
          </div>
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

        <Card className="bg-zinc-900/50 border-white/10 overflow-hidden">
          <CardHeader className="border-b border-white/5 bg-white/[0.02]">
            <CardTitle className="text-xl flex items-center gap-2">
              <Info className="w-5 h-5 text-orange-600" />
              {t.standing}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-8">
            <div className="prose prose-invert max-w-none">
              <div className="relative whitespace-pre-wrap text-gray-300 leading-relaxed font-mono text-sm bg-black/30 p-8 rounded-2xl border border-white/5 min-h-[200px]">
                {language === 'en' 
                  ? (ruleData?.english || t.noRules) 
                  : language === 'bn' 
                    ? (ruleData?.bangla || t.noRules)
                    : (ruleData?.hindi || t.noRules)
                }
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
