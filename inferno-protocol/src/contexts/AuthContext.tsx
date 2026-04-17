import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/src/lib/firebase";

interface AuthContextType {
  user: User | null;
  profile: any | null;
  loading: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isAdmin: false,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const ADMIN_EMAILS = ["rockg4126@gmail.com", "rockg4122@gmail.com"];

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (user) {
        const docRef = doc(db, "users", user.uid);
        
        // Use onSnapshot for real-time profile updates
        unsubscribeProfile = onSnapshot(docRef, async (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            
            if (data.status === "suspended") {
              await auth.signOut();
              setUser(null);
              setProfile(null);
              setLoading(false);
              return;
            }

            // Sync admin role if email is in ADMIN_EMAILS but role is not admin
            if (user.email && ADMIN_EMAILS.includes(user.email) && data.role !== "admin") {
              await updateDoc(docRef, { role: "admin" });
              // The next snapshot will have the updated role
            } else {
              setProfile(data);
              setLoading(false);
            }
          } else {
            // Create profile if it doesn't exist
            const newProfile = {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || user.email?.split("@")[0],
              role: ADMIN_EMAILS.includes(user.email || "") ? "admin" : "user",
              status: "active",
              createdAt: new Date().toISOString(),
            };
            await setDoc(docRef, newProfile);
            // The next snapshot will have the new profile
          }
        }, (error) => {
          console.error("Profile listener error:", error);
          setLoading(false);
        });
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const isAdmin = (user?.email && ADMIN_EMAILS.includes(user.email)) || profile?.role === "admin";

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};
