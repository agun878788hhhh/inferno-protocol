import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/src/lib/firebase";
import { useAuth } from "@/src/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Users, ArrowRight, ShieldCheck, Star } from "lucide-react";

interface Team {
  id: string;
  name: string;
  description: string;
  imageUrl?: string;
  createdAt?: string;
}

export default function Home() {
  const { user, profile } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const qTeams = query(collection(db, "teams"));
    const unsubTeams = onSnapshot(qTeams, (snapshot) => {
      const teamsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Team[];
      // Sort client-side
      teamsData.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
      setTeams(teamsData);
      setLoading(false);
    }, (err) => {
      console.error("Teams listener error:", err);
      setLoading(false);
    });

    return () => unsubTeams();
  }, []);

  return (
    <div className="relative min-h-screen">
      {/* Hero Section */}
      <div className="relative py-10 overflow-hidden flex flex-col justify-start">
        <div className="absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(234,88,12,0.15),transparent_50%)]" />
        </div>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-[36px] font-extrabold tracking-tight text-white mb-2 leading-[1.2] uppercase">
              INFERNO <span className="text-orange-600">PROTOCOL</span>
            </h1>
            <p className="text-[14px] text-gray-400 opacity-80 max-w-xl mx-auto mb-2">
              Team Management & Verification System. Secure your squad, verify your identity, and dominate the field.
            </p>
          </motion.div>
        </div>
      </div>

      {/* Teams Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 mt-5">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Users className="w-6 h-6 text-orange-600" />
            <h2 className="text-3xl font-bold tracking-tight">Active Teams</h2>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 bg-zinc-900/50 rounded-2xl animate-pulse border border-white/5" />
            ))}
          </div>
        ) : teams.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {teams.map((team, index) => (
              <motion.div
                key={team.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
              >
                <Card className="bg-zinc-900/50 border-white/10 overflow-hidden hover:border-orange-600/50 transition-all group h-full flex flex-col">
                  <div className="aspect-video w-full overflow-hidden bg-zinc-800 relative">
                    {team.imageUrl ? (
                      <img 
                        src={team.imageUrl} 
                        alt={team.name} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-700">
                        <Users className="w-12 h-12" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  </div>
                  <CardHeader>
                    <CardTitle className="text-2xl text-white">{team.name}</CardTitle>
                    <CardDescription className="text-gray-400 line-clamp-2">
                      {team.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Content removed as requested */}
                  </CardContent>
                  <CardFooter className="mt-auto">
                    {user && profile?.joinedTeams?.includes(team.id) ? (
                      <div className="w-full text-center py-3 px-4 bg-orange-600/10 border border-orange-600/20 rounded-xl text-orange-500 text-sm font-bold">
                        You are already a member of this team
                      </div>
                    ) : (
                      <Button 
                        render={<Link to={user ? `/apply/${team.id}` : "/login"} />} 
                        nativeButton={false}
                        className="w-full bg-orange-600 hover:bg-orange-700 text-white gap-2"
                      >
                        Apply to Join <ArrowRight className="w-4 h-4" />
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-zinc-900/30 rounded-3xl border border-dashed border-white/10">
            <ShieldCheck className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-gray-400">No teams available at the moment.</h3>
            <p className="text-gray-500 mt-2">Check back later for new opportunities.</p>
          </div>
        )}
      </div>
    </div>
  );
}
