import { useState, useEffect } from "react";
import { useAuth } from "@/src/contexts/AuthContext";
import { UserAvatar } from "@/src/components/UserAvatar";
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc } from "firebase/firestore";
import { db } from "@/src/lib/firebase";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { motion, AnimatePresence } from "motion/react";
import { ListTodo, CheckCircle2, Clock, AlertCircle, ChevronRight, Shield } from "lucide-react";
import { toast } from "sonner";

export default function Tasks() {
  const { user, profile } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [teamsData, setTeamsData] = useState<any[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const joinedTeamIds = profile?.joinedTeams || [];

  useEffect(() => {
    if (joinedTeamIds.length > 0) {
      // Fetch team details for joined IDs
      const unsubTeams = onSnapshot(collection(db, "teams"), (snap) => {
        const allTeams = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        const filtered = allTeams.filter(t => joinedTeamIds.includes(t.id));
        setTeamsData(filtered);
        if (filtered.length > 0 && !selectedTeamId) {
          setSelectedTeamId(filtered[0].id);
        }
      }, (err) => console.error("Tasks teams error:", err));
      return () => unsubTeams();
    }
  }, [joinedTeamIds]);

  useEffect(() => {
    if (!user || !selectedTeamId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, "tasks"),
      where("teamId", "==", selectedTeamId),
      where("assignedTo", "==", user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const tasksData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Sort by status (todo first) then by date
      tasksData.sort((a: any, b: any) => {
        if (a.status === b.status) {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        return a.status === "todo" ? -1 : 1;
      });
      setTasks(tasksData);
      setLoading(false);
    }, (err) => {
      console.error("Tasks listener error:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, selectedTeamId]);

  const handleToggleStatus = async (taskId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === "completed" ? "todo" : "completed";
      await updateDoc(doc(db, "tasks", taskId), { status: newStatus });
      toast.success(`Task marked as ${newStatus}`);
    } catch (e: any) {
      toast.error("Failed to update task: " + e.message);
    }
  };

  if (joinedTeamIds.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center">
        <AlertCircle className="w-16 h-16 text-zinc-800 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-white mb-2">No Tasks Available</h1>
        <p className="text-gray-500">You must be a verified member of a team to view tasks.</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <div className="mb-12 flex flex-col md:flex-row md:items-center gap-6">
        <UserAvatar user={profile || user} size="xl" showVerifiedBadge={true} />
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-white mb-2 flex items-center gap-3">
            <ListTodo className="w-8 h-8 text-orange-600" />
            Protocol Objectives
          </h1>
          <p className="text-gray-400">Complete assigned tasks to maintain your unit's operational status.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left Panel: Teams List */}
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-xs font-bold text-gray-500 uppercase tracking-widest px-2">Your Units</h2>
          <div className="space-y-2">
            {teamsData.map((team: any) => (
              <button
                key={team.id}
                onClick={() => setSelectedTeamId(team.id)}
                className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group ${
                  selectedTeamId === team.id 
                    ? "bg-orange-600 border-orange-500 text-white shadow-lg shadow-orange-600/20" 
                    : "bg-zinc-900/50 border-white/5 text-gray-400 hover:bg-white/5 hover:border-white/10"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    selectedTeamId === team.id ? "bg-white/20" : "bg-zinc-800"
                  }`}>
                    <Shield className="w-4 h-4" />
                  </div>
                  <span className="font-bold truncate">{team.name}</span>
                </div>
                <ChevronRight className={`w-4 h-4 transition-transform ${
                  selectedTeamId === team.id ? "translate-x-0" : "-translate-x-2 opacity-0 group-hover:opacity-100 group-hover:translate-x-0"
                }`} />
              </button>
            ))}
          </div>
        </div>

        {/* Right Panel: Tasks List */}
        <div className="lg:col-span-3">
          <Card className="bg-zinc-900/50 border-white/10 h-[700px] flex flex-col">
            <CardHeader className="border-b border-white/5">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl">
                    {teamsData.find((t: any) => t.id === selectedTeamId)?.name} Tasks
                  </CardTitle>
                  <CardDescription>
                    {tasks.filter(t => t.status === "todo").length} pending objectives
                  </CardDescription>
                </div>
                <Badge variant="outline" className="bg-orange-600/10 text-orange-500 border-orange-500/20">
                  Unit ID: {selectedTeamId?.slice(0, 8)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0">
              <ScrollArea className="h-full p-6">
                <AnimatePresence mode="popLayout">
                  {loading ? (
                    <div className="space-y-4">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="h-24 bg-white/5 rounded-2xl animate-pulse" />
                      ))}
                    </div>
                  ) : tasks.length > 0 ? (
                    <div className="space-y-4">
                      {tasks.map((task) => (
                        <motion.div
                          key={task.id}
                          layout
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className={`p-5 rounded-2xl border transition-all flex items-center justify-between group ${
                            task.status === "completed" 
                              ? "bg-green-600/5 border-green-500/10 opacity-60" 
                              : "bg-black/40 border-white/5 hover:border-white/10"
                          }`}
                        >
                          <div className="flex gap-4 items-start">
                            <button 
                              onClick={() => handleToggleStatus(task.id, task.status)}
                              className={`mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                                task.status === "completed"
                                  ? "bg-green-500 border-green-500 text-white"
                                  : "border-zinc-700 hover:border-orange-600"
                              }`}
                            >
                              {task.status === "completed" && <CheckCircle2 className="w-4 h-4" />}
                            </button>
                            <div>
                              <h3 className={`font-bold transition-all ${
                                task.status === "completed" ? "text-gray-500 line-through" : "text-white"
                              }`}>
                                {task.title}
                              </h3>
                              <p className="text-sm text-gray-400 mt-1">{task.description}</p>
                              <div className="flex items-center gap-4 mt-3">
                                {task.deadline && (
                                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-orange-500 font-bold">
                                    <Clock className="w-3 h-3" />
                                    Deadline: {task.deadline}
                                  </div>
                                )}
                                <Badge variant="outline" className={`text-[10px] uppercase tracking-widest border-none px-0 ${
                                  task.status === "completed" ? "text-green-500" : "text-gray-500"
                                }`}>
                                  {task.status}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-32">
                      <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/5">
                        <ListTodo className="w-8 h-8 text-zinc-800" />
                      </div>
                      <p className="text-gray-500 font-medium">No tasks assigned to this unit yet.</p>
                    </div>
                  )}
                </AnimatePresence>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
