import { useEffect, useState } from "react";
import { Camera, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dashboardAPI } from "@/lib/api";
import { toast } from "sonner";

export default function LiveCameraPage() {
  const [active, setActive] = useState(false);
  const [systemStatus, setSystemStatus] = useState<{ modelInference: string; database: string; lastSync: string } | null>(null);

  useEffect(() => {
    const loadSystemStatus = async () => {
      try {
        const response = await dashboardAPI.getSystemStatus();
        setSystemStatus(response.data);
      } catch {
        toast.error("Failed to load system status");
      }
    };

    loadSystemStatus();
  }, []);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Live Camera Feed</h1>
        <p className="text-muted-foreground text-sm">Real-time gait recognition from connected cameras</p>
      </div>

      {systemStatus && (
        <div className="card-glow p-4 text-sm">
          <p className="text-foreground">Model Inference: <span className="text-primary">{systemStatus.modelInference}</span></p>
          <p className="text-foreground">Database: <span className="text-primary">{systemStatus.database}</span></p>
          <p className="text-muted-foreground">Last Sync: {systemStatus.lastSync}</p>
        </div>
      )}

      <div className="card-glow p-6">
        {!active ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Camera className="w-8 h-8 text-primary" />
            </div>
            <h3 className="font-semibold text-foreground mb-2">No Active Camera</h3>
            <p className="text-sm text-muted-foreground mb-6">Live camera stream endpoint is not exposed by backend yet.</p>
            <Button variant="glow" size="lg" onClick={() => setActive(true)}>
              <Camera className="w-4 h-4 mr-2" /> Simulate Camera
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-destructive animate-pulse" />
                <span className="text-sm font-mono text-destructive">LIVE</span>
                <span className="text-sm text-muted-foreground">- Simulated Camera</span>
              </div>
              <Button variant="destructive" size="sm" onClick={() => setActive(false)}>Disconnect</Button>
            </div>
            <div className="aspect-video bg-secondary rounded-xl border border-border flex items-center justify-center relative overflow-hidden">
              <div className="absolute inset-0 bg-grid-pattern opacity-20" />
              <div className="text-center z-10">
                <ScanLine className="w-16 h-16 text-primary/30 mx-auto mb-3 animate-pulse" />
                <p className="text-muted-foreground text-sm">Camera endpoint pending backend implementation.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

