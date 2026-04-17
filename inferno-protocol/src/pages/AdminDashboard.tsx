import React, { useEffect, useState } from "react";
import { collection, onSnapshot, query, orderBy, doc, updateDoc, deleteDoc, addDoc, getDocs, where, arrayUnion, setDoc, serverTimestamp, writeBatch, arrayRemove } from "firebase/firestore";
import { db, auth } from "@/src/lib/firebase";
import { useAuth } from "@/src/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { UserAvatar } from "@/src/components/UserAvatar";
import { 
  Users, 
  ClipboardCheck, 
  ListTodo, 
  Settings, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  UserMinus, 
  UserCheck,
  Eye,
  FileText,
  Star,
  Edit,
  Download,
  ExternalLink,
  AlertTriangle,
  Clock,
  Shield,
  ChevronRight,
  Banknote,
  Loader2
} from "lucide-react";
import { motion } from "motion/react";

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

class ErrorBoundary extends React.Component<any, any> {
  constructor(props: any) {
    super(props);
    (this as any).state = { hasError: false, errorInfo: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, errorInfo: error.message };
  }

  render() {
    if ((this as any).state.hasError) {
      let displayMessage = "Something went wrong.";
      try {
        const parsed = JSON.parse((this as any).state.errorInfo || "");
        if (parsed.error && parsed.error.includes("permissions")) {
          displayMessage = "Access Denied: You do not have sufficient permissions to perform this action. Please ensure you are logged in as an administrator.";
        }
      } catch (e) {}

      return (
        <div className="min-h-[400px] flex items-center justify-center p-8">
          <Card className="bg-zinc-900 border-red-900/50 max-w-md w-full">
            <CardHeader>
              <CardTitle className="text-red-500 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                System Error
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-300 mb-4">{displayMessage}</p>
              <Button 
                variant="outline" 
                className="w-full border-white/10 text-white"
                onClick={() => window.location.reload()}
              >
                Reload Dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (this as any).props.children;
  }
}

export default function AdminDashboard() {
  const { user, profile } = useAuth();
  const [activeTab, setActiveTab] = useState("applications");
  const [applications, setApplications] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [memberRules, setMemberRules] = useState<any[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [pendingLeaveCount, setPendingLeaveCount] = useState(0);

  // Form states
  const [newTeam, setNewTeam] = useState({ name: "", description: "", imageUrl: "" });
  const [newTask, setNewTask] = useState({ title: "", description: "", assignedTo: "", deadline: "", teamId: "" });
  const [newRuleEn, setNewRuleEn] = useState("");
  const [newRuleBn, setNewRuleBn] = useState("");
  const [newRuleHi, setNewRuleHi] = useState("");
  const [editingTeam, setEditingTeam] = useState<any>(null);
  const [editingTask, setEditingTask] = useState<any>(null);
  const [selectedAdminUserId, setSelectedAdminUserId] = useState<string | null>(null);
  const [popularSystemEnabled, setPopularSystemEnabled] = useState(false);
  const [salarySystemEnabled, setSalarySystemEnabled] = useState(false);
  const [popularPeople, setPopularPeople] = useState<any[]>([]);
  const [editingPopularPersonId, setEditingPopularPersonId] = useState<string | null>(null);
  const [newPopularPerson, setNewPopularPerson] = useState({ 
    name: "",
    isPopular: true,
    isMostPopular: false,
    verified: true
  });
  const [showPopularManager, setShowPopularManager] = useState(false);
  const [showSalaryManager, setShowSalaryManager] = useState(false);
  const [userSearchPopular, setUserSearchPopular] = useState("");
  const [approvalLinks, setApprovalLinks] = useState({ image: "", signature: "" });
  const [isApproving, setIsApproving] = useState<string | null>(null);
  const [warningApp, setWarningApp] = useState<any>(null);
  const [warningAction, setWarningAction] = useState<"verified" | "rejected" | null>(null);
  const [hasDownloaded, setHasDownloaded] = useState(false);
  const [alreadyDownloaded, setAlreadyDownloaded] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [rankSearchQuery, setRankSearchQuery] = useState("");

  const [selectedRuleUser, setSelectedRuleUser] = useState<any>(null);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [ruleModalLang, setRuleModalLang] = useState<'english' | 'bangla' | 'hindi'>('english');
  const [ruleModalText, setRuleModalText] = useState("");
  const [viewingUserDetails, setViewingUserDetails] = useState<any>(null);
  const [userVerificationHistory, setUserVerificationHistory] = useState<any[]>([]);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<any>(null);

  const [selectedRankUser, setSelectedRankUser] = useState<any>(null);
  const [rankModalOpen, setRankModalOpen] = useState(false);
  const [newRankType, setNewRankType] = useState<"green" | "yellow" | "red">("green");
  const [newRankStars, setNewRankStars] = useState<number>(1);
  const [newRankReason, setNewRankReason] = useState("");

  // Auto-migration for existing verified users without rankData
  useEffect(() => {
    if (users.length > 0 && (profile?.role === "admin" || profile?.role === "owner")) {
      const usersToFix = users.filter(u => 
        (u.verified === true || u.isVerified === true || u.verificationStatus === "verified") && 
        !u.rankData
      );

      if (usersToFix.length > 0) {
        const repairRanks = async () => {
          const batch = writeBatch(db);
          usersToFix.forEach(u => {
            batch.update(doc(db, "users", u.id), {
              rankData: {
                rankColor: "green",
                rankStars: 3,
                rankUpdatedTimestamp: new Date().toISOString()
              }
            });
          });
          try {
            await batch.commit();
            console.log(`Rank Migration: Assigned default Standing to ${usersToFix.length} legacy verified operatives.`);
          } catch (e) {
            console.error("Standing Migration Error:", e);
          }
        };
        repairRanks();
      }
    }
  }, [users, profile]);

  useEffect(() => {
    if (!viewingUserDetails) {
      setUserVerificationHistory([]);
      setSelectedHistoryItem(null);
      return;
    }

    const fetchHistory = async () => {
      try {
        const q = query(collection(db, "users", viewingUserDetails.uid, "private_verification"), orderBy("verifiedAt", "desc"));
        const snap = await getDocs(q);
        const history = snap.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .filter((item: any) => item.teamId && item.teamName);
        setUserVerificationHistory(history);
        
        // Default to most recent if available
        if (history.length > 0) {
          setSelectedHistoryItem(history[0]);
        }
      } catch (e) {
        console.error("Error fetching verification history:", e);
      }
    };

    fetchHistory();
  }, [viewingUserDetails]);

  useEffect(() => {
    if (!auth.currentUser) return;
    
    // We check for admin emails directly as a fallback for the very first load
    const adminEmails = ["rockg6065@gmail.com", "rockg4126@gmail.com", "rockg4122@gmail.com"];
    const isInitialAdmin = auth.currentUser.email && adminEmails.includes(auth.currentUser.email);
    
    // If not initial admin and profile role isn't admin yet, we wait
    // But we need to start listeners if we ARE admin
    // To be safe, we check the profile role if available
    const isAdminUser = isInitialAdmin || profile?.role === "admin";

    if (!isAdminUser) return;

    const unsubApps = onSnapshot(query(collection(db, "applications"), orderBy("appliedAt", "desc")), (snap) => {
      setApplications(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.error("Admin apps error:", err));
    
    const unsubTasks = onSnapshot(query(collection(db, "tasks"), orderBy("createdAt", "desc")), (snap) => {
      setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.error("Admin tasks error:", err));
    
    const unsubUsers = onSnapshot(query(collection(db, "users"), orderBy("createdAt", "desc")), (snap) => {
      setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.error("Admin users error:", err));
    
    const unsubTeams = onSnapshot(query(collection(db, "teams"), orderBy("createdAt", "desc")), (snap) => {
      setTeams(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.error("Admin teams error:", err));
    
    const unsubRules = onSnapshot(query(collection(db, "rules"), orderBy("order", "asc")), (snap) => {
      setRules(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.error("Admin rules error:", err));

    const unsubMemberRules = onSnapshot(collection(db, "member_rules"), (snap) => {
      setMemberRules(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.error("Admin member rules error:", err));

    const unsubLeaveRequests = onSnapshot(query(collection(db, "notifications"), orderBy("createdAt", "desc")), (snap) => {
      console.log("Fetched notifications:", snap.size);
      const requests = snap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
      setLeaveRequests(requests);
      setPendingLeaveCount(requests.filter(r => r.status === "pending").length);
    }, (err) => console.error("Admin leave requests error:", err));
    
    const unsubPopularConfig = onSnapshot(doc(db, "config", "popularSystem"), (snapshot) => {
      if (snapshot.exists()) setPopularSystemEnabled(snapshot.data().enabled);
    }, (err) => console.error("Admin popular config error:", err));
    
    const unsubPopularPeople = onSnapshot(query(collection(db, "popular_people"), orderBy("createdAt", "desc")), (snap) => {
      setPopularPeople(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => console.error("Admin popular people error:", err));

    const unsubSalaryConfig = onSnapshot(doc(db, "config", "salary_system"), (snapshot) => {
      if (snapshot.exists()) setSalarySystemEnabled(snapshot.data().enabled);
    }, (err) => console.error("Admin salary config error:", err));

    return () => {
      unsubApps(); unsubTasks(); unsubUsers(); unsubTeams(); unsubRules();
      unsubMemberRules();
      unsubLeaveRequests();
      unsubPopularConfig(); unsubPopularPeople(); unsubSalaryConfig();
    };
  }, [profile]); // Depend on profile to catch role updates

  // Handlers
  const downloadFile = (dataUrl: string, filename: string) => {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadFullApp = (app: any) => {
    downloadFile(app.faceVerificationData, `${app.userName}_face.jpg`);
    downloadFile(app.signature, `${app.userName}_signature.png`);
    setHasDownloaded(true);
    toast.success("Downloading application images...");
  };

  const handleVerifyApp = async (id: string, status: "verified" | "rejected", userId?: string) => {
    try {
      if (!userId) throw new Error("User ID missing");

      if (status === "verified") {
        if (!approvalLinks.image || !approvalLinks.signature) {
          toast.error("Please provide external links for storage");
          return;
        }

        // 1. Save to users collection safely using setDoc with merge
        try {
          const userDoc = users.find(u => u.id === userId);
          const rankUpdate = !userDoc?.rankData ? {
            rankData: {
              rankColor: "green",
              rankStars: 3,
              rankUpdatedTimestamp: new Date().toISOString()
            }
          } : {};

          await setDoc(doc(db, "users", userId), { 
            verified: true,
            isVerified: true,
            verificationCompleted: true,
            verificationStatus: "verified",
            teamId: warningApp.teamId,
            teamName: warningApp.teamName,
            rulesAcceptedText: warningApp.rulesText || "",
            memberRulesAcceptedText: warningApp.memberRulesText || "",
            joinedTeams: arrayUnion(warningApp.teamId),
            proofLinks: {
              faceProof: approvalLinks.image,
              signatureProof: approvalLinks.signature
            },
            ...rankUpdate
          }, { merge: true });
        } catch (e) {
          handleFirestoreError(e, OperationType.WRITE, `users/${userId}`);
        }

        // 2. Save sensitive links to a private subcollection
        try {
          await addDoc(collection(db, "users", userId, "private_verification"), {
            teamId: warningApp.teamId,
            teamName: warningApp.teamName,
            externalImageLink: approvalLinks.image,
            externalSignatureLink: approvalLinks.signature,
            rulesAcceptedText: warningApp.rulesText || "",
            memberRulesAcceptedText: warningApp.memberRulesText || "",
            verifiedAt: new Date().toISOString(),
            appliedAt: warningApp.appliedAt || new Date().toISOString()
          });
        } catch (e) {
          handleFirestoreError(e, OperationType.WRITE, `users/${userId}/private_verification`);
        }
      } else {
        // Update user status to rejected safely using setDoc with merge
        try {
          await setDoc(doc(db, "users", userId), { 
            verificationStatus: "rejected",
            verificationCompleted: true
          }, { merge: true });
        } catch (e) {
          handleFirestoreError(e, OperationType.WRITE, `users/${userId}`);
        }
      }

      // 3. DELETE application document from Firestore
      try {
        await deleteDoc(doc(db, "applications", id));
      } catch (e) {
        handleFirestoreError(e, OperationType.DELETE, `applications/${id}`);
      }
      
      setWarningApp(null);
      setWarningAction(null);
      setIsApproving(null);
      setHasDownloaded(false);
      setAlreadyDownloaded(false);
      setApprovalLinks({ image: "", signature: "" });
      toast.success(status === "verified" ? "User verified and application cleared" : "Application rejected and cleared");
    } catch (e: any) { 
      console.error(e);
      toast.error("Action failed: Insufficient permissions or system error.");
    }
  };

  const handleAddTeam = async () => {
    try {
      await addDoc(collection(db, "teams"), { 
        ...newTeam, 
        createdAt: new Date().toISOString(),
        members: [] 
      });
      setNewTeam({ name: "", description: "", imageUrl: "" });
      toast.success("Team added");
    } catch (e: any) { toast.error(e.message); }
  };

  const handleUpdateTeam = async () => {
    if (!editingTeam) return;
    try {
      await updateDoc(doc(db, "teams", editingTeam.id), {
        name: editingTeam.name,
        description: editingTeam.description,
        imageUrl: editingTeam.imageUrl
      });
      setEditingTeam(null);
      toast.success("Team updated");
    } catch (e: any) { toast.error(e.message); }
  };

  const handleDeleteTeam = async (id: string) => {
    if (confirm("Delete this team?")) {
      await deleteDoc(doc(db, "teams", id));
      toast.success("Team deleted");
    }
  };

  const handleAddTask = async () => {
    try {
      if (!newTask.teamId) {
        toast.error("Please select a team for this task");
        return;
      }
      await addDoc(collection(db, "tasks"), { 
        ...newTask, 
        status: "todo", 
        createdAt: new Date().toISOString() 
      });
      setNewTask({ title: "", description: "", assignedTo: "", deadline: "", teamId: "" });
      toast.success("Task assigned");
    } catch (e: any) { toast.error(e.message); }
  };

  const handleUpdateTask = async () => {
    if (!editingTask) return;
    try {
      await updateDoc(doc(db, "tasks", editingTask.id), {
        title: editingTask.title,
        description: editingTask.description,
        assignedTo: editingTask.assignedTo,
        deadline: editingTask.deadline || null,
        teamId: editingTask.teamId
      });
      setEditingTask(null);
      toast.success("Task updated");
    } catch (e: any) { toast.error(e.message); }
  };

  const handleDeleteTask = async (id: string) => {
    if (confirm("Delete this task?")) {
      await deleteDoc(doc(db, "tasks", id));
      toast.success("Task deleted");
    }
  };

  const handleDeleteAllTasks = async () => {
    if (!selectedAdminUserId) return;
    const userDisplayName = users.find(u => u.uid === selectedAdminUserId)?.displayName || "this user";
    if (confirm(`Are you sure you want to delete all tasks for ${userDisplayName}?`)) {
      try {
        const userTasks = tasks.filter(t => t.assignedTo === selectedAdminUserId);
        if (userTasks.length === 0) {
          toast.error("No tasks to delete");
          return;
        }
        const batch = userTasks.map(t => deleteDoc(doc(db, "tasks", t.id)));
        await Promise.all(batch);
        toast.success("All tasks deleted for this user");
      } catch (e: any) { toast.error(e.message); }
    }
  };

  const handleUpdateUserStatus = async (id: string, status: string) => {
    try {
      const targetUser = users.find(u => u.id === id);
      if (!targetUser) return;

      const currentUserIsOwner = profile?.role === "owner" || profile?.email === "rockg4126@gmail.com";
      if (targetUser.role === "owner" && !currentUserIsOwner) {
        toast.error("Owner account status cannot be modified by an Admin.");
        return;
      }

      const updates: any = { status };
      // If user is being verified/activated, set role to member if they are currently a user
      if (status === "active") {
        const user = users.find(u => u.id === id);
        if (user && (!user.role || user.role === "user")) {
          updates.role = "member";
        }
      }
      await updateDoc(doc(db, "users", id), updates);
      toast.success(`User ${status}`);
    } catch (e: any) { toast.error(e.message); }
  };

  const handleUpdateUserRole = async (userId: string, newRole: string) => {
    try {
      const targetUser = users.find(u => u.id === userId);
      if (!targetUser) return;

      const currentUserIsOwner = profile?.role === "owner" || profile?.email === "rockg4126@gmail.com";
      if (targetUser.role === "owner" && !currentUserIsOwner) {
        toast.error("Owner account role cannot be modified by an Admin.");
        return;
      }

      // Safety check: Ensure at least one owner exists
      if (targetUser.role === "owner" && newRole !== "owner") {
        const otherOwners = users.filter(u => u.role === "owner" && u.id !== userId);
        if (otherOwners.length === 0) {
          toast.error("At least one Owner must exist. Cannot demote the last Owner.");
          return;
        }
      }

      await updateDoc(doc(db, "users", userId), { 
        role: newRole,
        roleUpdatedAt: new Date().toISOString()
      });
      toast.success(`Role updated to ${newRole}`);
    } catch (e: any) { toast.error(e.message); }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      const targetUser = users.find(u => u.id === userId);
      if (!targetUser) return;

      const currentUserIsOwner = profile?.role === "owner" || profile?.email === "rockg4126@gmail.com";
      
      if (targetUser.role === "owner" && !currentUserIsOwner) {
        toast.error("Owner account cannot be deleted by an Admin.");
        return;
      }

      if (confirm("Are you sure you want to permanently delete this user and all their data? This action cannot be undone.")) {
        // 1. Delete user document
        await deleteDoc(doc(db, "users", userId));

        // 2. Delete tasks
        const userTasks = tasks.filter(t => t.assignedTo === userId);
        await Promise.all(userTasks.map(t => deleteDoc(doc(db, "tasks", t.id))));

        // 3. Delete applications
        const userApps = applications.filter(a => a.userId === userId);
        await Promise.all(userApps.map(a => deleteDoc(doc(db, "applications", a.id))));

        // 4. Delete any other data with userId
        const popularQ = query(collection(db, "popular_people"), where("userId", "==", userId));
        const popularSnap = await getDocs(popularQ);
        await Promise.all(popularSnap.docs.map(d => deleteDoc(d.ref)));

        toast.success("User and all related data deleted successfully");
      }
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleTogglePopularSystem = async (enabled: boolean) => {
    try {
      await setDoc(doc(db, "config", "popularSystem"), { enabled }, { merge: true });
      toast.success(`Popular Badge System ${enabled ? "Enabled" : "Disabled"}`);
    } catch (e: any) { toast.error(e.message); }
  };

  const handleToggleSalarySystem = async (enabled: boolean) => {
    try {
      await setDoc(doc(db, "config", "salary_system"), { enabled }, { merge: true });
      toast.success(`Salary / Earnings System ${enabled ? "Enabled" : "Disabled"}`);
    } catch (e: any) { toast.error(e.message); }
  };

  const handleUpdateSalary = async (userId: string, salary: number, note: string) => {
    try {
      await updateDoc(doc(db, "users", userId), {
        salary,
        salaryNote: note,
        salaryUpdatedAt: serverTimestamp()
      });
      toast.success("Salary updated successfully");
    } catch (e: any) { toast.error(e.message); }
  };

  const handleQuickAdd = async (name: string, userId: string | null = null, isRealUser: boolean = false) => {
    if (!name.trim()) {
      toast.error("Enter a valid name");
      return;
    }

    try {
      // Check if already exists
      const alreadyIn = popularPeople.find(p => p.name === name || (userId && p.userId === userId));
      if (alreadyIn) {
        toast.error("Already in the popular list");
        return;
      }

      await addDoc(collection(db, "popular_people"), {
        name,
        isRealUser,
        userId,
        isPopular: true,
        isMostPopular: false,
        verified: isRealUser ? true : false,
        createdAt: new Date().toISOString()
      });
      toast.success(isRealUser ? `Real user "${name}" added` : `Custom person "${name}" added`);
      setUserSearchPopular("");
      setNewPopularPerson(prev => ({ ...prev, name: "" }));
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleAddPopularPerson = async () => {
    const { name } = newPopularPerson;
    if (!name.trim()) {
      toast.error("Enter a valid name");
      return;
    }
    
    const userObj = users.find(u => u.displayName === name);
    await handleQuickAdd(name, userObj?.id || null, !!userObj);
  };

  const handleEditPopularPerson = (person: any) => {
    setNewPopularPerson({
      name: person.name,
      isPopular: person.isPopular ?? true,
      isMostPopular: person.isMostPopular ?? false,
      verified: person.verified ?? true
    });
    setEditingPopularPersonId(person.id);
    setShowPopularManager(true);
  };

  const handleTogglePopularField = async (id: string, field: string, value: boolean) => {
    try {
      await updateDoc(doc(db, "popular_people", id), {
        [field]: value
      });
      toast.success("Updated successfully");
    } catch (e: any) { toast.error(e.message); }
  };

  const handleDeletePopularPerson = async (id: string) => {
    if (confirm("Remove this person?")) {
      await deleteDoc(doc(db, "popular_people", id));
      toast.success("Person removed");
    }
  };

  const handleAddRule = async () => {
    if (!newRuleEn || !newRuleBn || !newRuleHi) {
      toast.error("Please provide all three language versions (English, Bangla, Hindi)");
      return;
    }

    try {
      await addDoc(collection(db, "rules"), { 
        text_en: newRuleEn, 
        text_bn: newRuleBn, 
        text_hi: newRuleHi,
        content: newRuleEn, // Fallback for old system
        order: rules.length + 1 
      });
      
      setNewRuleEn("");
      setNewRuleBn("");
      setNewRuleHi("");
      toast.success("Rule added successfully");
    } catch (e: any) { 
      toast.error(e.message); 
    }
  };

  const handleDeleteRule = async (id: string) => {
    await deleteDoc(doc(db, "rules", id));
    toast.success("Rule deleted");
  };

  const handleSaveMemberRule = async (userId: string, en: string, bn: string, hi: string) => {
    try {
      const ruleRef = doc(db, "member_rules", userId);
      
      const data: any = {
        userId,
        english: en,
        bangla: bn,
        hindi: hi,
        updatedAt: serverTimestamp()
      };
      
      await setDoc(ruleRef, data, { merge: true });
      toast.success("Member rules updated");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleDeleteMemberRule = async (userId: string) => {
    if (confirm("Delete rules for this member?")) {
      try {
        await deleteDoc(doc(db, "member_rules", userId));
        toast.success("Member rules deleted");
      } catch (e: any) {
        toast.error(e.message);
      }
    }
  };

  const handleUpdateLeaveRequestStatus = async (request: any, status: "approved" | "rejected") => {
    try {
      const batch = writeBatch(db);
      const requestRef = doc(db, "notifications", request.id);
      
      // 1. Update request status
      batch.update(requestRef, { 
        status, 
        reviewedAt: serverTimestamp() 
      });

      if (status === "approved") {
        // 2. Remove user from team members array
        const teamRef = doc(db, "teams", request.teamId);
        batch.update(teamRef, {
          members: arrayRemove(request.userId)
        });

        // 3. Remove team from user's joinedTeams array and reset verification
        const userRef = doc(db, "users", request.userId);
        batch.update(userRef, {
          joinedTeams: arrayRemove(request.teamId),
          teamId: null,
          teamName: null,
          isVerified: false,
          verified: false,
          verificationCompleted: false,
          verificationStatus: "none",
          acceptedRules: [],
          hasAcceptedRules: false,
          memberRulesAccepted: false,
          rulesAcceptedText: null,
          memberRulesAcceptedText: null
        });
      }

      await batch.commit();
      toast.success(`Leave request ${status}`);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleUpdateRank = async () => {
    if (!selectedRankUser) return;
    try {
      const now = new Date();
      const nowIso = now.toISOString();
      const currentRank = selectedRankUser.rankData?.rankColor;
      let greenStartedAt = selectedRankUser.greenStatusStartedAt || null;
      let greenDuration = selectedRankUser.greenStatusDurationDays || 0;

      if (newRankType === 'green') {
        // Reset and start again if returning to GREEN or new to GREEN
        // Note: Even if already green, re-assigning green should restart the clock per "start again"
        greenStartedAt = nowIso;
        greenDuration = 0;
      } else if (currentRank === 'green') {
        // Pause timer: calculate duration since start and store it
        if (selectedRankUser.greenStatusStartedAt) {
          const start = new Date(selectedRankUser.greenStatusStartedAt).getTime();
          const currentNow = now.getTime();
          const diffDays = Math.floor((currentNow - start) / (1000 * 60 * 60 * 24));
          greenDuration = diffDays;
        }
        greenStartedAt = null;
      }

      await updateDoc(doc(db, "users", selectedRankUser.id), {
        rankData: {
          rankColor: newRankType,
          rankStars: newRankStars,
          rankReason: newRankReason,
          rankUpdatedTimestamp: nowIso
        },
        greenStatusStartedAt: greenStartedAt,
        greenStatusDurationDays: greenDuration
      });
      toast.success("Rank updated successfully");
      setRankModalOpen(false);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleDeleteLeaveRequest = async (id: string) => {
    if (confirm("Delete this request?")) {
      try {
        await deleteDoc(doc(db, "notifications", id));
        toast.success("Request deleted");
      } catch (e: any) {
        toast.error(e.message);
      }
    }
  };

  const handleDeleteAllNotifications = async () => {
    if (window.confirm("Are you sure you want to delete all notifications?")) {
      try {
        const batch = writeBatch(db);
        leaveRequests.forEach((req) => {
          batch.delete(doc(db, "notifications", req.id));
        });
        await batch.commit();
        toast.success("All notifications deleted.");
      } catch (e) {
        console.error("Delete all notifications error:", e);
        toast.error("Failed to delete all notifications.");
      }
    }
  };

  return (
    <ErrorBoundary>
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="mb-12">
          <h1 className="text-4xl font-bold tracking-tight text-white mb-2">Admin Dashboard</h1>
          <p className="text-gray-400">Manage protocols, verify users, and coordinate teams.</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
        <TabsList className="bg-zinc-900 border border-white/10 p-1">
          <TabsTrigger value="applications" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white gap-2">
            <ClipboardCheck className="w-4 h-4" /> Applications
          </TabsTrigger>
          <TabsTrigger value="tasks" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white gap-2">
            <ListTodo className="w-4 h-4" /> Tasks
          </TabsTrigger>
          <TabsTrigger value="users" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white gap-2">
            <Users className="w-4 h-4" /> Users
          </TabsTrigger>
          <TabsTrigger value="teams" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white gap-2">
            <Settings className="w-4 h-4" /> Teams
          </TabsTrigger>
          <TabsTrigger value="rules" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white gap-2">
            <FileText className="w-4 h-4" /> Rules
          </TabsTrigger>
          <TabsTrigger value="member_rules" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white gap-2">
            <Shield className="w-4 h-4" /> Member Rules
          </TabsTrigger>
          <TabsTrigger value="mail" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white gap-2 relative">
            <Clock className="w-4 h-4" /> Mail
            {pendingLeaveCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-zinc-900">
                {pendingLeaveCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="rank" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white gap-2">
            <Star className="w-4 h-4" /> Rank
          </TabsTrigger>
          <TabsTrigger value="features" className="data-[state=active]:bg-orange-600 data-[state=active]:text-white gap-2">
            <Settings className="w-4 h-4" /> Features
          </TabsTrigger>
        </TabsList>

        {/* Applications Tab */}
        <TabsContent value="applications">
          <Card className="bg-zinc-900/50 border-white/10">
            <CardHeader>
              <CardTitle>Pending Applications</CardTitle>
              <CardDescription>Review and verify new team applicants.</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px] pr-4">
                <div className="space-y-4">
                  {applications.map((app) => (
                    <div key={app.id} className="p-6 bg-black/30 rounded-xl border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-orange-600/20 flex items-center justify-center text-orange-600 font-bold">
                          {app.userName?.charAt(0)}
                        </div>
                        <div>
                          <h3 className="font-bold text-white text-lg">{app.userName}</h3>
                          <p className="text-sm text-gray-400">{app.userEmail}</p>
                          <p className="text-xs text-orange-500 mt-1 font-medium">Applying for: {app.teamName}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Dialog>
                          <DialogTrigger render={<Button variant="outline" size="sm" className="border-white/10 text-white hover:bg-white/5 gap-2" />}>
                            <Eye className="w-4 h-4" /> View Details
                          </DialogTrigger>
                          <DialogContent className="bg-zinc-950 border-white/10 text-white max-w-2xl">
                            <DialogHeader>
                              <DialogTitle>Application Details</DialogTitle>
                              <DialogDescription>Verification data for {app.userName}</DialogDescription>
                            </DialogHeader>
                            <div className="grid grid-cols-1 gap-4 py-4">
                              <div className="p-4 bg-black/30 rounded-xl border border-white/5 flex items-center justify-between">
                                <div className="flex items-center gap-2 text-green-500">
                                  <CheckCircle2 className="w-4 h-4" />
                                  <span className="text-sm font-medium">Protocol Rules Accepted</span>
                                </div>
                                <Badge className="bg-green-600/20 text-green-500 border-none">Confirmed</Badge>
                              </div>
                              {app.memberRulesAccepted && (
                                <div className="p-4 bg-black/30 rounded-xl border border-white/5 flex items-center justify-between">
                                  <div className="flex items-center gap-2 text-green-500">
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span className="text-sm font-medium">Member Rules Accepted</span>
                                  </div>
                                  <Badge className="bg-green-600/20 text-green-500 border-none">Confirmed</Badge>
                                </div>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-6 py-4">
                              <div className="space-y-2">
                                <Label className="text-gray-500 uppercase text-xs">Face Verification</Label>
                                <div className="aspect-video rounded-lg overflow-hidden border border-white/10 bg-black relative group">
                                  <img src={app.faceVerificationData} alt="Face" className="w-full h-full object-cover" />
                                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Button 
                                      size="sm" 
                                      variant="secondary" 
                                      onClick={() => downloadFile(app.faceVerificationData, `${app.userName}_face.jpg`)}
                                    >
                                      <Download className="w-4 h-4 mr-2" /> Download
                                    </Button>
                                  </div>
                                </div>
                              </div>
                              <div className="space-y-2">
                                <Label className="text-gray-500 uppercase text-xs">Signature</Label>
                                <div className="aspect-video rounded-lg overflow-hidden border border-white/10 bg-white flex items-center justify-center relative group">
                                  <img src={app.signature} alt="Signature" className="max-h-full" />
                                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Button 
                                      size="sm" 
                                      variant="secondary" 
                                      onClick={() => downloadFile(app.signature, `${app.userName}_signature.png`)}
                                    >
                                      <Download className="w-4 h-4 mr-2" /> Download
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {isApproving === app.id ? (
                              <div className="space-y-4 p-4 bg-orange-600/5 rounded-xl border border-orange-600/20 mb-4">
                                <h4 className="text-sm font-bold text-orange-500 flex items-center gap-2">
                                  <ExternalLink className="w-4 h-4" /> Storage Links (Google Drive)
                                </h4>
                                <div className="grid grid-cols-1 gap-3">
                                  <div className="space-y-1">
                                    <Label className="text-[10px] text-gray-500">External Face Image Link</Label>
                                    <Input 
                                      placeholder="https://drive.google.com/..." 
                                      className="bg-black/50 border-white/10 h-8 text-xs"
                                      value={approvalLinks.image}
                                      onChange={e => setApprovalLinks({...approvalLinks, image: e.target.value})}
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[10px] text-gray-500">External Signature Link</Label>
                                    <Input 
                                      placeholder="https://drive.google.com/..." 
                                      className="bg-black/50 border-white/10 h-8 text-xs"
                                      value={approvalLinks.signature}
                                      onChange={e => setApprovalLinks({...approvalLinks, signature: e.target.value})}
                                    />
                                  </div>
                                </div>
                                <div className="flex gap-2 justify-end">
                                  <Button variant="ghost" size="sm" onClick={() => setIsApproving(null)}>Cancel</Button>
                                  <Button 
                                    size="sm" 
                                    className="bg-green-600 hover:bg-green-700"
                                    onClick={() => handleVerifyApp(app.id, "verified", app.userId)}
                                  >
                                    Confirm & Approve
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col gap-4">
                                <Button 
                                  variant="secondary" 
                                  className="w-full bg-white/5 hover:bg-white/10 text-white border-white/10"
                                  onClick={() => handleDownloadFullApp(app)}
                                >
                                  <Download className="w-4 h-4 mr-2" /> Download Full Application
                                </Button>
                                <DialogFooter className="gap-2">
                                  <Button 
                                    variant="destructive" 
                                    onClick={() => {
                                      setWarningApp(app);
                                      setWarningAction("rejected");
                                    }}
                                  >
                                    Reject
                                  </Button>
                                  <Button 
                                    className="bg-green-600 hover:bg-green-700" 
                                    onClick={() => {
                                      setWarningApp(app);
                                      setWarningAction("verified");
                                    }}
                                  >
                                    Verify & Approve
                                  </Button>
                                </DialogFooter>
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>

                        {/* Safety Warning Dialog */}
                        <Dialog open={!!warningApp} onOpenChange={(open) => !open && setWarningApp(null)}>
                          <DialogContent className="bg-zinc-950 border-white/10 text-white max-w-md">
                            <DialogHeader>
                              <DialogTitle className="text-xl text-orange-500 flex items-center gap-2">
                                <XCircle className="w-5 h-5" /> Warning Before Action
                              </DialogTitle>
                              <DialogDescription className="text-gray-300 pt-2">
                                Please make sure you have downloaded the application data (face image and signature). 
                                Once you proceed, this data will be <span className="text-red-500 font-bold">permanently deleted</span>.
                              </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-6 py-4">
                              <div className="flex flex-col gap-3">
                                <Button 
                                  variant="secondary" 
                                  className="w-full bg-orange-600 hover:bg-orange-700 text-white"
                                  onClick={() => handleDownloadFullApp(warningApp)}
                                >
                                  <Download className="w-4 h-4 mr-2" /> Yes, Download Now
                                </Button>
                                
                                <div className="flex items-center space-x-3 p-3 bg-white/5 rounded-lg border border-white/10">
                                  <input 
                                    type="checkbox" 
                                    id="confirm-download"
                                    checked={alreadyDownloaded}
                                    onChange={(e) => setAlreadyDownloaded(e.target.checked)}
                                    className="w-4 h-4 rounded border-white/10 bg-black/50 text-orange-600 focus:ring-orange-600"
                                  />
                                  <label htmlFor="confirm-download" className="text-sm text-gray-300 cursor-pointer">
                                    No, thanks (I already downloaded)
                                  </label>
                                </div>
                              </div>

                              {warningAction === "verified" && (
                                <div className="space-y-4 p-4 bg-orange-600/5 rounded-xl border border-orange-600/20">
                                  <h4 className="text-sm font-bold text-orange-500 flex items-center gap-2">
                                    <ExternalLink className="w-4 h-4" /> Storage Links (Google Drive)
                                  </h4>
                                  <div className="grid grid-cols-1 gap-3">
                                    <div className="space-y-1">
                                      <Label className="text-[10px] text-gray-500">External Face Image Link</Label>
                                      <Input 
                                        placeholder="https://drive.google.com/..." 
                                        className="bg-black/50 border-white/10 h-8 text-xs"
                                        value={approvalLinks.image}
                                        onChange={e => setApprovalLinks({...approvalLinks, image: e.target.value})}
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <Label className="text-[10px] text-gray-500">External Signature Link</Label>
                                      <Input 
                                        placeholder="https://drive.google.com/..." 
                                        className="bg-black/50 border-white/10 h-8 text-xs"
                                        value={approvalLinks.signature}
                                        onChange={e => setApprovalLinks({...approvalLinks, signature: e.target.value})}
                                      />
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>

                            <DialogFooter className="gap-2">
                              <Button variant="ghost" onClick={() => setWarningApp(null)}>Cancel</Button>
                              <Button 
                                disabled={!hasDownloaded && !alreadyDownloaded}
                                className={`flex-1 ${warningAction === "verified" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}
                                onClick={() => handleVerifyApp(warningApp.id, warningAction!, warningApp.userId)}
                              >
                                {warningAction === "verified" ? "Confirm & Approve" : "Confirm & Reject"}
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                        
                        {app.status === "pending" ? (
                          <>
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700" 
                              onClick={() => {
                                setWarningApp(app);
                                setWarningAction("verified");
                              }}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </Button>
                            <Button 
                              size="sm" 
                              variant="destructive" 
                              onClick={() => {
                                setWarningApp(app);
                                setWarningAction("rejected");
                              }}
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                          </>
                        ) : (
                          <Badge className={app.status === "verified" ? "bg-green-600/20 text-green-500" : "bg-red-600/20 text-red-500"}>
                            {app.status}
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                  {applications.length === 0 && <p className="text-center py-20 text-gray-500">No applications found.</p>}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tasks Tab */}
        <TabsContent value="tasks">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Left Side: User List */}
            <Card className="bg-zinc-900/50 border-white/10 lg:col-span-1">
              <CardHeader className="border-b border-white/5">
                <CardTitle className="text-lg">Protocol Members</CardTitle>
                <CardDescription>Select a user to manage tasks.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[600px]">
                  <div className="divide-y divide-white/5">
                    {users.filter(u => u.joinedTeams && u.joinedTeams.length > 0).map(u => (
                      <button
                        key={u.id}
                        onClick={() => {
                          setSelectedAdminUserId(u.uid);
                          setNewTask({ ...newTask, assignedTo: u.uid, teamId: u.joinedTeams[0] || "" });
                        }}
                        className={`w-full text-left p-4 hover:bg-white/5 transition-all flex items-center gap-3 group ${
                          selectedAdminUserId === u.uid ? "bg-orange-600/10 border-l-2 border-orange-600" : ""
                        }`}
                      >
                      <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold">
                        <UserAvatar user={u} size="md" showVerifiedBadge={u.uid === user?.uid} />
                      </div>
                        <div className="flex-1 min-w-0">
                          <p className={`font-bold truncate ${selectedAdminUserId === u.uid ? "text-orange-500" : "text-white"}`}>
                            {u.displayName}
                          </p>
                          <p className="text-xs text-gray-500 truncate">{u.email}</p>
                          <div className="flex items-center gap-1 mt-1">
                            <Shield className="w-3 h-3 text-orange-600" />
                            <span className="text-[10px] text-gray-400 uppercase tracking-wider">
                              {teams.find(t => t.id === u.joinedTeams[0])?.name || "Multiple Teams"}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                    {users.filter(u => u.joinedTeams && u.joinedTeams.length > 0).length === 0 && (
                      <div className="p-8 text-center text-gray-500 text-sm">
                        No verified members found.
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Right Side: User Task Panel */}
            <div className="lg:col-span-3 space-y-6">
              {selectedAdminUserId ? (
                <>
                  <div className="flex items-center justify-between bg-zinc-900/50 p-6 rounded-2xl border border-white/10">
                    <div className="flex items-center gap-4">
                      <UserAvatar 
                        user={users.find(u => u.uid === selectedAdminUserId)} 
                        size="lg" 
                        showVerifiedBadge={selectedAdminUserId === user?.uid} 
                      />
                      <div>
                        <h2 className="text-2xl font-bold text-white">
                          {users.find(u => u.uid === selectedAdminUserId)?.displayName}
                        </h2>
                        <p className="text-gray-400 text-sm">Managing objectives for this operative.</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <Button 
                        variant="outline" 
                        className="border-red-500/50 text-red-500 hover:bg-red-500/10"
                        onClick={handleDeleteAllTasks}
                      >
                        <Trash2 className="w-4 h-4 mr-2" /> Delete All
                      </Button>
                      
                      <Dialog>
                        <DialogTrigger render={<Button className="bg-orange-600 hover:bg-orange-700" />}>
                          <Plus className="w-4 h-4 mr-2" /> New Task
                        </DialogTrigger>
                        <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[800px]">
                        <DialogHeader>
                          <DialogTitle>Assign New Task</DialogTitle>
                          <DialogDescription>
                            Assign a new objective to {users.find(u => u.uid === selectedAdminUserId)?.displayName}.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label>Target Team</Label>
                            <select 
                              className="w-full bg-black/50 border border-white/10 rounded-md p-2 text-white"
                              value={newTask.teamId}
                              onChange={e => setNewTask({...newTask, teamId: e.target.value})}
                            >
                              <option value="">Select a team</option>
                              {teams.filter(t => users.find(u => u.uid === selectedAdminUserId)?.joinedTeams?.includes(t.id)).map(t => (
                                <option key={t.id} value={t.id}>{t.name}</option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-2">
                            <Label>Objective Title</Label>
                            <Input 
                              placeholder="e.g. Recon Mission" 
                              className="bg-black/50 border-white/10"
                              value={newTask.title}
                              onChange={e => setNewTask({...newTask, title: e.target.value})}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Detailed Briefing</Label>
                            <textarea 
                              placeholder="Task details..." 
                              className="w-full bg-black/50 border border-white/10 rounded-lg p-4 text-white min-h-[250px] resize-none focus:outline-none focus:ring-1 focus:ring-orange-600/50"
                              value={newTask.description}
                              onChange={e => setNewTask({...newTask, description: e.target.value})}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Deadline</Label>
                            <Input 
                              type="date"
                              className="bg-black/50 border-white/10 text-white"
                              value={(newTask as any).deadline || ""}
                              onChange={e => setNewTask({...newTask, deadline: e.target.value} as any)}
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <Button className="w-full bg-orange-600 hover:bg-orange-700" onClick={handleAddTask}>
                            Deploy Task
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>

                  <Card className="bg-zinc-900/50 border-white/10">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <ListTodo className="w-5 h-5 text-orange-600" />
                        Active Objectives
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ScrollArea className="h-[500px] pr-4">
                        <div className="space-y-4">
                          {tasks.filter(t => t.assignedTo === selectedAdminUserId).map(task => (
                            <div key={task.id} className={`p-5 rounded-2xl border transition-all flex items-center justify-between group ${
                              task.status === "completed" ? "bg-green-600/5 border-green-500/10 opacity-60" : "bg-black/40 border-white/5"
                            }`}>
                              <div className="flex items-start gap-4">
                                <div className={`mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                                  task.status === "completed" ? "bg-green-500 border-green-500 text-white" : "border-zinc-700"
                                }`}>
                                  {task.status === "completed" && <CheckCircle2 className="w-4 h-4" />}
                                </div>
                                <div>
                                  <h3 className={`font-bold ${task.status === "completed" ? "text-gray-500 line-through" : "text-white"}`}>
                                    {task.title}
                                  </h3>
                                  <p className="text-sm text-gray-400 mt-1">{task.description}</p>
                                  <div className="flex items-center gap-4 mt-3">
                                    <Badge variant="outline" className="text-[10px] uppercase tracking-widest border-white/10 text-gray-500">
                                      {teams.find(t => t.id === task.teamId)?.name}
                                    </Badge>
                                    {task.deadline && (
                                      <span className="text-[10px] text-orange-500 uppercase tracking-widest font-bold flex items-center gap-1">
                                        <Clock className="w-3 h-3" /> {task.deadline}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  className={task.status === "completed" ? "text-gray-500" : "text-green-500 hover:bg-green-500/10"}
                                  onClick={async () => {
                                    const newStatus = task.status === "completed" ? "todo" : "completed";
                                    await updateDoc(doc(db, "tasks", task.id), { status: newStatus });
                                    toast.success(`Task marked as ${newStatus}`);
                                  }}
                                >
                                  {task.status === "completed" ? "Undo" : "Complete"}
                                </Button>
                                
                                <Dialog open={editingTask?.id === task.id} onOpenChange={(open) => !open && setEditingTask(null)}>
                                  <DialogTrigger render={<Button variant="ghost" size="sm" className="text-blue-500 hover:bg-blue-500/10" onClick={() => setEditingTask(task)} />}>
                                    <Edit className="w-4 h-4" />
                                  </DialogTrigger>
                                  <DialogContent className="bg-zinc-950 border-white/10 text-white">
                                    <DialogHeader>
                                      <DialogTitle>Edit Objective</DialogTitle>
                                    </DialogHeader>
                                    <div className="space-y-4 py-4">
                                      <div className="space-y-2">
                                        <Label>Team</Label>
                                        <select 
                                          className="w-full bg-black/50 border border-white/10 rounded-md p-2 text-white"
                                          value={editingTask?.teamId || ""}
                                          onChange={e => setEditingTask({...editingTask, teamId: e.target.value})}
                                        >
                                          {teams.filter(t => users.find(u => u.uid === selectedAdminUserId)?.joinedTeams?.includes(t.id)).map(t => (
                                            <option key={t.id} value={t.id}>{t.name}</option>
                                          ))}
                                        </select>
                                      </div>
                                      <div className="space-y-2">
                                        <Label>Title</Label>
                                        <Input 
                                          className="bg-black/50 border-white/10"
                                          value={editingTask?.title || ""}
                                          onChange={e => setEditingTask({...editingTask, title: e.target.value})}
                                        />
                                      </div>
                                      <div className="space-y-2">
                                        <Label>Description</Label>
                                        <Input 
                                          className="bg-black/50 border-white/10"
                                          value={editingTask?.description || ""}
                                          onChange={e => setEditingTask({...editingTask, description: e.target.value})}
                                        />
                                      </div>
                                      <div className="space-y-2">
                                        <Label>Deadline</Label>
                                        <Input 
                                          type="date"
                                          className="bg-black/50 border-white/10"
                                          value={editingTask?.deadline || ""}
                                          onChange={e => setEditingTask({...editingTask, deadline: e.target.value})}
                                        />
                                      </div>
                                    </div>
                                    <DialogFooter>
                                      <Button className="bg-orange-600 hover:bg-orange-700" onClick={handleUpdateTask}>
                                        Save Changes
                                      </Button>
                                    </DialogFooter>
                                  </DialogContent>
                                </Dialog>

                                <Button variant="ghost" size="sm" className="text-red-500 hover:bg-red-500/10" onClick={() => handleDeleteTask(task.id)}>
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                          {tasks.filter(t => t.assignedTo === selectedAdminUserId).length === 0 && (
                            <div className="text-center py-20 text-gray-500">
                              No tasks assigned to this user.
                            </div>
                          )}
                        </div>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center bg-zinc-900/30 rounded-3xl border border-dashed border-white/10 p-12 text-center">
                  <div className="w-20 h-20 bg-zinc-900 rounded-full flex items-center justify-center mb-6 border border-white/5">
                    <Users className="w-10 h-10 text-zinc-800" />
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">Select an Operative</h3>
                  <p className="text-gray-500 max-w-sm">
                    Choose a protocol member from the left panel to manage their specific objectives and track progress.
                  </p>
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Rank Tab */}
        <TabsContent value="rank">
          <Card className="bg-zinc-900/50 border-white/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-2xl font-black uppercase italic tracking-tighter">Rank Intelligence</CardTitle>
                <CardDescription className="text-gray-500 font-mono text-xs italic">Assign protocol standing and prestige levels to verified operatives.</CardDescription>
              </div>
              <div className="w-full max-w-sm pl-4">
                <Input
                  placeholder="Search operative or email..."
                  value={rankSearchQuery}
                  onChange={(e) => setRankSearchQuery(e.target.value)}
                  className="bg-black/50 border-white/10 h-9"
                />
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px] pr-4">
                <div className="space-y-4">
                  {users
                    .filter(u => u.verified)
                    .filter(u => {
                      const query = rankSearchQuery.toLowerCase();
                      const name = (u.displayName || u.name || "OPERATIVE").toLowerCase();
                      const email = (u.email || "").toLowerCase();
                      return name.includes(query) || email.includes(query);
                    })
                    .map((u) => (
                    <div key={u.id} className="p-4 bg-black/30 rounded-2xl border border-white/5 flex items-center justify-between group hover:border-orange-600/20 transition-all">
                      <div className="flex items-center gap-4">
                        <UserAvatar user={u} size="lg" showAdminBadge={true} />
                        <div>
                          <h3 className="font-bold text-white group-hover:text-orange-500 transition-colors uppercase italic tracking-tight text-lg">{u.displayName || (u.role === "admin" ? "ADMIN" : "OPERATIVE")}</h3>
                          <p className="text-xs text-gray-500 font-mono italic">{u.email}</p>
                          <div className="mt-2 flex items-center gap-2">
                            <Clock className="w-3 h-3 text-green-500" />
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                              Green Status Duration: {(() => {
                                let total = u.greenStatusDurationDays || 0;
                                if (u.greenStatusStartedAt && u.rankData?.rankColor === 'green') {
                                  const start = new Date(u.greenStatusStartedAt).getTime();
                                  const now = new Date().getTime();
                                  total = Math.floor((now - start) / (1000 * 60 * 60 * 24));
                                }
                                return total;
                              })()} days
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-8">
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-[10px] uppercase text-gray-600 font-black tracking-widest italic mb-1">Current Standing</span>
                          <div className="flex gap-0.5">
                            {[1, 2, 3].map((star) => (
                              <Star 
                                key={star} 
                                className={`w-5 h-5 
                                  ${star <= (u.rankData?.rankStars || 0) 
                                    ? (u.rankData?.rankColor === 'green' ? 'text-green-500 fill-green-500' 
                                      : u.rankData?.rankColor === 'yellow' ? 'text-yellow-500 fill-yellow-500' 
                                      : 'text-red-500 fill-red-500') 
                                    : 'text-zinc-800'}`} 
                              />
                            ))}
                          </div>
                          {u.rankData?.rankColor && (
                            <span className={`text-[10px] font-black uppercase italic mt-1 ${
                              u.rankData.rankColor === 'green' ? 'text-green-500' : 
                              u.rankData.rankColor === 'yellow' ? 'text-yellow-500' : 'text-red-500'
                            }`}>
                              {u.rankData.rankColor} Class
                            </span>
                          )}
                        </div>

                        <Button 
                          size="lg" 
                          className="bg-orange-600/10 hover:bg-orange-600 text-orange-500 hover:text-white border border-orange-600/20 transition-all font-black uppercase italic tracking-widest text-xs h-12 px-6 rounded-2xl group shadow-lg shadow-orange-600/5"
                          onClick={() => {
                            setSelectedRankUser(u);
                            setNewRankType(u.rankData?.rankColor || "green");
                            setNewRankStars(u.rankData?.rankStars || 1);
                            setNewRankReason(u.rankData?.rankReason || "");
                            setRankModalOpen(true);
                          }}
                        >
                          <Star className="w-4 h-4 mr-2 group-hover:rotate-12 transition-transform" /> Rank
                        </Button>
                      </div>
                    </div>
                  ))}
                  {users.filter(u => u.verified).length === 0 && (
                    <div className="text-center py-20 text-gray-700 italic uppercase font-mono border border-dashed border-white/10 rounded-2xl">
                      Verified Operative Database Null
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Features Tab */}
        <TabsContent value="features">
          <Card className="bg-zinc-900/50 border-white/10">
            <CardHeader>
              <CardTitle>System Features</CardTitle>
              <CardDescription>Enable or disable advanced protocol modules.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="p-6 bg-black/30 rounded-2xl border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center ${popularSystemEnabled ? "bg-green-600/20 text-green-500" : "bg-zinc-800 text-gray-500"}`}>
                    <Star className={`w-6 h-6 ${popularSystemEnabled ? "fill-current" : ""}`} />
                  </div>
                  <div>
                    <h3 className="font-bold text-white">Popular Badge System</h3>
                    <p className="text-sm text-gray-500">Control global visibility of featured operatives.</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <Button
                    variant={popularSystemEnabled ? "default" : "outline"}
                    className={popularSystemEnabled ? "bg-green-600 hover:bg-green-700" : "border-white/10"}
                    onClick={() => handleTogglePopularSystem(!popularSystemEnabled)}
                  >
                    {popularSystemEnabled ? "ON" : "OFF"}
                  </Button>

                  {popularSystemEnabled && (
                    <Dialog 
                      open={showPopularManager} 
                      onOpenChange={(open) => {
                        setShowPopularManager(open);
                        if (!open) {
                          setEditingPopularPersonId(null);
                          setNewPopularPerson({ name: "", isPopular: true, isMostPopular: false, verified: true });
                        }
                      }}
                    >
                      <DialogTrigger render={<Button className="bg-orange-600 hover:bg-orange-700" onClick={() => {
                        setEditingPopularPersonId(null);
                        setNewPopularPerson({ name: "", isPopular: true, isMostPopular: false, verified: true });
                      }} />}>
                        Manage Popular System
                      </DialogTrigger>
                      <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[1000px] w-[95%] max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl shadow-2xl">
                        <DialogHeader className="p-6 border-b border-white/5 flex-shrink-0">
                          <DialogTitle className="text-3xl font-black text-white tracking-tighter uppercase italic">Popular Badge Intelligence</DialogTitle>
                          <DialogDescription className="text-gray-400 font-medium font-mono text-xs mt-1">Configure featured operatives and their recognition status.</DialogDescription>
                        </DialogHeader>
                        
                        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
                          {/* LEFT SIDE: SELECT & CREATE */}
                          <div className="flex-[0.8] border-r border-white/5 flex flex-col h-full bg-black/20">
                            <div className="p-6 space-y-4 border-b border-white/5">
                              <div className="space-y-3">
                                <div className="space-y-1.5">
                                  <Label className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">Search or Identify</Label>
                                  <Input 
                                    placeholder="Search or Enter Username..." 
                                    className="bg-black/50 border-white/10 h-11 text-white focus:border-orange-600/50 transition-all font-bold rounded-xl"
                                    value={newPopularPerson.name}
                                    onChange={(e) => {
                                      setNewPopularPerson({ ...newPopularPerson, name: e.target.value });
                                      setUserSearchPopular(e.target.value);
                                    }}
                                  />
                                </div>
                                <Button 
                                  className="w-full bg-orange-600/10 hover:bg-orange-600 text-orange-500 hover:text-white border border-orange-600/20 h-10 shadow-lg shadow-orange-600/5 rounded-xl transition-all font-black text-[10px] uppercase tracking-widest italic flex items-center justify-center gap-2 group"
                                  onClick={handleAddPopularPerson}
                                >
                                  <Plus className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" /> 
                                  Create New User
                                </Button>
                              </div>
                            </div>

                            <div className="flex-1 overflow-hidden flex flex-col">
                              <div className="p-4 bg-zinc-900/40 border-b border-white/5 flex-none">
                                <Label className="text-[9px] font-black text-white/40 uppercase tracking-widest flex items-center gap-2 px-1">
                                  <Users className="w-3 h-3" />
                                  Available Operative Database
                                </Label>
                              </div>
                              <ScrollArea className="flex-1 min-h-0 max-h-[250px] overflow-y-auto px-4 py-3">
                                <div className="space-y-1">
                                  {users
                                    .filter(u => u.verified && (u.displayName?.toLowerCase().includes(userSearchPopular.toLowerCase()) || u.email?.toLowerCase().includes(userSearchPopular.toLowerCase())))
                                    .map(u => {
                                      const isActive = popularPeople.some(p => p.userId === u.id);
                                      return (
                                        <button
                                          key={u.id}
                                          disabled={isActive}
                                          className={`w-full flex items-center justify-between p-2.5 rounded-xl transition-all group ${
                                            isActive ? 'opacity-30 cursor-not-allowed bg-black/20' : 'hover:bg-white/5 border border-transparent hover:border-white/5'
                                          }`}
                                          onClick={() => handleQuickAdd(u.displayName || "Unknown", u.id, true)}
                                        >
                                          <div className="flex items-center gap-2.5 min-w-0">
                                            <UserAvatar user={u} size="sm" showAdminBadge={false} />
                                            <div className="text-left truncate">
                                              <p className="text-[11px] font-bold text-white group-hover:text-orange-500 transition-colors truncate">{u.displayName}</p>
                                              <p className="text-[13px] text-gray-400 opacity-80 font-mono italic truncate">{u.email}</p>
                                            </div>
                                          </div>
                                          {isActive ? (
                                            <Badge className="bg-zinc-800 text-gray-600 text-[7px] font-black italic px-1 h-4">ACTIVE</Badge>
                                          ) : (
                                            <div className="w-5 h-5 rounded-full bg-orange-600/10 text-orange-500 flex-shrink-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                                              <Plus className="w-3 h-3" />
                                            </div>
                                          )}
                                        </button>
                                      );
                                    })}
                                </div>
                              </ScrollArea>
                            </div>
                          </div>

                          {/* RIGHT SIDE: ACTIVE MANAGEMENT */}
                          <div className="flex-1 flex flex-col h-full bg-black/40">
                            <div className="p-6 border-b border-white/5 bg-zinc-900/40">
                              <Label className="text-[10px] font-black text-white uppercase tracking-widest flex items-center justify-between italic">
                                <span>Active Recognition Intelligence</span>
                                <Badge className="bg-orange-600 text-white text-[10px] italic font-black">{popularPeople.length} Units</Badge>
                              </Label>
                            </div>
                            
                            <ScrollArea className="flex-1 max-h-[60vh] overflow-y-auto p-6">
                              <div className="space-y-4">
                                {popularPeople.map(person => (
                                  <div key={person.id} className="p-4 bg-black/40 rounded-2xl border border-white/5 hover:border-orange-600/20 transition-all group">
                                    <div className="flex items-center justify-between mb-4">
                                      <div className="flex items-center gap-3">
                                        <UserAvatar user={person} size="md" showAdminBadge={false} />
                                        <p className="text-sm font-black text-white italic tracking-tight uppercase truncate max-w-[120px]">{person.name}</p>
                                      </div>
                                      <div className="flex gap-1">
                                        <Button 
                                          variant="ghost" 
                                          size="sm" 
                                          className="h-8 w-8 p-0 text-red-500 hover:bg-red-500/10 group-hover:bg-red-500/5" 
                                          onClick={() => handleDeletePopularPerson(person.id)}
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </Button>
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2">
                                      <button 
                                        onClick={() => handleTogglePopularField(person.id, 'isPopular', !person.isPopular)}
                                        className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border transition-all ${
                                          person.isPopular 
                                            ? 'bg-orange-600/10 border-orange-600/30 text-orange-500' 
                                            : 'bg-black/20 border-white/5 text-gray-600 hover:border-white/10'
                                        }`}
                                      >
                                        <span className="text-[8px] font-black uppercase italic tracking-tighter">Popular</span>
                                      </button>
                                      <button 
                                        onClick={() => handleTogglePopularField(person.id, 'isMostPopular', !person.isMostPopular)}
                                        className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border transition-all ${
                                          person.isMostPopular 
                                            ? 'bg-red-600/10 border-red-600/30 text-red-500' 
                                            : 'bg-black/20 border-white/5 text-gray-600 hover:border-white/10'
                                        }`}
                                      >
                                        <span className="text-[8px] font-black uppercase italic tracking-tighter">Top operative</span>
                                      </button>
                                      <button 
                                        onClick={() => handleTogglePopularField(person.id, 'verified', !person.verified)}
                                        className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border transition-all ${
                                          person.verified 
                                            ? 'bg-blue-600/10 border-blue-600/30 text-blue-500' 
                                            : 'bg-black/20 border-white/5 text-gray-600 hover:border-white/10'
                                        }`}
                                      >
                                        <span className="text-[8px] font-black uppercase italic tracking-tighter">Verified</span>
                                      </button>
                                    </div>
                                  </div>
                                ))}
                                {popularPeople.length === 0 && (
                                  <div className="text-center py-20 text-gray-700 italic uppercase font-mono border border-dashed border-white/10 rounded-2xl">
                                    Recognition Intelligence Null
                                  </div>
                                )}
                              </div>
                            </ScrollArea>
                          </div>
                        </div>
                      </DialogContent>

                    </Dialog>
                  )}
                </div>

                <div className="p-6 bg-black/30 rounded-2xl border border-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${salarySystemEnabled ? "bg-green-600/20 text-green-500" : "bg-zinc-800 text-gray-500"}`}>
                      <Banknote className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white">Salary / Earnings System</h3>
                      <p className="text-sm text-gray-500">Manage monthly earnings for verified operatives.</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <Button
                      variant={salarySystemEnabled ? "default" : "outline"}
                      className={salarySystemEnabled ? "bg-green-600 hover:bg-green-700" : "border-white/10"}
                      onClick={() => handleToggleSalarySystem(!salarySystemEnabled)}
                    >
                      {salarySystemEnabled ? "ON" : "OFF"}
                    </Button>

                    {salarySystemEnabled && (
                      <Dialog open={showSalaryManager} onOpenChange={setShowSalaryManager}>
                        <DialogTrigger render={<Button className="bg-orange-600 hover:bg-orange-700">Manage Salaries</Button>} />
                      <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[1000px] w-[95%] max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl shadow-2xl">
                        <DialogHeader className="p-6 md:p-8 pb-3 border-b border-white/5 flex-shrink-0">
                          <DialogTitle className="text-3xl font-black text-white tracking-tighter uppercase italic">Manage Operative Salaries</DialogTitle>
                          <DialogDescription className="text-gray-400 font-medium font-mono text-xs mt-1">Set and update monthly earnings for verified field agents.</DialogDescription>
                        </DialogHeader>
                        <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-orange-600/20">
                          <div className="p-6 md:p-8 space-y-4 pb-[100px]">
                            {users.filter(u => u.verified).map(u => (
                                <div key={u.id} className="p-4 md:p-6 bg-black/40 rounded-2xl border border-white/5 flex flex-col lg:flex-row lg:items-center justify-between gap-6 hover:border-orange-600/20 transition-all group">
                                  <div className="flex items-center gap-4 min-w-[300px]">
                                    <UserAvatar user={u} size="lg" showAdminBadge={true} />
                                    <div className="truncate">
                                      <p className="text-lg font-black text-white truncate italic tracking-tight group-hover:text-orange-500 transition-colors uppercase">{u.displayName || (u.role === "admin" || u.role === "owner" ? "ADMIN" : u.name)}</p>
                                      <p className="text-xs text-gray-600 truncate font-mono italic">{u.email}</p>
                                    </div>
                                  </div>
                                  
                                  <div className="flex-1 flex flex-col sm:flex-row items-end sm:items-center gap-4">
                                    <div className="w-full sm:flex-1 space-y-2">
                                      <Label className="text-[10px] uppercase text-gray-600 font-black tracking-widest ml-1 italic">Monthly Bounty</Label>
                                      <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-orange-600 font-black text-sm italic">৳</span>
                                        <Input 
                                          type="number"
                                          placeholder="00.00"
                                          className="bg-black/50 border-white/10 h-12 pl-10 text-white focus:border-orange-600/50 transition-all font-mono font-bold rounded-xl"
                                          defaultValue={u.salary || 0}
                                          onBlur={(e) => handleUpdateSalary(u.id, Number(e.target.value), u.salaryNote || "")}
                                        />
                                      </div>
                                    </div>
                                    <div className="w-full sm:flex-[1.5] space-y-2">
                                      <Label className="text-[10px] uppercase text-gray-600 font-black tracking-widest ml-1 italic">Tactical Note</Label>
                                      <Input 
                                        placeholder="Add mission brief..."
                                        className="bg-black/50 border-white/10 h-12 text-white focus:border-orange-600/50 transition-all font-mono italic font-bold rounded-xl"
                                        defaultValue={u.salaryNote || ""}
                                        onBlur={(e) => handleUpdateSalary(u.id, u.salary || 0, e.target.value)}
                                      />
                                    </div>
                                  </div>
                                </div>
                              ))}
                              {users.filter(u => u.verified).length === 0 && (
                              <div className="text-center py-20 bg-black/20 rounded-2xl border border-dashed border-white/10 italic">
                                <Banknote className="w-16 h-16 text-gray-800 mx-auto mb-4 opacity-10" />
                                <p className="text-gray-600 font-black uppercase tracking-widest text-xs">Intelligence Void: No verified field agents detected.</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </DialogContent>
                      </Dialog>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="users">
          <Card className="bg-zinc-900/50 border-white/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle>User Management</CardTitle>
                <CardDescription>Manage user access and roles.</CardDescription>
              </div>
              <div className="w-full max-w-sm pl-4">
                <Input
                  placeholder="Search username or email..."
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  className="bg-black/50 border-white/10 h-9"
                />
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px] pr-4">
                <div className="space-y-4">
                  {users
                    .filter(u => {
                      const query = userSearchQuery.toLowerCase();
                      const name = (u.displayName || u.name || "").toLowerCase();
                      const email = (u.email || "").toLowerCase();
                      return name.includes(query) || email.includes(query);
                    })
                    .map(u => {
                    const isOwner = u.role === "owner";
                    const isAdmin = u.role === "admin";
                    const currentUserIsOwner = profile?.role === "owner" || profile?.email === "rockg4126@gmail.com";
                    const currentUserIsAdmin = profile?.role === "admin" || profile?.email === "rockg6065@gmail.com";
                    
                    // Admin cannot change Owner's role
                    const canChangeRole = currentUserIsOwner || (currentUserIsAdmin && !isOwner);
                    
                    return (
                      <div key={u.id} className="p-4 bg-black/30 rounded-xl border border-white/5 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <UserAvatar user={u} size="md" showAdminBadge={true} />
                          <div>
                            <h3 className="font-bold text-white">{u.displayName || (isAdmin ? "ADMIN" : u.name)}</h3>
                            <p className="text-sm text-gray-400">{u.email}</p>
                            <Badge variant="outline" className={`mt-1 text-[10px] uppercase tracking-widest border-white/5 ${
                              isOwner ? "text-purple-500 border-purple-500/20 bg-purple-500/5" :
                              isAdmin ? "text-orange-500 border-orange-500/20 bg-orange-500/5" :
                              u.role === "member" ? "text-blue-500 border-blue-500/20 bg-blue-500/5" :
                              "text-gray-500"
                            }`}>
                              {u.role || "user"}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="flex flex-col items-end gap-2">
                            <select 
                              className="bg-zinc-900 border border-white/10 rounded px-2 py-1 text-xs text-white disabled:opacity-50 disabled:cursor-not-allowed"
                              value={u.role || "user"}
                              onChange={(e) => handleUpdateUserRole(u.id, e.target.value)}
                              disabled={!canChangeRole}
                            >
                              <option value="owner" disabled={!currentUserIsOwner}>Owner</option>
                              <option value="admin">Admin</option>
                              <option value="member">Member</option>
                              <option value="user">User</option>
                            </select>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="border-white/10 text-white hover:bg-white/5"
                              onClick={() => setViewingUserDetails(u)}
                            >
                              Details
                            </Button>

                            {/* Suspend Toggle - Only show if current user is owner OR target is not owner */}
                            {(currentUserIsOwner || !isOwner) && (
                              u.status === "active" ? (
                                <Button variant="outline" size="sm" className="border-red-900/50 text-red-500 hover:bg-red-900/20" onClick={() => handleUpdateUserStatus(u.id, "suspended")}>
                                  <UserMinus className="w-4 h-4" />
                                </Button>
                              ) : (
                                <Button variant="outline" size="sm" className="border-green-900/50 text-green-500 hover:bg-green-900/20" onClick={() => handleUpdateUserStatus(u.id, "active")}>
                                  <UserCheck className="w-4 h-4" />
                                </Button>
                              )
                            )}

                            {/* Delete Button - Only show if current user is owner OR target is not owner */}
                            {(currentUserIsOwner || !isOwner) && (
                              <Button variant="outline" size="sm" className="border-red-900/50 text-red-500 hover:bg-red-900/20" onClick={() => handleDeleteUser(u.id)}>
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                            
                            <Badge className={u.status === "active" ? "bg-green-600/20 text-green-500" : "bg-red-600/20 text-red-500"}>
                              {u.status}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Teams Tab */}
        <TabsContent value="teams">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <Card className="bg-zinc-900/50 border-white/10 lg:col-span-1 h-fit">
              <CardHeader>
                <CardTitle>Create Team</CardTitle>
                <CardDescription>Add a new team to the protocol.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Team Name</Label>
                  <Input 
                    placeholder="Alpha Squad" 
                    className="bg-black/50 border-white/10"
                    value={newTeam.name}
                    onChange={e => setNewTeam({...newTeam, name: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Input 
                    placeholder="Team mission details..." 
                    className="bg-black/50 border-white/10"
                    value={newTeam.description}
                    onChange={e => setNewTeam({...newTeam, description: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Image URL</Label>
                  <Input 
                    placeholder="https://..." 
                    className="bg-black/50 border-white/10"
                    value={newTeam.imageUrl}
                    onChange={e => setNewTeam({...newTeam, imageUrl: e.target.value})}
                  />
                </div>
                <Button className="w-full bg-orange-600 hover:bg-orange-700" onClick={handleAddTeam}>
                  <Plus className="w-4 h-4 mr-2" /> Create Team
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-white/10 lg:col-span-2">
              <CardHeader>
                <CardTitle>Existing Teams</CardTitle>
                <CardDescription>Manage active teams in the system.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {teams.map(team => (
                    <div key={team.id} className="p-4 bg-black/30 rounded-xl border border-white/5 flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-white">{team.name}</h3>
                        <div className="flex items-center gap-2">
                          <Dialog open={editingTeam?.id === team.id} onOpenChange={(open) => !open && setEditingTeam(null)}>
                            <DialogTrigger render={<Button variant="ghost" size="sm" className="text-orange-500 hover:bg-orange-500/10" onClick={() => setEditingTeam(team)} />}>
                              <Settings className="w-4 h-4" />
                            </DialogTrigger>
                            <DialogContent className="bg-zinc-950 border-white/10 text-white">
                              <DialogHeader>
                                <DialogTitle>Edit Team</DialogTitle>
                                <DialogDescription>Update team details.</DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4 py-4">
                                <div className="space-y-2">
                                  <Label>Team Name</Label>
                                  <Input 
                                    className="bg-black/50 border-white/10"
                                    value={editingTeam?.name || ""}
                                    onChange={e => setEditingTeam({...editingTeam, name: e.target.value})}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label>Description</Label>
                                  <Input 
                                    className="bg-black/50 border-white/10"
                                    value={editingTeam?.description || ""}
                                    onChange={e => setEditingTeam({...editingTeam, description: e.target.value})}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label>Image URL</Label>
                                  <Input 
                                    className="bg-black/50 border-white/10"
                                    value={editingTeam?.imageUrl || ""}
                                    onChange={e => setEditingTeam({...editingTeam, imageUrl: e.target.value})}
                                  />
                                </div>

                                {/* Fake Users Management */}
                                <div className="space-y-4 pt-4 border-t border-white/5">
                                  <div className="flex items-center justify-between">
                                    <Label className="text-orange-500 font-bold">Fake Users (Social Proof)</Label>
                                    <Button 
                                      variant="outline" 
                                      size="sm" 
                                      className="h-7 text-[10px] border-orange-600/30 text-orange-500"
                                      onClick={() => {
                                        const fakeUsers = editingTeam.fakeUsers || [];
                                        setEditingTeam({
                                          ...editingTeam,
                                          fakeUsers: [...fakeUsers, { name: "", photoURL: "" }]
                                        });
                                      }}
                                    >
                                      <Plus className="w-3 h-3 mr-1" /> Add Fake User
                                    </Button>
                                  </div>
                                  <div className="space-y-3">
                                    {(editingTeam?.fakeUsers || []).map((fu: any, idx: number) => (
                                      <div key={idx} className="flex gap-2 items-start">
                                        <div className="flex-1 space-y-2">
                                          <Input 
                                            placeholder="Name"
                                            className="bg-black/30 border-white/5 h-8 text-xs"
                                            value={fu.name}
                                            onChange={e => {
                                              const newFakeUsers = [...editingTeam.fakeUsers];
                                              newFakeUsers[idx].name = e.target.value;
                                              setEditingTeam({ ...editingTeam, fakeUsers: newFakeUsers });
                                            }}
                                          />
                                          <Input 
                                            placeholder="Photo URL"
                                            className="bg-black/30 border-white/5 h-8 text-xs"
                                            value={fu.photoURL}
                                            onChange={e => {
                                              const newFakeUsers = [...editingTeam.fakeUsers];
                                              newFakeUsers[idx].photoURL = e.target.value;
                                              setEditingTeam({ ...editingTeam, fakeUsers: newFakeUsers });
                                            }}
                                          />
                                        </div>
                                        <Button 
                                          variant="ghost" 
                                          size="sm" 
                                          className="text-red-500 hover:bg-red-500/10 h-8 w-8 p-0"
                                          onClick={() => {
                                            const newFakeUsers = editingTeam.fakeUsers.filter((_: any, i: number) => i !== idx);
                                            setEditingTeam({ ...editingTeam, fakeUsers: newFakeUsers });
                                          }}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </Button>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                              <DialogFooter>
                                <Button className="bg-orange-600 hover:bg-orange-700" onClick={handleUpdateTeam}>
                                  Save Changes
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                          <Button variant="ghost" size="sm" className="text-red-500 hover:bg-red-500/10" onClick={() => handleDeleteTeam(team.id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-400 line-clamp-2">{team.description}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Rules Tab */}
        <TabsContent value="rules">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <Card className="bg-zinc-900/50 border-white/10 lg:col-span-1 h-fit">
              <CardHeader>
                <CardTitle>Add Protocol Rule</CardTitle>
                <CardDescription>Manually define rules in all three languages.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-xs text-gray-500 uppercase">English Version</Label>
                    <Input 
                      placeholder="e.g. Must be active daily" 
                      className="bg-black/50 border-white/10"
                      value={newRuleEn}
                      onChange={e => setNewRuleEn(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-gray-500 uppercase">Bangla Version</Label>
                    <Input 
                      placeholder="উদা: প্রতিদিন সক্রিয় থাকতে হবে" 
                      className="bg-black/50 border-white/10"
                      value={newRuleBn}
                      onChange={e => setNewRuleBn(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-gray-500 uppercase">Hindi Version</Label>
                    <Input 
                      placeholder="उदा: प्रतिदिन सक्रिय रहना चाहिए" 
                      className="bg-black/50 border-white/10"
                      value={newRuleHi}
                      onChange={e => setNewRuleHi(e.target.value)}
                    />
                  </div>
                </div>
                <Button 
                  className="w-full bg-orange-600 hover:bg-orange-700" 
                  onClick={handleAddRule}
                >
                  <Plus className="w-4 h-4 mr-2" /> Add Rule
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-white/10 lg:col-span-2">
              <CardHeader>
                <CardTitle>System Rules</CardTitle>
                <CardDescription>Current rules displayed to applicants.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {rules.map((rule, i) => (
                    <div key={rule.id} className="p-4 bg-black/30 rounded-xl border border-white/5 flex items-center justify-between">
                      <div className="flex gap-4 items-center">
                        <span className="text-orange-600 font-bold">{i + 1}.</span>
                        <div className="space-y-1">
                          <p className="text-gray-300">{rule.text_en || rule.content}</p>
                          <div className="flex gap-2">
                            {rule.text_bn && <Badge variant="outline" className="text-[10px] py-0 h-4 border-white/5 text-gray-500">BN</Badge>}
                            {rule.text_hi && <Badge variant="outline" className="text-[10px] py-0 h-4 border-white/5 text-gray-500">HI</Badge>}
                          </div>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" className="text-red-500 hover:bg-red-500/10" onClick={() => handleDeleteRule(rule.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="member_rules">
          <Card className="bg-zinc-900/50 border-white/10">
            <CardHeader>
              <CardTitle>Member Rules System</CardTitle>
              <CardDescription>Assign personalized protocol rules to verified operatives.</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px] pr-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {users
                    .filter(u => u.isVerified === true && u.teamId)
                    .map((user) => {
                      const userRule = memberRules.find(r => r.userId === user.id);
                      return (
                        <Card key={user.id} className="bg-black/40 border-white/5 hover:border-orange-600/20 transition-all group">
                          <CardHeader className="p-4 pb-2">
                            <div className="flex items-center gap-3">
                              <UserAvatar user={user} size="md" showAdminBadge={false} />
                              <div className="min-w-0">
                                <CardTitle className="text-sm truncate text-white">{user.displayName || user.email?.split('@')[0]}</CardTitle>
                                <CardDescription className="text-[10px] truncate text-gray-500">{user.email}</CardDescription>
                              </div>
                            </div>
                          </CardHeader>
                          <CardContent className="p-4 pt-2 space-y-3">
                            <div className="flex flex-wrap gap-1">
                              {(['english', 'bangla', 'hindi'] as const).map((lang) => (
                                <Button
                                  key={lang}
                                  variant="outline"
                                  size="sm"
                                  className={`h-7 px-2 text-[10px] uppercase tracking-wider border-white/10 ${
                                    userRule?.[lang] ? 'text-green-500 border-green-500/20 bg-green-500/5' : 'text-gray-500'
                                  }`}
                                  onClick={() => {
                                    setSelectedRuleUser(user);
                                    setRuleModalLang(lang);
                                    setRuleModalText(userRule?.[lang] || "");
                                    setRuleModalOpen(true);
                                  }}
                                >
                                  {lang.substring(0, 2)}
                                </Button>
                              ))}
                            </div>
                            <Button 
                              variant="outline"
                              size="sm" 
                              className="w-full h-8 text-[10px] font-bold uppercase tracking-widest border-orange-600/30 text-orange-500 hover:bg-orange-600/10"
                              onClick={() => {
                                setSelectedRuleUser(user);
                                setRuleModalLang('english');
                                setRuleModalText(userRule?.english || "");
                                setRuleModalOpen(true);
                              }}
                            >
                              Setup Rules
                            </Button>
                          </CardContent>
                          <CardFooter className="p-4 pt-0 flex justify-between items-center border-t border-white/5 mt-2">
                            <p className="text-[9px] text-gray-600 italic">
                              {userRule?.updatedAt ? `Updated: ${new Date(userRule.updatedAt.seconds * 1000).toLocaleDateString()}` : "No rules"}
                            </p>
                            {userRule && (
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="text-red-500 hover:bg-red-500/10 h-6 w-6 p-0"
                                onClick={() => handleDeleteMemberRule(user.id)}
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            )}
                          </CardFooter>
                        </Card>
                      );
                    })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          <Dialog open={ruleModalOpen} onOpenChange={setRuleModalOpen}>
            <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[1000px] w-[95%] max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl shadow-2xl">
              <DialogHeader className="p-4 md:px-8 md:py-4 border-b border-white/5 flex-shrink-0">
                <DialogTitle className="text-[18px] font-semibold text-white tracking-tight uppercase italic flex items-center gap-3">
                  <Shield className="w-5 h-5 text-orange-600" />
                  Protocol Definition: {selectedRuleUser?.displayName}
                </DialogTitle>
                <DialogDescription className="text-gray-400 font-medium font-mono text-[10px] mt-0.5">
                  Define specific operative guidelines in <span className="text-orange-500 font-bold uppercase tracking-widest">{ruleModalLang}</span>.
                </DialogDescription>
              </DialogHeader>
              <div className="flex-1 flex flex-col p-6 md:p-8 space-y-4 overflow-y-auto scrollbar-thin scrollbar-thumb-orange-600/20">
                <div className="flex-none flex gap-2 p-1 bg-zinc-900/50 rounded-xl border border-white/5">
                  {(['english', 'bangla', 'hindi'] as const).map((lang) => (
                    <Button
                      key={lang}
                      variant="ghost"
                      size="sm"
                      className={`flex-1 text-[13px] font-black uppercase tracking-widest h-9 transition-all rounded-lg italic ${
                        ruleModalLang === lang 
                          ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20' 
                          : 'text-gray-600 hover:text-white hover:bg-white/5 font-bold'
                      }`}
                      onClick={() => {
                        const userRule = memberRules.find(r => r.userId === selectedRuleUser?.id);
                        setRuleModalLang(lang);
                        setRuleModalText(userRule?.[lang] || "");
                      }}
                    >
                      {lang}
                    </Button>
                  ))}
                </div>
                <div className="flex-1 flex flex-col space-y-2 min-h-0">
                  <div className="flex items-center justify-between px-2 flex-none">
                    <Label className="text-[10px] font-black text-gray-600 uppercase tracking-widest italic">Intelligence Payload</Label>
                    <span className="text-[10px] text-orange-600 font-mono italic font-black uppercase">{ruleModalText.length} Bytes</span>
                  </div>
                  <textarea
                    className="flex-1 w-full min-h-[300px] bg-black/40 border border-white/10 rounded-2xl p-6 text-sm text-gray-200 focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600/50 outline-none resize-none font-mono leading-relaxed transition-all shadow-inner"
                    placeholder={`Input tactical guidelines for operative ${selectedRuleUser?.displayName}...`}
                    value={ruleModalText}
                    onChange={(e) => setRuleModalText(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter className="p-4 border-t border-white/5 flex-shrink-0">
                <Button 
                  className="w-full bg-orange-600 hover:bg-orange-700 h-12 font-black uppercase tracking-widest rounded-xl italic transition-all shadow-2xl shadow-orange-600/20"
                  onClick={async () => {
                    if (!selectedRuleUser) return;
                    const userRule = memberRules.find(r => r.userId === selectedRuleUser.id);
                    const en = ruleModalLang === 'english' ? ruleModalText : (userRule?.english || "");
                    const bn = ruleModalLang === 'bangla' ? ruleModalText : (userRule?.bangla || "");
                    const hi = ruleModalLang === 'hindi' ? ruleModalText : (userRule?.hindi || "");
                    
                    await handleSaveMemberRule(selectedRuleUser.id, en, bn, hi);
                    setRuleModalOpen(false);
                  }}
                >
                  Verify & Secure Payload
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* Mail Tab */}
        <TabsContent value="mail">
          <Card className="bg-zinc-900/50 border-white/10">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Mail & Notifications</CardTitle>
                <CardDescription>Review leave requests and system notifications.</CardDescription>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className="border-red-900/50 text-red-500 hover:bg-red-900/20 gap-2"
                onClick={handleDeleteAllNotifications}
              >
                <Trash2 className="w-4 h-4" /> Master Delete
              </Button>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px] pr-4">
                <div className="space-y-4">
                  {leaveRequests.map((request) => (
                    <div key={request.id} className="p-6 bg-black/30 rounded-xl border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="flex items-start gap-4">
                        <UserAvatar 
                          user={{ 
                            displayName: request.userName, 
                            email: request.userEmail, 
                            uid: request.userId,
                            photoURL: request.userPhoto,
                            role: "user" // We don't have role here usually but UserAvatar will handle fallback
                          }} 
                          size="md" 
                          showAdminBadge={false} 
                        />
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-white text-lg">{request.userName || (request.userEmail === "rockg6065@gmail.com" ? "ADMIN" : "")}</h3>
                            <Badge className={
                              request.status === "approved" ? "bg-green-600/20 text-green-500 border-green-500/20" :
                              request.status === "rejected" ? "bg-red-600/20 text-red-500 border-red-500/20" :
                              "bg-orange-600/20 text-orange-500 border-orange-600/20"
                            }>
                              {request.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-400">{request.userEmail}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <Badge variant="outline" className="text-[10px] uppercase tracking-widest border-white/10 text-gray-500">
                              LEAVE REQUEST: {request.teamName}
                            </Badge>
                            <span className="text-[10px] text-gray-500 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> 
                              {request.createdAt?.seconds ? new Date(request.createdAt.seconds * 1000).toLocaleString() : "Just now"}
                            </span>
                          </div>
                          <p className="text-sm text-gray-300 mt-3 bg-black/20 p-3 rounded-lg border border-white/5 italic">
                            "{request.reason}"
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {request.status === "pending" && (
                          <>
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 gap-2"
                              onClick={() => handleUpdateLeaveRequestStatus(request, "approved")}
                            >
                              <CheckCircle2 className="w-4 h-4" /> Approve
                            </Button>
                            <Button 
                              size="sm" 
                              variant="destructive" 
                              className="gap-2"
                              onClick={() => handleUpdateLeaveRequestStatus(request, "rejected")}
                            >
                              <XCircle className="w-4 h-4" /> Reject
                            </Button>
                          </>
                        )}
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="border-red-900/50 text-red-500 hover:bg-red-900/20"
                          onClick={() => handleDeleteLeaveRequest(request.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {leaveRequests.length === 0 && (
                    <div className="text-center py-20 text-gray-500">
                      No requests found.
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
        </Tabs>

        <Dialog open={!!viewingUserDetails} onOpenChange={(open) => !open && setViewingUserDetails(null)}>
          <DialogContent className="bg-zinc-950 border-white/10 text-white sm:max-w-[900px] w-[95%] rounded-2xl shadow-2xl p-0 overflow-hidden flex flex-col h-[90vh] max-h-[90vh]">
            <DialogHeader className="p-6 md:p-8 pb-3 border-b border-white/5 flex-none block">
              <DialogTitle className="text-2xl font-black uppercase italic tracking-tighter text-white flex items-center gap-3">
                <Shield className="w-6 h-6 text-orange-600" />
                Operative Profile: {viewingUserDetails?.displayName || (viewingUserDetails?.role === "admin" || viewingUserDetails?.role === "owner" ? "ADMIN" : viewingUserDetails?.name)}
              </DialogTitle>
              <DialogDescription className="font-mono text-[10px] text-gray-400">Tactical verification analysis and credential review.</DialogDescription>
            </DialogHeader>
            
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              <div className="p-6 md:p-8 space-y-6">
                <div className="space-y-4">
                <div className="p-5 bg-black/40 rounded-2xl border border-white/5 space-y-4">
                  <Label className="text-[10px] uppercase font-black tracking-widest text-gray-600 block italic">Operative Identity</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <p className="text-[9px] text-gray-500 uppercase font-black tracking-widest">Full Name</p>
                      <p className="text-sm font-black text-white italic truncate group-hover:text-orange-500 transition-colors uppercase">{viewingUserDetails?.displayName || (viewingUserDetails?.role === "admin" || viewingUserDetails?.role === "owner" ? "ADMIN" : viewingUserDetails?.name)}</p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[9px] text-gray-500 uppercase font-black tracking-widest">Email Address</p>
                      <p className="text-xs font-mono text-gray-300 truncate italic">{viewingUserDetails?.email}</p>
                    </div>
                  </div>
                </div>

                {/* Team History Selector */}
                <div className="p-5 bg-black/40 rounded-2xl border border-white/5 space-y-4">
                  <Label className="text-[10px] uppercase font-black tracking-widest text-orange-600 block italic">Application History (By Team)</Label>
                  <div className="flex flex-wrap gap-2">
                    {userVerificationHistory.map((item) => (
                      <Button
                        key={item.id}
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedHistoryItem(item)}
                        className={`h-auto py-2 px-3 flex flex-col items-start gap-1 border-white/10 ${
                          selectedHistoryItem?.id === item.id 
                            ? "bg-orange-600/20 border-orange-600 text-orange-500" 
                            : "bg-black/40 text-gray-400 hover:bg-white/5"
                        }`}
                      >
                        <span className="text-[10px] font-black uppercase italic tracking-tighter">{item.teamName}</span>
                        <span className="text-[8px] font-mono opacity-60">
                          {item.verifiedAt 
                            ? (typeof item.verifiedAt === 'string' 
                                ? new Date(item.verifiedAt).toLocaleDateString() 
                                : (item.verifiedAt.seconds 
                                    ? new Date(item.verifiedAt.seconds * 1000).toLocaleDateString() 
                                    : "No Date"))
                            : "No Date"}
                        </span>
                      </Button>
                    ))}
                    {userVerificationHistory.length === 0 && (
                      <p className="text-xs text-gray-600 italic">No historical records found for this operative.</p>
                    )}
                  </div>
                </div>

                {selectedHistoryItem && (
                  <div className="p-5 bg-black/40 rounded-2xl border border-orange-600/20 space-y-6 animate-in fade-in slide-in-from-top-2">
                    <div className="space-y-4 pb-4 border-b border-white/5">
                      <div className="flex items-center justify-between">
                        <Label className="text-[10px] uppercase font-black tracking-widest text-orange-600 block italic">Team Details</Label>
                        <Badge className="bg-orange-600/10 text-orange-500 border-orange-600/20 text-[10px] font-black italic">
                          {selectedHistoryItem.teamName}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <p className="text-[8px] text-gray-500 uppercase font-bold tracking-widest">Applied Date</p>
                          <p className="text-[10px] text-gray-300 font-mono">
                            {selectedHistoryItem.appliedAt 
                              ? (typeof selectedHistoryItem.appliedAt === 'string' 
                                  ? new Date(selectedHistoryItem.appliedAt).toLocaleString() 
                                  : (selectedHistoryItem.appliedAt.seconds 
                                      ? new Date(selectedHistoryItem.appliedAt.seconds * 1000).toLocaleString() 
                                      : "N/A"))
                              : "N/A"}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[8px] text-gray-500 uppercase font-bold tracking-widest">Verified Date</p>
                          <p className="text-[10px] text-gray-300 font-mono">
                            {selectedHistoryItem.verifiedAt 
                              ? (typeof selectedHistoryItem.verifiedAt === 'string' 
                                  ? new Date(selectedHistoryItem.verifiedAt).toLocaleString() 
                                  : (selectedHistoryItem.verifiedAt.seconds 
                                      ? new Date(selectedHistoryItem.verifiedAt.seconds * 1000).toLocaleString() 
                                      : "N/A"))
                              : "N/A"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <p className="text-[9px] text-gray-500 uppercase font-black tracking-widest">Face Verification</p>
                        {selectedHistoryItem.externalImageLink ? (
                          <a 
                            href={selectedHistoryItem.externalImageLink} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 text-xs text-orange-500 hover:text-orange-400 font-black italic transition-all group w-fit"
                          >
                            <div className="w-8 h-8 rounded-lg bg-orange-600/10 flex items-center justify-center group-hover:bg-orange-600 group-hover:text-white transition-all">
                              <ExternalLink className="w-4 h-4" />
                            </div>
                            VERIFY IMAGE
                          </a>
                        ) : (
                          <div className="flex items-center gap-2.5 text-xs text-gray-600 italic font-bold">
                            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                              <XCircle className="w-4 h-4" />
                            </div>
                            NOT STORED
                          </div>
                        )}
                      </div>
                      <div className="space-y-3">
                        <p className="text-[9px] text-gray-500 uppercase font-black tracking-widest">Signature Verification</p>
                        {selectedHistoryItem.externalSignatureLink ? (
                          <a 
                            href={selectedHistoryItem.externalSignatureLink} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 text-xs text-orange-500 hover:text-orange-400 font-black italic transition-all group w-fit"
                          >
                            <div className="w-8 h-8 rounded-lg bg-orange-600/10 flex items-center justify-center group-hover:bg-orange-600 group-hover:text-white transition-all">
                              <ExternalLink className="w-4 h-4" />
                            </div>
                            VERIFY SIGNATURE
                          </a>
                        ) : (
                          <div className="flex items-center gap-2.5 text-xs text-gray-600 italic font-bold">
                            <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                              <XCircle className="w-4 h-4" />
                            </div>
                            NOT STORED
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-white/5">
                      <p className="text-[9px] text-gray-500 uppercase font-black tracking-widest">Rules Agreement Status</p>
                      <div className="flex flex-col gap-2">
                        {selectedHistoryItem.rulesAcceptedText ? (
                          <div className="flex items-center gap-2 text-[10px] text-green-500 font-bold italic">
                            <CheckCircle2 className="w-3 h-3" />
                            PROTOCOL RULES ACCEPTED
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-[10px] text-gray-600 font-bold italic">
                            <XCircle className="w-3 h-3" />
                            PROTOCOL RULES NOT LOGGED
                          </div>
                        )}
                        {selectedHistoryItem.memberRulesAcceptedText ? (
                          <div className="flex items-center gap-2 text-[10px] text-green-500 font-bold italic">
                            <CheckCircle2 className="w-3 h-3" />
                            MEMBER RULES ACCEPTED
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              </div>
            </div>

            <DialogFooter className="p-6 border-t border-white/5 flex-none block">
              <Button 
                variant="outline"
                className="w-full h-12 border-white/10 text-gray-500 hover:bg-white/5 font-black uppercase tracking-widest rounded-xl transition-all"
                onClick={() => setViewingUserDetails(null)}
              >
                Close Profile
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Rank Modal */}
        <Dialog open={rankModalOpen} onOpenChange={setRankModalOpen}>
          <DialogContent className="bg-zinc-950 border-white/10 text-white max-w-md rounded-[2.5rem] shadow-2xl p-0 overflow-hidden">
            <div className="max-h-[80vh] overflow-y-auto scrollbar-thin scrollbar-thumb-orange-600/20">
              <div className="p-8 space-y-8">
                <DialogHeader className="p-0 text-left">
                  <DialogTitle className="text-3xl font-black italic uppercase tracking-tighter text-white">Assign Protocol Standing</DialogTitle>
                  <DialogDescription className="text-gray-500 font-mono text-[10px] italic mt-1 uppercase tracking-widest">
                    Configure prestige level for operative: <span className="text-orange-500 font-bold">{selectedRankUser?.displayName}</span>
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-8">
                  {/* Type Selection */}
                  <div className="space-y-4">
                    <Label className="text-[10px] font-black uppercase text-gray-600 tracking-widest ml-1 italic flex items-center gap-2">
                      <div className="w-1 h-1 rounded-full bg-orange-600" /> Standing Classification
                    </Label>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { type: 'green', label: 'Green', color: 'bg-green-600', hover: 'hover:border-green-600/30' },
                        { type: 'yellow', label: 'Yellow', color: 'bg-yellow-600', hover: 'hover:border-yellow-600/30' },
                        { type: 'red', label: 'Red', color: 'bg-red-600', hover: 'hover:border-red-600/30' }
                      ].map((r) => (
                        <button
                          key={r.type}
                          onClick={() => setNewRankType(r.type as any)}
                          className={`flex flex-col items-center justify-center p-5 rounded-3xl border transition-all relative group/btn ${
                            newRankType === r.type 
                              ? `bg-${r.type === 'green' ? 'green' : r.type === 'yellow' ? 'yellow' : 'red'}-600/10 border-${r.type === 'green' ? 'green' : r.type === 'yellow' ? 'yellow' : 'red'}-500/40 text-${r.type === 'green' ? 'green' : r.type === 'yellow' ? 'yellow' : 'red'}-500 shadow-lg shadow-${r.type === 'green' ? 'green' : r.type === 'yellow' ? 'yellow' : 'red'}-600/5` 
                              : `bg-black/40 border-white/5 text-gray-500 ${r.hover}`
                          }`}
                        >
                          <div className={`w-3 h-3 rounded-full mb-3 ${r.color} ${newRankType === r.type ? 'ring-4 ring-offset-4 ring-offset-black ring-current scale-110 shadow-lg' : 'opacity-40'} transition-all`} />
                          <span className="text-[10px] font-black uppercase italic tracking-tighter">{r.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Star Selection */}
                  <div className="space-y-4">
                    <Label className="text-[10px] font-black uppercase text-gray-600 tracking-widest ml-1 italic flex items-center gap-2">
                       <div className="w-1 h-1 rounded-full bg-orange-600" /> Prestige Rating
                    </Label>
                    <div className="grid grid-cols-3 gap-3">
                      {[1, 2, 3].map((star) => (
                        <button
                          key={star}
                          onClick={() => setNewRankStars(star)}
                          className={`flex flex-col items-center justify-center p-5 rounded-3xl border transition-all group/star ${
                            newRankStars === star 
                              ? 'bg-orange-600/10 border-orange-600/40 text-orange-500 shadow-lg shadow-orange-600/5' 
                              : 'bg-black/40 border-white/5 text-gray-500 hover:border-white/10'
                        }`}
                      >
                        <div className="flex gap-1 mb-3">
                          {Array.from({ length: 3 }).map((_, i) => (
                            <Star key={i} className={`w-4 h-4 transition-all ${i < star ? 'fill-current scale-110' : 'text-zinc-800'}`} />
                          ))}
                        </div>
                        <span className="text-[10px] font-black uppercase italic tracking-tighter">{star} {star === 1 ? 'Star' : 'Stars'}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reason */}
                <div className="space-y-4">
                  <Label className="text-[10px] font-black uppercase text-gray-600 tracking-widest ml-1 italic flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-orange-600" /> Protocol Footnote
                  </Label>
                  <textarea 
                    placeholder="Intelligence justification for standing..." 
                    className="w-full bg-black/40 border border-white/5 h-24 text-xs font-mono font-bold p-4 rounded-3xl focus:border-orange-600/50 outline-none transition-all resize-none shadow-inner"
                    value={newRankReason}
                    onChange={(e) => setNewRankReason(e.target.value)}
                  />
                </div>
              </div>

              <Button 
                className="w-full bg-orange-600 hover:bg-orange-700 h-14 text-white font-black uppercase italic tracking-widest rounded-3xl shadow-xl shadow-orange-600/20 group transition-all active:scale-[0.98]"
                onClick={handleUpdateRank}
              >
                Verify Standing Data
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </ErrorBoundary>
  );
}
