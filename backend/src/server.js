import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import http from "http";
import swaggerUi from "swagger-ui-express";
import { connectDB } from "./libs/db.js";
import { protectedRoute } from "./middlewares/authMiddleware.js";
import authRoute from "./routes/authRoute.js";
import conversationRoute from "./routes/conversationRoute.js";
import friendRoute from "./routes/friendRoute.js";
import messageRoute from "./routes/messageRoute.js";
import uploadRoute from "./routes/uploadRoute.js";
import userRoute from "./routes/userRoute.js";
import { getAllowedOrigins, initSocket } from "./socket/index.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

const swaggerDocument = JSON.parse(
  fs.readFileSync(new URL("./swagger.json", import.meta.url), "utf8")
);

// Middlewares
app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
  })
);

// Swagger API Docs
app.get("/", (_req, res) => {
  res.redirect("/api-docs");
});
app.get("/api-docs.json", (_req, res) => {
  res.json(swaggerDocument);
});
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerDocument, {
    customSiteTitle: "Moji Chat API Docs",
    swaggerOptions: {
      persistAuthorization: true,
      withCredentials: true,
    },
  })
);

// Health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

// Public routes
app.use("/api/auth", authRoute);

// Protected routes
app.use("/api/users", protectedRoute, userRoute);
app.use("/api/friends", protectedRoute, friendRoute);
app.use("/api/messages", protectedRoute, messageRoute);
app.use("/api/conversations", protectedRoute, conversationRoute);
app.use("/api/uploads", protectedRoute, uploadRoute);

const httpServer = http.createServer(app);
initSocket(httpServer);

connectDB().then(() => {
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server bắt đầu trên cổng ${PORT}`);
    console.log(`Swagger UI: http://localhost:${PORT}/api-docs`);
  });
});
