import { app } from "./app";
import { connectDatabase } from "./config/db";

const port = Number.parseInt(process.env.PORT || "5000", 10);

async function start(): Promise<void> {
  await connectDatabase();
  app.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server:", error instanceof Error ? error.message : "Unknown error");
  process.exit(1);
});
