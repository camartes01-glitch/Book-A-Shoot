import AsyncStorage from "@react-native-async-storage/async-storage";

const mockFetch = jest.fn();
jest.mock("@/src/services/camartesClient", () => ({ camartesFetch: (...args: unknown[]) => mockFetch(...args) }));

import {
  blockUser,
  getBlockedIds,
  isUserBlocked,
  reportContent,
  syncBlocks,
  unblockUser,
} from "@/src/services/safetyApi";

beforeEach(async () => {
  await AsyncStorage.clear();
  mockFetch.mockReset();
});

describe("blocking", () => {
  it("blocks at once on the phone even when the server cannot be reached", async () => {
    mockFetch.mockRejectedValue(new Error("offline"));
    await blockUser({ userId: "prov_1", name: "Studio One" });
    expect(await isUserBlocked("PROV_1")).toBe(true);
  });

  it("saves the block on the server", async () => {
    mockFetch.mockResolvedValue({ success: true });
    await blockUser({ userId: "prov_1", name: "Studio One", reason: "Spam or scam" });
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/blocks",
      expect.objectContaining({ method: "POST" }),
      expect.anything(),
    );
  });

  it("sends a block that missed the server on the next sync", async () => {
    mockFetch.mockRejectedValueOnce(new Error("offline"));
    await blockUser({ userId: "prov_1" });
    mockFetch.mockReset();
    mockFetch.mockImplementation(async (path: string, init?: { method?: string }) =>
      path === "/api/blocks" && !init?.method ? [{ user_id: "prov_1", name: "Studio One" }] : { success: true },
    );
    await syncBlocks();
    expect(mockFetch).toHaveBeenCalledWith("/api/blocks", expect.objectContaining({ method: "POST" }), expect.anything());
  });

  it("copies the server's blocks onto a new phone", async () => {
    mockFetch.mockResolvedValue([{ user_id: "prov_7", name: "Studio Seven" }]);
    await syncBlocks();
    expect((await getBlockedIds()).has("prov_7")).toBe(true);
  });

  it("drops a block that was removed on another phone", async () => {
    mockFetch.mockResolvedValueOnce({ success: true });
    await blockUser({ userId: "prov_1" });
    mockFetch.mockReset();
    mockFetch.mockResolvedValue([]);
    await syncBlocks();
    expect(await isUserBlocked("prov_1")).toBe(false);
  });

  it("unblocking works offline and is retried", async () => {
    mockFetch.mockResolvedValueOnce({ success: true });
    await blockUser({ userId: "prov_1" });
    mockFetch.mockReset();
    mockFetch.mockRejectedValueOnce(new Error("offline"));
    await unblockUser("prov_1");
    expect(await isUserBlocked("prov_1")).toBe(false);
    mockFetch.mockReset();
    mockFetch.mockImplementation(async (_p: string, init?: { method?: string }) =>
      init?.method === "DELETE" ? { success: true } : [{ user_id: "prov_1", name: "Studio One" }],
    );
    await syncBlocks();
    // the server still listed them, but the pending unblock wins and is sent
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/blocks/prov_1",
      expect.objectContaining({ method: "DELETE" }),
      expect.anything(),
    );
    expect(await isUserBlocked("prov_1")).toBe(false);
  });
});

describe("reporting", () => {
  it("reports a saved message by its id", async () => {
    mockFetch.mockResolvedValue({ success: true });
    await reportContent({
      userId: "prov_1",
      reason: "Spam or scam",
      message: { id: "msg_abc", text: "buy now" },
    });
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body).toMatchObject({ target_type: "message", content_id: "msg_abc", reason: "spam" });
  });

  it("reports a message that is only on the phone as the member, with the words attached", async () => {
    mockFetch.mockResolvedValue({ success: true });
    await reportContent({ userId: "prov_1", reason: "Other", message: { id: 12345, text: "rude words" } });
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.target_type).toBe("member");
    expect(body.details).toContain("rude words");
  });
});
