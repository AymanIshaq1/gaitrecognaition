export const globalErrorHandler = (err, req, res, next) => {
    const isMulterFileSizeError = err?.name === "MulterError" && err?.code === "LIMIT_FILE_SIZE";
    const status = err.cause || (isMulterFileSizeError ? 400 : 500);
    const message = isMulterFileSizeError
        ? "Uploaded file is too large"
        : err.message || "Internal Server Error";

    return res.status(status).json({
        success: false,
        data: null,
        message,
        error: message
    });
};
