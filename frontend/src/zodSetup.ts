import { z } from "zod";

// Zod speeds itself up by making code from text, which the app's security headers don't allow. This
// is read when a schema is made, so `main.tsx` imports this file before the app.
z.config({ jitless: true });
