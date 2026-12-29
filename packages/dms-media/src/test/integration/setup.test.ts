import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "../helpers/http";

const READY_TIMEOUT_MS = 30_000;
const POLL_INTERVAL_MS = 100;
const HTTP_OK = 200;

before(async function () {
  this.timeout(READY_TIMEOUT_MS + 5_000);

  const client = createClient();
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const response = await client
      .get("/api/onboarding/informations")
      .catch(() => undefined);
    if (response?.status === HTTP_OK) return;
    await delay(POLL_INTERVAL_MS);
  }
  throw new Error(
    "Timed out waiting for the DMS runtime to accept onboarding calls",
  );
});
