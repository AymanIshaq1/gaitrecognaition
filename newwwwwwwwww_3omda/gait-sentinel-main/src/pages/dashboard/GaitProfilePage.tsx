import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { User, Brain, Target, BarChart3 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { analysisAPI, gaitAPI } from "@/lib/api";
import { toast } from "sonner";

type GaitProfile = {
  _id: string;
  file_name: string;
  condition: string;
  status: string;
  description?: string;
  createdAt: string;
};

type AnalysisHistory = {
  _id: string;
  confidence_score?: number;
  createdAt: string;
  status: string;
};

export default function GaitProfilePage() {
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<GaitProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [history, setHistory] = useState<AnalysisHistory[]>([]);

  useEffect(() => {
    const loadProfiles = async () => {
      try {
        const response = await gaitAPI.listProfiles({ page: 1, limit: 50 });
        const list: GaitProfile[] = response.data?.profiles || [];
        setProfiles(list);
        if (list[0]?._id) setSelectedId(list[0]._id);
      } catch (error) {
        toast.error("Failed to load gait profiles");
      } finally {
        setLoading(false);
      }
    };
    loadProfiles();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const loadHistory = async () => {
      try {
        const response = await analysisAPI.getProfileHistory(selectedId, { page: 1, limit: 20 });
        setHistory(response.data?.analyses || []);
      } catch {
        setHistory([]);
      }
    };
    loadHistory();
  }, [selectedId]);

  const selectedProfile = profiles.find((p) => p._id === selectedId);
  const avgConfidence = history.length
    ? history.reduce((acc, item) => acc + Number(item.confidence_score || 0), 0) / history.length
    : 0;

  const bodyParts = [
    { name: "Head", confidence: Math.max(60, Math.round(avgConfidence - 5)) },
    { name: "Chest", confidence: Math.max(55, Math.round(avgConfidence - 3)) },
    { name: "Waist", confidence: Math.max(50, Math.round(avgConfidence + 2)) },
    { name: "Thigh", confidence: Math.max(50, Math.round(avgConfidence - 1)) },
    { name: "Leg", confidence: Math.max(50, Math.round(avgConfidence - 4)) },
  ];

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Gait Profiles</h1>

      {loading ? (
        <p className="text-muted-foreground text-sm">Loading gait profiles...</p>
      ) : profiles.length === 0 ? (
        <p className="text-muted-foreground text-sm">No gait profiles found. Upload a video first.</p>
      ) : (
        <>
          <div className="card-glow p-4">
            <label className="text-sm text-muted-foreground">Select Profile</label>
            <select
              className="mt-2 w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {profiles.map((profile) => (
                <option key={profile._id} value={profile._id}>
                  {profile.file_name} ({profile.condition}) - {profile.status}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card-glow p-6">
              <div className="text-center mb-6">
                <div className="w-24 h-24 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <User className="w-12 h-12 text-primary" />
                </div>
                <h2 className="text-lg font-bold text-foreground">{selectedProfile?.file_name}</h2>
                <p className="text-sm text-muted-foreground">{selectedProfile?.description || "No description"}</p>
                <p className="text-xs font-mono text-primary mt-1">ID: {selectedProfile?._id}</p>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-muted-foreground">Condition</span>
                  <span className="text-foreground">{selectedProfile?.condition}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-muted-foreground">Current Status</span>
                  <span className="text-foreground">{selectedProfile?.status}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-border/50">
                  <span className="text-muted-foreground">Created</span>
                  <span className="text-foreground">{selectedProfile?.createdAt ? new Date(selectedProfile.createdAt).toLocaleDateString() : "N/A"}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Analyses Count</span>
                  <span className="text-primary font-mono">{history.length}</span>
                </div>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="card-glow p-6 space-y-6">
              <div>
                <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Brain className="w-4 h-4 text-primary" /> Analysis Snapshot
                </h3>
                <div className="aspect-square bg-secondary rounded-xl border border-border flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-20 h-32 mx-auto mb-2 rounded-lg bg-primary/10 border border-primary/20 relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-b from-primary/20 to-transparent" />
                    </div>
                    <p className="text-xs text-muted-foreground">Average Confidence: {avgConfidence.toFixed(1)}%</p>
                  </div>
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-3">Profile Metadata</h3>
                <div className="p-3 rounded-lg bg-secondary font-mono text-xs text-muted-foreground break-all leading-relaxed">
                  {JSON.stringify(selectedProfile, null, 2)}
                </div>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="card-glow p-6 space-y-6">
              <div>
                <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                  <Target className="w-4 h-4 text-primary" /> Confidence Breakdown
                </h3>
                <div className="space-y-4">
                  {bodyParts.map((part) => (
                    <div key={part.name}>
                      <div className="flex justify-between text-sm mb-1.5">
                        <span className="text-foreground">{part.name}</span>
                        <span className="font-mono text-primary">{part.confidence}%</span>
                      </div>
                      <Progress value={part.confidence} className="h-2" />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" /> Analysis History
                </h3>
                <div className="space-y-2">
                  {history.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No analysis records yet.</p>
                  ) : (
                    history.map((item) => (
                      <div key={item._id} className="flex items-center justify-between p-2.5 rounded-lg bg-secondary text-sm">
                        <div>
                          <p className="text-foreground">Status: {item.status}</p>
                          <p className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</p>
                        </div>
                        <span className="font-mono text-primary">{Number(item.confidence_score || 0).toFixed(1)}%</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </div>
  );
}

