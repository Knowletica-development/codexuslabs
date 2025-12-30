export const CatchAsyncError = (theFunc) => (req, res, next) => {
  Promise.resolve(theFunc(req, res, next)).catch((err) => {
    if (typeof next === "function") {
      next(err);
    } else {
      res.status(500).json({
        success: false,
        message: err.message || "Internal server error",
      });
    }
  });
};
