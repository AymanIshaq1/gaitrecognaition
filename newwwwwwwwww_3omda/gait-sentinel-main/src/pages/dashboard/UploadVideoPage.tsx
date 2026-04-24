import { useRef, useState } from "react";
import {
  Brain,
  Camera,
  ChevronDown,
  ChevronUp,
  Film,
  Image,
  Upload,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { predictAPI } from "@/lib/api";
import { toast } from "sonner";
import { AxiosError } from "axios";

// ── Types matching the fixed backend response ──────────────────────────────
type PredictionResult = {
  isVideo: boolean;
  frameCount: number | null;
  featureDimensions: number;
  meanFeatureVector: number[];   // ALWAYS a single 1D vector now
  message: string | null;
  error: string | null;
  forwardedTo: string;
  contentType: string;
};

type ApiErrorResponse = {
  message?: string;
  error?: string;
};

// ────────────────────────────────────────────────────────────────────────────

export default function UploadVideoPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<string>("idle"); // idle | uploading | processing | done
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [showFullVector, setShowFullVector] = useState(false);
  const [liveActive, setLiveActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── File selection ─────────────────────────────────────────────────────────
  const selectFile = (selected: File) => {
    setFile(selected);
    setPrediction(null);
    setShowFullVector(false);
    setProgress("idle");

    // Release old preview URL
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) selectFile(f);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) selectFile(e.target.files[0]);
  };

  const reset = () => {
    setFile(null);
    setPreviewUrl(null);
    setPrediction(null);
    setShowFullVector(false);
    setProgress("idle");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ── AI Analysis ────────────────────────────────────────────────────────────
  const runAnalysis = async () => {
    if (!file) {
      toast.error("Please select a file first");
      return;
    }

    const isVideo = file.type.startsWith("video/");
    const formData = new FormData();
    formData.append("file", file);

    setAnalyzing(true);
    setProgress("uploading");
    setUploadPercent(0);
    setPrediction(null);

    try {
      console.log("[Upload] Sending to /api/predict:", file.name, file.type, `${(file.size / 1024 / 1024).toFixed(2)} MB`);

      const response = await predictAPI.getPrediction(formData, (evt) => {
        if (evt.total) {
          const pct = Math.round((evt.loaded / evt.total) * 100);
          setUploadPercent(pct);
          if (pct >= 100) setProgress("processing");
        }
      });

      console.log("[Upload] Response:", response);

      const data: PredictionResult = response.data;

      if (data.error) {
        toast.error(`AI Error: ${data.error}`);
        return;
      }

      setPrediction(data);
      setProgress("done");

      if (isVideo) {
        toast.success(`Analyzed ${data.frameCount ?? "?"} frames — mean gait vector ready!`);
      } else {
        toast.success("Gait feature vector extracted!");
      }
    } catch (error) {
      console.error("[Upload] Error:", error);
      const axiosErr = error instanceof AxiosError
        ? (error as AxiosError<ApiErrorResponse>)
        : null;
      const message = axiosErr
        ? axiosErr.response?.data?.message || axiosErr.response?.data?.error || axiosErr.message
        : "Analysis failed";
      toast.error(message);
      setProgress("idle");
    } finally {
      setAnalyzing(false);
    }
  };

  // ── Derived display values ─────────────────────────────────────────────────
  const vec = prediction?.meanFeatureVector ?? [];
  const dims = vec.length;
  const vecPreview = vec.slice(0, 12);

  const statusLabel: Record<string, string> = {
    idle: "",
    uploading: uploadPercent < 100
      ? `Uploading... ${uploadPercent}%`
      : "Upload complete — waiting for AI model...",
    processing: "AI is extracting gait features — this may take 1–3 min if the model is waking up...",
    done: "",
  };

  const isVideo = file?.type.startsWith("video/");

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Upload &amp; Analyze</h1>
        <p className="text-muted-foreground text-sm">
          Upload a gait image or video — the AI extracts a{" "}
          <span className="text-primary font-medium">mean gait feature vector</span> from the entire clip.
        </p>
      </div>

      <Tabs defaultValue="upload" className="space-y-6">
        <TabsList className="bg-secondary">
          <TabsTrigger value="upload">
            <Upload className="w-4 h-4 mr-2" /> Upload File
          </TabsTrigger>
          <TabsTrigger value="live">
            <Camera className="w-4 h-4 mr-2" /> Live Camera
          </TabsTrigger>
        </TabsList>

        {/* ── Upload Tab ─────────────────────────────────────────────────────── */}
        <TabsContent value="upload" className="space-y-4">

          {/* Drop zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="card-glow p-10 text-center border-2 border-dashed border-border hover:border-primary/50 transition-colors cursor-pointer"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,image/*"
              className="hidden"
              onChange={handleFileSelect}
            />

            {/* Preview */}
            {previewUrl && isVideo && (
              <video
                src={previewUrl}
                className="mx-auto mb-4 rounded-lg max-h-40 object-contain border border-border/40"
                muted
                playsInline
                onClick={(e) => e.stopPropagation()}
                controls
              />
            )}
            {previewUrl && !isVideo && (
              <img
                src={previewUrl}
                alt="preview"
                className="mx-auto mb-4 rounded-lg max-h-40 object-contain border border-border/40"
              />
            )}

            {!previewUrl && (
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Upload className="w-8 h-8 text-primary" />
              </div>
            )}

            <h3 className="font-semibold text-foreground mb-1">Drag &amp; drop here</h3>
            <p className="text-xs text-muted-foreground mb-3">
              Images (JPG, PNG) or Videos (MP4, AVI, MOV)
            </p>

            {file ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm">
                {isVideo ? <Film className="w-4 h-4" /> : <Image className="w-4 h-4" />}
                <span className="max-w-xs truncate">{file.name}</span>
                <span className="text-primary/60 shrink-0">
                  ({(file.size / 1024 / 1024).toFixed(2)} MB)
                </span>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">No file selected</span>
            )}
          </div>

          {/* Video warning */}
          {isVideo && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-sm text-yellow-400">
              <Film className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                Video detected — the backend will extract all frames and compute a{" "}
                <strong>mean gait vector</strong>. This may take 30–120 seconds depending on video length.
              </span>
            </div>
          )}

          {/* Progress message */}
          {analyzing && statusLabel[progress] && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20 text-sm text-primary">
              <span className="animate-spin w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full inline-block shrink-0" />
              {statusLabel[progress]}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex justify-center gap-3">
            {file && (
              <Button variant="outline-glow" onClick={reset} disabled={analyzing}>
                Clear
              </Button>
            )}
            <Button
              id="run-analysis-btn"
              variant="glow"
              size="lg"
              onClick={runAnalysis}
              disabled={!file || analyzing}
            >
              {analyzing ? (
                <>
                  <span className="animate-spin mr-2 w-4 h-4 border-2 border-white/30 border-t-white rounded-full" />
                  {progress === "uploading" ? "Uploading..." : "Analyzing..."}
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 mr-2" />
                  Run AI Analysis
                </>
              )}
            </Button>
          </div>

          {/* ── Result Panel ─────────────────────────────────────────────────── */}
          {prediction && !prediction.error && (
            <div className="card-glow p-6 space-y-4">
              {/* Card header */}
              <div className="flex items-center gap-3 border-b border-border/50 pb-4">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                  <Brain className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-foreground">
                    {prediction.isVideo ? "Mean Gait Feature Vector" : "Gait Feature Vector"}
                  </h3>
                  <p className="text-xs text-muted-foreground truncate">
                    {prediction.isVideo
                      ? `Averaged across ${prediction.frameCount} frames`
                      : "Single image embedding"}
                    {" · "}
                    <a
                      href="https://huggingface.co/spaces/Mohamed6262/gait_1"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      Mohamed6262/gait_1
                    </a>
                  </p>
                </div>
                <span className="ml-auto shrink-0 text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-400 font-medium">
                  ✓ Success
                </span>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-secondary rounded-lg p-3 text-center">
                  <p className="text-xl font-bold text-primary">{dims.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground mt-1">Dimensions</p>
                </div>
                {prediction.isVideo && (
                  <div className="bg-secondary rounded-lg p-3 text-center">
                    <p className="text-xl font-bold text-foreground">{prediction.frameCount}</p>
                    <p className="text-xs text-muted-foreground mt-1">Frames</p>
                  </div>
                )}
                <div className="bg-secondary rounded-lg p-3 text-center">
                  <p className="text-xl font-bold text-foreground">
                    {dims > 0 ? Math.max(...vec).toFixed(3) : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Max</p>
                </div>
                <div className="bg-secondary rounded-lg p-3 text-center">
                  <p className="text-xl font-bold text-foreground">
                    {dims > 0 ? Math.min(...vec).toFixed(3) : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Min</p>
                </div>
              </div>

              {/* Vector preview */}
              <div className="bg-secondary rounded-lg p-4">
                <p className="text-xs text-muted-foreground mb-3">
                  Preview — first 12 of {dims.toLocaleString()} values
                  {prediction.isVideo && (
                    <span className="ml-1 text-primary/70">(mean across all frames)</span>
                  )}
                </p>
                <div className="flex flex-wrap gap-1">
                  {vecPreview.map((v, i) => (
                    <span
                      key={i}
                      title={`dim[${i}] = ${v}`}
                      className="text-xs font-mono px-2 py-1 rounded border"
                      style={{
                        background: "rgba(0,0,0,0.2)",
                        borderColor: v > 0 ? "rgba(99,102,241,0.4)" : "rgba(239,68,68,0.4)",
                        color: v > 0 ? "rgb(165,180,252)" : "rgb(252,165,165)",
                      }}
                    >
                      {v.toFixed(4)}
                    </span>
                  ))}
                  {dims > 12 && (
                    <span className="text-xs text-muted-foreground px-2 py-1">
                      +{(dims - 12).toLocaleString()} more...
                    </span>
                  )}
                </div>
              </div>

              {/* Toggle full vector */}
              <button
                onClick={() => setShowFullVector((v) => !v)}
                className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
              >
                {showFullVector ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {showFullVector ? "Hide" : "Show"} full {dims.toLocaleString()}-dim vector
              </button>

              {showFullVector && (
                <div className="bg-secondary rounded-lg p-4 max-h-72 overflow-y-auto">
                  <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap break-all leading-5">
                    [{vec.map((v) => v.toFixed(6)).join(", ")}]
                  </pre>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-2 border-t border-border/50">
                <Button variant="glow" className="flex-1" onClick={runAnalysis} disabled={analyzing}>
                  <Zap className="w-4 h-4 mr-2" /> Analyze Again
                </Button>
                <Button variant="outline-glow" className="flex-1" onClick={reset}>
                  Upload New File
                </Button>
              </div>
            </div>
          )}

          {/* Error from HF model */}
          {prediction?.error && (
            <div className="card-glow p-6 border-destructive/30 text-center space-y-3">
              <p className="text-destructive font-medium">AI Model Error</p>
              <p className="text-sm text-muted-foreground">{prediction.error}</p>
              <Button variant="outline-glow" onClick={reset}>Try Again</Button>
            </div>
          )}
        </TabsContent>

        {/* ── Live Tab ───────────────────────────────────────────────────────── */}
        <TabsContent value="live">
          <div className="card-glow p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Camera className="w-8 h-8 text-primary" />
            </div>
            <h3 className="font-semibold text-foreground mb-2">Live Camera Feed</h3>
            <p className="text-sm text-muted-foreground mb-6">
              Camera integration is UI-only in this version.
            </p>
            {!liveActive ? (
              <Button variant="glow" size="lg" onClick={() => setLiveActive(true)}>
                <Camera className="w-4 h-4 mr-2" /> Start Live Feed
              </Button>
            ) : (
              <Button variant="destructive" onClick={() => setLiveActive(false)}>
                Stop Feed
              </Button>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
