# Tablet Kingdom in CK2

Phase 1–8 map to CK_M1L1 through CK_M2L3; M3–M8 retain existing IDs and global numbers 9–32. Each phase has one LMS task. Sequential round success messages from the expected iframe and phase are required; the backend must confirm the attempt and completion before DONE. Teacher preview is read-only. No identity or token is passed to the iframe.

The embedded game uses lms=1 (requires game-kingdom's CK2 mastery-isolation release). CK2 saves a same-tab, account-and-phase-scoped checkpoint and resumes at the next completed-round boundary; cross-device resume of incomplete phases is not supported. Completed LMS tasks are restored from authenticated backend progress. Failed cloud saves retain checkpoints, and retry checks for an already-saved run ID before writing another attempt.

Run node --test tests/tabletKingdom.test.mjs and npm run build. Before merging, test a signed-in student and teacher preview, lesson 3/9 direct URL locking, replay, switching accounts, refresh after a round, failed save/retry and exact Supabase progress/attempt records. Do not merge before the game isolation release is live. Clean imports must preserve/reapply the eight new course index entries.
