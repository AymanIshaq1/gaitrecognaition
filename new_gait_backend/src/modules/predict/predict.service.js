import axios from "axios";

const EXTERNAL_PREDICT_API_URL = process.env.EXTERNAL_PREDICT_API_URL || "https://mohamed6262-gait-1.hf.space/predict";
const REQUEST_TIMEOUT = Number(process.env.PREDICT_TIMEOUT_MS || 180000); // 3 min for video

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const buildMultipartPayload = (req) => {
    const formData = new FormData();
    const files = Array.isArray(req.files) ? req.files : [];

    Object.entries(req.body || {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
            formData.append(key, String(value));
        }
    });

    files.forEach((file) => {
        const blob = new Blob([file.buffer], { type: file.mimetype });
        // HF Space expects the field name to be exactly 'file'
        formData.append("file", blob, file.originalname);
    });

    return formData;
};

const buildJsonPayload = (req) => req.body || {};

const extractAxiosError = (error) => {
    if (error.response) {
        return {
            statusCode: error.response.status,
            message:
                error.response.data?.message ||
                error.response.data?.error ||
                "External prediction API returned an error",
            details: error.response.data,
        };
    }

    if (error.code === "ECONNABORTED" || error.code === "ERR_CANCELED") {
        return {
            statusCode: 504,
            message: "Prediction request timed out — the video may be too long.",
            details: null,
        };
    }

    return {
        statusCode: 502,
        message: error.message || "Unable to reach external prediction API",
        details: null,
    };
};

// ─────────────────────────────────────────────────────────────────────────────
// KEY FIX: Compute the mean feature vector across all frames for videos.
//
// The HF Space returns a 2D array: [ [3840 floats per frame] × N frames ]
// For a 5-second video at 30fps = 150 frames → 150 × 3840 = 576,000 floats.
// Sending this raw to the browser causes a JS heap crash / black screen.
//
// Solution: average all frame vectors into ONE 1D representative vector.
// This preserves the gait signature while keeping the response tiny (~30KB).
// ─────────────────────────────────────────────────────────────────────────────
const computeMeanVector = (featureMatrix) => {
    if (!Array.isArray(featureMatrix) || featureMatrix.length === 0) return [];

    // Already a 1D vector (image case) — return as-is
    if (!Array.isArray(featureMatrix[0])) return featureMatrix;

    // Single frame — just return it
    if (featureMatrix.length === 1) return featureMatrix[0];

    const frameCount = featureMatrix.length;
    const dims = featureMatrix[0].length;
    const mean = new Array(dims).fill(0);

    for (let f = 0; f < frameCount; f++) {
        for (let d = 0; d < dims; d++) {
            mean[d] += featureMatrix[f][d];
        }
    }

    for (let d = 0; d < dims; d++) {
        mean[d] /= frameCount;
    }

    return mean;
};

// ─────────────────────────────────────────────────────────────────────────────
// Main export
// ─────────────────────────────────────────────────────────────────────────────
export const forwardPrediction = async (req, res, next) => {
    const requestStartedAt = new Date().toISOString();
    const hasFiles = Array.isArray(req.files) && req.files.length > 0;

    if (hasFiles) {
        const f = req.files[0];
        console.log(`[Predict] ${requestStartedAt} | file=${f.originalname} type=${f.mimetype} size=${(f.size / 1024 / 1024).toFixed(2)}MB`);
    }

    try {
        const payload = hasFiles ? buildMultipartPayload(req) : buildJsonPayload(req);
        const headers = hasFiles ? {} : { "Content-Type": "application/json" };

        if (process.env.HF_TOKEN) {
            headers["Authorization"] = `Bearer ${process.env.HF_TOKEN}`;
        }

        const response = await axios.post(EXTERNAL_PREDICT_API_URL, payload, {
            headers,
            timeout: REQUEST_TIMEOUT,
            maxBodyLength: Infinity,
            maxContentLength: Infinity,
        });

        const raw = response.data;

        // ── Post-process the response ────────────────────────────────────────
        const rawVector = raw?.feature_vector ?? null;
        const isVideo = Array.isArray(rawVector) && Array.isArray(rawVector[0]) && rawVector.length > 1;
        const frameCount = isVideo ? rawVector.length : null;

        // Compute mean vector for multi-frame video → prevents browser crash
        const meanVector = rawVector ? computeMeanVector(rawVector) : null;

        console.log(
            `[Predict] OK | frames=${frameCount ?? "N/A (image)"} | dims=${meanVector?.length ?? 0} | rawBytes≈${JSON.stringify(rawVector).length}`
        );

        return {
            statusCode: 200,
            data: {
                // ── Clean, browser-safe response ──
                isVideo,
                frameCount,
                featureDimensions: meanVector?.length ?? 0,
                meanFeatureVector: meanVector,     // Single 1D vector — safe for browser
                message: raw?.message ?? null,
                error: raw?.error ?? null,

                // ── Debug metadata ──
                forwardedTo: EXTERNAL_PREDICT_API_URL,
                contentType: hasFiles ? "multipart/form-data" : "application/json",
            },
        };
    } catch (error) {
        const apiError = extractAxiosError(error);

        console.error("[Predict] FAILED:", {
            message: error.message,
            code: error.code,
            status: error.response?.status,
        });

        return next(
            new Error(apiError.message, { cause: apiError.statusCode })
        );
    }
};
