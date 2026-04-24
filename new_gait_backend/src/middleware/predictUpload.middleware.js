import multer from "multer";

const allowedMimeTypes = [
    "image/jpeg", "image/jpg", "image/png", "image/webp",
    "video/mp4", "video/x-msvideo", "video/quicktime", "video/x-matroska", "video/webm"
];
const maxFileSize = Number(process.env.PREDICT_MAX_FILE_SIZE || 50 * 1024 * 1024); // Increased to 50MB for videos

export const predictUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: maxFileSize
    },
    fileFilter: (req, file, cb) => {
        if (allowedMimeTypes.includes(file.mimetype)) {
            return cb(null, true);
        }

        return cb(new Error("Only images (JPG, PNG, WEBP) and videos (MP4, AVI, MOV, MKV, WEBM) are allowed", { cause: 400 }));
    }
});

