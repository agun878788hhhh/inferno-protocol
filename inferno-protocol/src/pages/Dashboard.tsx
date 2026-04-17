import { useEffect, useState } from "react";
import { collection, query, where, onSnapshot, orderBy } from "firebase/firestore";
import { db } from "@/src/lib/firebase";
import { useAuth } from "@/src/contexts/AuthContext";
import { UserAvatar } from "@/src/components/UserAvatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock, XCircle, ListTodo, ClipboardCheck, ArrowRight, Users, Star } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const { user, profile } = useAuth();
  const [applications, setApplications] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const qTeams = query(collection(db, "teams"));
    const unsubTeams = onSnapshot(qTeams, (snapshot) => {
      const teamsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      teamsData.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setTeams(teamsData);
    }, (err) => console.error("Dashboard teams error:", err));

    const qUsers = query(collection(db, "users"), where("verified", "==", true));
    const unsubUsers = onSnapshot(qUsers, (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => console.error("Dashboard users error:", err));

    const qApps = query(
      collection(db, "applications"),
      where("userId", "==", user.uid)
    );

    const qTasks = query(
      collection(db, "tasks"),
      where("assignedTo", "==", user.uid)
    );

    const unsubApps = onSnapshot(qApps, (snapshot) => {
      const apps = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Sort client-side to avoid index requirement
      apps.sort((a: any, b: any) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime());
      setApplications(apps);
    }, (err) => console.error("Dashboard apps error:", err));

    const unsubTasks = onSnapshot(qTasks, (snapshot) => {
      const tks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Sort client-side side to avoid index requirement
      tks.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setTasks(tks);
      setLoading(false);
    }, (err) => {
      console.error("Dashboard tasks error:", err);
      setLoading(false);
    });

    return () => {
      unsubTeams();
      unsubUsers();
      unsubApps();
      unsubTasks();
    };
  }, [user]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "verified":
        return <Badge className="bg-green-600/20 text-green-500 border-green-600/20">Verified</Badge>;
      case "pending":
        return <Badge className="bg-orange-600/20 text-orange-500 border-orange-600/20">Pending</Badge>;
      case "rejected":
        return <Badge className="bg-red-600/20 text-red-500 border-red-600/20">Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getTaskStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case "in-progress":
        return <Clock className="w-5 h-5 text-orange-500" />;
      default:
        return <ListTodo className="w-5 h-5 text-gray-500" />;
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  const joinedTeams = teams.filter(team => 
    profile?.joinedTeams?.includes(team.id)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-12 flex flex-col md:flex-row md:items-center gap-6">
        <UserAvatar user={profile || user} size="xl" showVerifiedBadge={true} />
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-white mb-2">My Teams</h1>
          <p className="text-gray-400">Manage your active protocol assignments.</p>
        </div>
      </div>

      {/* Team Cards Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
        {joinedTeams.map((team, i) => (
          <motion.div
            key={team.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: i * 0.1 }}
          >
            <Card className="bg-zinc-900/50 border-white/10 hover:border-orange-600/50 transition-all group h-full flex flex-col overflow-hidden">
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
                <CardTitle className="text-xl font-bold text-white group-hover:text-orange-500 transition-colors">
                  {team.name}
                </CardTitle>
                <CardDescription className="text-gray-400 line-clamp-2">
                  {team.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Content removed as requested */}
              </CardContent>
              <div className="mt-auto p-6 pt-0">
                <Button variant="outline" className="w-full border-white/10 text-white hover:bg-white/5 gap-2">
                  Team Dashboard <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          </motion.div>
        ))}
        {joinedTeams.length === 0 && (
          <div className="col-span-full text-center py-20 bg-zinc-900/30 rounded-3xl border border-dashed border-white/10">
            <Users className="w-12 h-12 text-zinc-800 mx-auto mb-4" />
            <p className="text-gray-500">You haven't joined any teams yet.</p>
            <Button 
              render={<Link to="/" />} 
              nativeButton={false}
              variant="link" 
              className="text-orange-500 mt-2"
            >
              Browse available teams
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
