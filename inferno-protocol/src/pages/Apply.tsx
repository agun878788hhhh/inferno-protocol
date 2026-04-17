import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { collection, doc, getDoc, addDoc, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/src/lib/firebase";
import { useAuth } from "@/src/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";
import SignatureCanvas from "react-signature-canvas";
import { CheckCircle2, Camera, PenTool, ClipboardList, Send, ArrowRight, ArrowLeft, RefreshCw, Eye, MoveHorizontal, Shield, Globe } from "lucide-react";

const translations = {
  en: {
    protocolRules: "Protocol Rules",
    memberRules: "Member Rules",
    adminRulesStep: "Admin Rules",
    agreeProtocol: "I have read and agree to all protocol rules",
    agreeMember: "I agree to the assigned member rules",
    noMemberRules: "You can view your assigned rules in your profile under the 'Your Rules' section. By agreeing, you accept that the administrator may assign or update rules at any time. Failure to follow these rules may result in suspension or removal from the system.",
    memberRulesDesc: "Each member may receive personalized rules assigned by the administrator. These are known as 'Member Rules'. You are required to read and agree to these rules before proceeding.",
    next: "Continue",
    back: "Back",
    accept: "I Accept",
    review: "Final Review",
    reviewDesc: "Review your application before submission. These details cannot be edited after submission.",
    submit: "Submit Application"
  },
  bn: {
    protocolRules: "প্রোটোকল নিয়ম",
    memberRules: "সদস্য নিয়ম",
    adminRulesStep: "অ্যাডমিন নিয়ম",
    agreeProtocol: "আমি সমস্ত প্রোটোকল নিয়ম পড়েছি এবং সম্মত হয়েছি",
    agreeMember: "আমি নির্ধারিত সদস্য নিয়মে সম্মত",
    noMemberRules: "আপনি আপনার নির্ধারিত নিয়মসমূহ আপনার প্রোফাইলের 'Your Rules' অপশনে দেখতে পারবেন। আপনি এটি গ্রহণ করলে অ্যাডমিন ভবিষ্যতে যেকোনো নিয়ম দিতে বা পরিবর্তন করতে পারবে। এই নিয়ম না মানলে আপনাকে সাসপেন্ড বা সিস্টেম থেকে সরিয়ে দেওয়া হতে পারে।",
    memberRulesDesc: "প্রতিটি সদস্য প্রশাসকের দ্বারা নির্ধারিত ব্যক্তিগতকৃত নিয়ম পেতে পারেন। এগুলি 'সদস্য নিয়ম' হিসাবে পরিচিত। এগিয়ে যাওয়ার আগে আপনাকে এই নিয়মগুলি পড়তে এবং সম্মত হতে হবে।",
    next: "চালিয়ে যান",
    back: "ফিরে যান",
    accept: "আমি রাজি",
    review: "চূড়ান্ত পর্যালোচনা",
    reviewDesc: "জমা দেওয়ার আগে আপনার আবেদন পর্যালোচনা করুন। জমা দেওয়ার পরে এই বিবরণগুলি সম্পাদনা করা যাবে না।",
    submit: "আবেদন জমা দিন"
  },
  hi: {
    protocolRules: "प्रोटोकॉल नियम",
    memberRules: "सदस्य नियम",
    adminRulesStep: "एडमिन नियम",
    agreeProtocol: "मैंने सभी प्रोटोकॉल नियमों को पढ़ लिया है और उनसे सहमत हूँ",
    agreeMember: "मैं निर्धारित सदस्य नियमों से सहमत हूँ",
    noMemberRules: "आप अपने नियम 'Your Rules' सेक्शन में देख सकते हैं। इसे स्वीकार करने पर एडमिन भविष्य में नियम जोड़ या अपडेट कर सकता है। नियमों का पालन न करने पर आपको सस्पेंड या हटाया जा सकता है।",
    memberRulesDesc: "प्रत्येक सदस्य को प्रशासक द्वारा निर्धारित व्यक्तिगत नियम प्राप्त हो सकते हैं। इन्हें 'सदस्य नियम' के रूप में जाना जाता है। आगे बढ़ने से पहले आपको इन नियमों को पढ़ना और सहमत होना आवश्यक है।",
    next: "जारी रखें",
    back: "पीछे",
    accept: "मैं स्वीकार करता हूँ",
    review: "अंतिम समीक्षा",
    reviewDesc: "सबमिशन से पहले अपने आवेदन की समीक्षा करें। सबमिशन के बाद इन विवरणों को संपादित नहीं किया जा सकता है।",
    submit: "आवेदन जमा करें"
  }
};

export default function Apply() {
  const { teamId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [step, setStep] = useState(1);
  const [team, setTeam] = useState<any>(null);
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [memberRule, setMemberRule] = useState<string | null>(null);
  const [memberRulesAccepted, setMemberRulesAccepted] = useState(false);
  const [rulesLang, setRulesLang] = useState<'en' | 'bn' | 'hi'>('en');
  const [adminRulesLang, setAdminRulesLang] = useState<'en' | 'bn' | 'hi'>('en');
  
  // Step 2: Face Verification
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const startCamera = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast.error("Your browser does not support camera access.");
      return;
    }

    if (!window.isSecureContext) {
      toast.error("Camera access requires a secure connection (HTTPS).");
      return;
    }

    try {
      console.log("Requesting camera access...");
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      console.log("Camera access granted, stream:", mediaStream.id);
      setStream(mediaStream);
      setIsCameraActive(true);
    } catch (err: any) {
      console.error("Camera error details:", {
        name: err.name,
        message: err.message,
        stack: err.stack,
        isSecureContext: window.isSecureContext,
        mediaDevices: !!navigator.mediaDevices
      });
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        toast.error("Camera access denied. Please enable camera permissions in your browser settings.");
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        toast.error("No camera device found.");
      } else {
        toast.error("Could not access camera: " + err.message);
      }
    }
  };

  useEffect(() => {
    if (isCameraActive && stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [isCameraActive, stream]);

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCameraActive(false);
  };

  const captureFace = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageSrc = canvas.toDataURL("image/jpeg", 0.9);
        setCapturedImage(imageSrc);
        stopCamera();
        toast.success("Photo captured successfully");
      }
    }
  };

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  // Step 3: Signature
  const sigCanvas = useRef<SignatureCanvas>(null);
  const [signatureData, setSignatureData] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId) return;

    const fetchTeam = async () => {
      const docRef = doc(db, "teams", teamId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setTeam(docSnap.data());
      } else {
        toast.error("Team not found");
        navigate("/");
      }
    };

    const fetchMemberRules = async () => {
      if (!user) return;
      try {
        const docRef = doc(db, "member_rules", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setMemberRule(docSnap.data().rules);
        }
      } catch (err) {
        console.error("Error fetching member rules:", err);
      }
    };

    const unsubscribeRules = onSnapshot(
      query(collection(db, "rules"), orderBy("order", "asc")),
      (snapshot) => {
        setRules(snapshot.docs.map(doc => doc.data()));
        setLoading(false);
      },
      (err) => {
        console.error("Apply rules error:", err);
        setLoading(false);
      }
    );

    fetchTeam();
    fetchMemberRules();
    return () => unsubscribeRules();
  }, [teamId, navigate, user]);

  const nextStep = () => setStep(s => s + 1);
  const prevStep = () => setStep(s => s - 1);

  const saveSignature = () => {
    if (sigCanvas.current?.isEmpty()) {
      toast.error("Please provide a signature");
      return;
    }
    // Use getCanvas() instead of getTrimmedCanvas() to avoid trim-canvas error
    setSignatureData(sigCanvas.current?.getCanvas().toDataURL("image/png") || null);
    nextStep();
  };

  const handleSubmit = async () => {
    if (!user || !teamId) return;
    
    try {
      await addDoc(collection(db, "applications"), {
        userId: user.uid,
        userEmail: user.email,
        userName: user.displayName || user.email?.split('@')[0],
        teamId,
        teamName: team?.name,
        teamImage: team?.imageUrl || "",
        rulesAccepted: true,
        rulesText: rules.map(r => r.content).join("\n"),
        memberRulesAccepted: true,
        memberRulesText: memberRule || "",
        rulesVersion: "1.0", // Default version for now
        status: "pending",
        faceVerificationData: capturedImage,
        signature: signatureData,
        appliedAt: new Date().toISOString(),
      });
      
      toast.success("Application submitted successfully!");
      navigate("/dashboard");
    } catch (error: any) {
      toast.error("Failed to submit application: " + error.message);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  const steps = [
    { id: 1, title: "Rules", icon: ClipboardList },
    { id: 2, title: "Admin Rules", icon: Shield },
    { id: 3, title: "Photo", icon: Camera },
    { id: 4, title: "Signature", icon: PenTool },
    { id: 5, title: "Review", icon: Send },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      {/* Progress Bar */}
      <div className="mb-12">
        <div className="flex justify-between mb-4">
          {steps.map((s) => (
            <div key={s.id} className={`flex flex-col items-center gap-2 ${step >= s.id ? 'text-orange-600' : 'text-gray-500'}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 ${step >= s.id ? 'border-orange-600 bg-orange-600/10' : 'border-gray-700'}`}>
                <s.icon className="w-5 h-5" />
              </div>
              <span className="text-xs font-medium uppercase tracking-wider">{s.title}</span>
            </div>
          ))}
        </div>
        <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-orange-600"
            initial={{ width: "0%" }}
            animate={{ width: `${(step / steps.length) * 100}%` }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            {(() => {
              const t = translations[rulesLang];
              return (
                <Card className="bg-zinc-900/50 border-white/10">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-2xl">{t.protocolRules}</CardTitle>
                      <CardDescription>Please review the team rules before proceeding.</CardDescription>
                    </div>
                    <div className="flex items-center gap-2 bg-black/50 p-1 rounded-lg border border-white/10">
                      <Globe className="w-4 h-4 text-gray-500 ml-2" />
                      <select 
                        value={rulesLang} 
                        onChange={(e) => setRulesLang(e.target.value as any)}
                        className="bg-transparent text-xs text-white outline-none border-none pr-2 cursor-pointer"
                      >
                        <option value="en" className="bg-zinc-900">English</option>
                        <option value="bn" className="bg-zinc-900">Bangla</option>
                        <option value="hi" className="bg-zinc-900">Hindi</option>
                      </select>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {rules.length > 0 ? (
                      rules.map((rule, i) => (
                        <div key={i} className="flex gap-4 p-4 bg-black/30 rounded-xl border border-white/5">
                          <div className="w-6 h-6 rounded-full bg-orange-600/20 text-orange-600 flex items-center justify-center text-xs font-bold shrink-0">
                            {i + 1}
                          </div>
                          <p className="text-gray-300">
                            {rulesLang === 'en' 
                              ? (rule.text_en || rule.content) 
                              : rulesLang === 'bn' 
                                ? rule.text_bn 
                                : rule.text_hi
                            }
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500 italic">No specific rules defined for this protocol yet.</p>
                    )}

                    <div className="flex items-center space-x-3 pt-4">
                      <input 
                        type="checkbox" 
                        id="accept-rules"
                        checked={rulesAccepted}
                        onChange={(e) => setRulesAccepted(e.target.checked)}
                        className="w-5 h-5 rounded border-white/10 bg-black/50 text-orange-600 focus:ring-orange-600"
                      />
                      <label htmlFor="accept-rules" className="text-sm text-gray-300 cursor-pointer">
                        {t.agreeProtocol}
                      </label>
                    </div>
                  </CardContent>
                  <CardFooter className="flex justify-end">
                    <Button 
                      onClick={nextStep} 
                      disabled={!rulesAccepted}
                      className="bg-orange-600 hover:bg-orange-700 text-white gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {t.accept} <ArrowRight className="w-4 h-4" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })()}
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            {(() => {
              const t = translations[adminRulesLang];
              return (
                <Card className="bg-zinc-900/50 border-white/10">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-2xl">{t.adminRulesStep}</CardTitle>
                      <CardDescription>Review personalized rules assigned to you.</CardDescription>
                    </div>
                    <div className="flex items-center gap-2 bg-black/50 p-1 rounded-lg border border-white/10">
                      <Globe className="w-4 h-4 text-gray-500 ml-2" />
                      <select 
                        value={adminRulesLang} 
                        onChange={(e) => setAdminRulesLang(e.target.value as any)}
                        className="bg-transparent text-xs text-white outline-none border-none pr-2 cursor-pointer"
                      >
                        <option value="en" className="bg-zinc-900">English</option>
                        <option value="bn" className="bg-zinc-900">Bangla</option>
                        <option value="hi" className="bg-zinc-900">Hindi</option>
                      </select>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="p-4 bg-orange-600/5 rounded-xl border border-orange-600/20">
                      <p className="text-sm text-gray-300 leading-relaxed">
                        {t.memberRulesDesc}
                      </p>
                    </div>

                    <div className="p-6 bg-black/30 rounded-xl border border-white/5 min-h-[150px] flex items-center justify-center text-center">
                      <p className="text-gray-300 text-sm leading-relaxed italic">
                        {t.noMemberRules}
                      </p>
                    </div>

                    <div className="flex items-center space-x-3 pt-4">
                      <input 
                        type="checkbox" 
                        id="accept-member-rules"
                        checked={memberRulesAccepted}
                        onChange={(e) => setMemberRulesAccepted(e.target.checked)}
                        className="w-5 h-5 rounded border-white/10 bg-black/50 text-orange-600 focus:ring-orange-600"
                      />
                      <label htmlFor="accept-member-rules" className="text-sm text-gray-300 cursor-pointer">
                        {t.agreeMember}
                      </label>
                    </div>
                  </CardContent>
                  <CardFooter className="flex justify-between">
                    <Button variant="ghost" onClick={prevStep} className="text-gray-400 hover:text-white gap-2">
                      <ArrowLeft className="w-4 h-4" /> {t.back}
                    </Button>
                    <Button 
                      onClick={nextStep} 
                      disabled={!memberRulesAccepted}
                      className="bg-orange-600 hover:bg-orange-700 text-white gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {t.next} <ArrowRight className="w-4 h-4" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })()}
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <Card className="bg-zinc-900/50 border-white/10">
              <CardHeader>
                <CardTitle className="text-2xl">Face Capture</CardTitle>
                <CardDescription>Please capture a clear photo of your face for verification.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-6">
                <div className="relative w-full max-w-md aspect-video rounded-2xl overflow-hidden bg-black border-2 border-white/10">
                  {capturedImage ? (
                    <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
                  ) : isCameraActive ? (
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-gray-500 gap-4">
                      <Camera className="w-12 h-12 opacity-20" />
                      <p className="text-sm">Camera is inactive</p>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={startCamera}
                        className="border-white/10 text-white hover:bg-white/5"
                      >
                        Enable Camera
                      </Button>
                    </div>
                  )}
                  <canvas ref={canvasRef} className="hidden" />
                </div>

                <div className="flex gap-4">
                  {!capturedImage ? (
                    isCameraActive ? (
                      <>
                        <Button onClick={captureFace} className="bg-orange-600 hover:bg-orange-700 text-white gap-2">
                          <Camera className="w-4 h-4" /> Take Snapshot
                        </Button>
                        <Button variant="ghost" onClick={stopCamera} className="text-gray-400 hover:text-white">
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button onClick={startCamera} className="bg-orange-600 hover:bg-orange-700 text-white gap-2">
                        <Camera className="w-4 h-4" /> Capture Photo
                      </Button>
                    )
                  ) : (
                    <>
                      <Button variant="outline" onClick={() => { setCapturedImage(null); startCamera(); }} className="border-white/10 text-white hover:bg-white/5">
                        Retake Photo
                      </Button>
                      <Button onClick={nextStep} className="bg-orange-600 hover:bg-orange-700 text-white gap-2">
                        Continue <ArrowRight className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button variant="ghost" onClick={prevStep} className="text-gray-400 hover:text-white gap-2">
                  <ArrowLeft className="w-4 h-4" /> Back
                </Button>
              </CardFooter>
            </Card>
          </motion.div>
        )}

        {step === 4 && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <Card className="bg-zinc-900/50 border-white/10">
              <CardHeader>
                <CardTitle className="text-2xl">Digital Signature</CardTitle>
                <CardDescription>Sign below to confirm your application details.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-6">
                <div className="w-full bg-white rounded-xl overflow-hidden border-2 border-white/10">
                  <SignatureCanvas
                    ref={sigCanvas}
                    penColor="black"
                    canvasProps={{ className: "w-full h-64 cursor-crosshair" }}
                  />
                </div>
                <div className="flex gap-4">
                  <Button variant="outline" onClick={() => sigCanvas.current?.clear()} className="border-white/10 text-white hover:bg-white/5">
                    Clear
                  </Button>
                  <Button onClick={saveSignature} className="bg-orange-600 hover:bg-orange-700 text-white gap-2">
                    Save Signature <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button variant="ghost" onClick={prevStep} className="text-gray-400 hover:text-white gap-2">
                  <ArrowLeft className="w-4 h-4" /> Back
                </Button>
              </CardFooter>
            </Card>
          </motion.div>
        )}

        {step === 5 && (
          <motion.div
            key="step5"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            {(() => {
              const t = translations.en;
              return (
                <Card className="bg-zinc-900/50 border-white/10">
                  <CardHeader>
                    <CardTitle className="text-2xl">{t.review}</CardTitle>
                    <CardDescription>{t.reviewDesc}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div className="p-4 bg-black/30 rounded-xl border border-white/5">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">{t.protocolRules}</p>
                          <div className="flex items-center gap-2 text-green-500">
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="text-sm font-medium">User agreed to rules</span>
                          </div>
                        </div>

                        <div className="p-4 bg-black/30 rounded-xl border border-white/5">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">{t.memberRules}</p>
                          <div className="flex items-center gap-2 text-green-500">
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="text-sm font-medium">User agreed to member rules</span>
                          </div>
                        </div>
                        
                        <div className="p-4 bg-black/30 rounded-xl border border-white/5">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Team</p>
                          <p className="text-lg font-bold text-white">{team?.name}</p>
                        </div>

                        <div className="p-4 bg-black/30 rounded-xl border border-white/5">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Applicant</p>
                          <p className="text-lg font-bold text-white">{user?.displayName || user?.email}</p>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Face Verification</p>
                          <div className="aspect-video rounded-lg overflow-hidden border border-white/10 bg-black">
                            <img src={capturedImage!} alt="Face" className="w-full h-full object-cover" />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Signature Preview</p>
                          <div className="aspect-video rounded-lg overflow-hidden border border-white/10 bg-white flex items-center justify-center">
                            <img src={signatureData!} alt="Signature" className="max-h-full" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="flex justify-between">
                    <Button variant="ghost" onClick={prevStep} className="text-gray-400 hover:text-white gap-2">
                      <ArrowLeft className="w-4 h-4" /> {t.back}
                    </Button>
                    <Button onClick={handleSubmit} className="bg-orange-600 hover:bg-orange-700 text-white gap-2 px-8">
                      {t.submit} <Send className="w-4 h-4" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
