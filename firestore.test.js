const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_mahotsav_01";
const BOB_UID = "bob_mahotsav_02";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validPrizePayload(overrides = {}) {
  const past = new Date(Date.now() - 5000);
  return {
    serialNo: 9,
    category: "FIRST",
    sportName: "रिले रेस (बालक)",
    prizeAmount: 3001,
    sponsorName: "",
    dedicationNote: "",
    paidAmount: 0,
    paymentStatus: "VACANT",
    notes: "",
    sortOrder: 9,
    createdAt: past,
    updatedAt: past,
    ...overrides,
  };
}

function validProfilePayload(userId, overrides = {}) {
  const past = new Date(Date.now() - 5000);
  return {
    userId,
    displayName: "संयोजक महोत्सव",
    seeded: true,
    createdAt: past,
    updatedAt: past,
    ...overrides,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

// ==================== UNAUTHENTICATED DENIAL ====================

test("Unauthenticated user: cannot read or write profile or prizes", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).get());
  await assertFails(
    unauthDb
      .collection("users")
      .doc(ALICE_UID)
      .set(validProfilePayload(ALICE_UID))
  );
  await assertFails(
    unauthDb.collection("users").doc(ALICE_UID).collection("prizes").get()
  );
  await assertFails(
    unauthDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("prizes")
      .doc("first_09")
      .set(validPrizePayload())
  );
});

// ==================== ORGANIZER PROFILE RULES ====================

test("Authenticated owner: valid OrganizerProfile create, get, update succeed; list & tampering fail", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const profileRef = aliceDb.collection("users").doc(ALICE_UID);

  // Create valid profile
  await assertSucceeds(profileRef.set(validProfilePayload(ALICE_UID)));

  // Get own profile succeeds
  await assertSucceeds(profileRef.get());

  // Listing all /users is strictly forbidden
  await assertFails(aliceDb.collection("users").get());

  // Partial update of displayName & updatedAt succeeds
  await assertSucceeds(
    profileRef.update({
      displayName: "हल्बा युवा शक्ति समिति",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Tampering with immutable userId or createdAt fails
  await assertFails(
    profileRef.update({
      userId: BOB_UID,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    profileRef.update({
      createdAt: new Date(Date.now() - 500),
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Shadow update with ghost field fails
  await assertFails(
    profileRef.update({
      isAdmin: true,
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

// ==================== PRIZE CRUD & KOTLIN PAYLOAD PARITY ====================

test("Authenticated owner: empty subcollection list, create, sponsor update, full update, and delete succeed", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const prizesCol = aliceDb.collection("users").doc(ALICE_UID).collection("prizes");

  // Listing an empty subcollection must succeed (no existing() on allow list)
  await assertSucceeds(prizesCol.get());

  // Mirror Kotlin OfficialMahotsavSeedData create payload (NO @DocumentId `id` key)
  const docRef = prizesCol.doc("first_09");
  await assertSucceeds(docRef.set(validPrizePayload()));

  // Read single doc & list subcollection
  await assertSucceeds(docRef.get());
  await assertSucceeds(prizesCol.get());

  // Mirror Kotlin updateSponsorAndPayment (Action 1)
  await assertSucceeds(
    docRef.update({
      sponsorName: "श्री दिलीप सिंह बारला",
      dedicationNote: "स्व. श्री बुधियार सिंह बारला की स्मृति में",
      paidAmount: 3001,
      paymentStatus: "PAID",
      notes: "रसीद क्र. 104",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Mirror Kotlin updatePrizeFull (Action 2)
  await assertSucceeds(
    docRef.update({
      serialNo: 9,
      category: "FIRST",
      sportName: "रिले रेस (बालक) 4x100m",
      prizeAmount: 3501,
      sponsorName: "श्री दिलीप सिंह बारला",
      dedicationNote: "स्व. श्री बुधियार सिंह बारला की स्मृति में",
      paidAmount: 3501,
      paymentStatus: "PAID",
      notes: "अद्यतन",
      sortOrder: 9,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Delete prize succeeds
  await assertSucceeds(docRef.delete());
});

// ==================== CROSS-USER ISOLATION ====================

test("Authenticated user: cannot read, list, update, or delete another user's data", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await db.collection("users").doc(BOB_UID).set(validProfilePayload(BOB_UID));
    await db
      .collection("users")
      .doc(BOB_UID)
      .collection("prizes")
      .doc("first_01")
      .set(validPrizePayload({ sportName: "खो-खो (बालक)" }));
  });

  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  await assertFails(aliceDb.collection("users").doc(BOB_UID).get());
  await assertFails(
    aliceDb.collection("users").doc(BOB_UID).collection("prizes").get()
  );
  await assertFails(
    aliceDb
      .collection("users")
      .doc(BOB_UID)
      .collection("prizes")
      .doc("first_01")
      .get()
  );
  await assertFails(
    aliceDb
      .collection("users")
      .doc(BOB_UID)
      .collection("prizes")
      .doc("first_01")
      .update({
        sponsorName: "Hijacked",
        updatedAt: new Date(Date.now() - 1000),
      })
  );
  await assertFails(
    aliceDb
      .collection("users")
      .doc(BOB_UID)
      .collection("prizes")
      .doc("first_01")
      .delete()
  );
});

// ==================== RED-TEAM VALIDATION & BOUNDARY TESTS ====================

test("Validation bounds: reject @DocumentId field, ghost keys, invalid enums, future timestamps, oversized strings, and immutable createdAt edits", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const prizesCol = aliceDb.collection("users").doc(ALICE_UID).collection("prizes");

  // Reject `@DocumentId` 'id' key inside body
  await assertFails(
    prizesCol.doc("bad_with_id").set(validPrizePayload({ id: "bad_with_id" }))
  );

  // Reject ghost field
  await assertFails(
    prizesCol.doc("bad_ghost").set(validPrizePayload({ isVerified: true }))
  );

  // Reject invalid category enum casing
  await assertFails(
    prizesCol.doc("bad_cat").set(validPrizePayload({ category: "first" }))
  );

  // Reject invalid paymentStatus enum
  await assertFails(
    prizesCol.doc("bad_status").set(validPrizePayload({ paymentStatus: "OK" }))
  );

  // Reject blank sportName
  await assertFails(
    prizesCol.doc("bad_sport").set(validPrizePayload({ sportName: "" }))
  );

  // Reject oversized sportName (>120 chars)
  await assertFails(
    prizesCol
      .doc("bad_long")
      .set(validPrizePayload({ sportName: "ख".repeat(121) }))
  );

  // Reject tampered future timestamp
  await assertFails(
    prizesCol
      .doc("bad_future")
      .set(validPrizePayload({ createdAt: new Date(Date.now() + 60000) }))
  );

  // Reject invalid doc ID containing spaces
  await assertFails(
    prizesCol.doc("invalid doc id").set(validPrizePayload())
  );

  // Seed a valid doc, then test rejected updates
  const goodRef = prizesCol.doc("second_07");
  await assertSucceeds(goodRef.set(validPrizePayload({ category: "SECOND" })));

  // Reject immutable createdAt update
  await assertFails(
    goodRef.update({
      createdAt: new Date(Date.now() - 200),
      updatedAt: new Date(Date.now() - 200),
    })
  );

  // Reject value poisoning (wrong type on paidAmount)
  await assertFails(
    goodRef.update({
      paidAmount: "5001",
      updatedAt: new Date(Date.now() - 200),
    })
  );

  // Reject negative prizeAmount
  await assertFails(
    goodRef.update({
      prizeAmount: -100,
      updatedAt: new Date(Date.now() - 200),
    })
  );
});
