import { describe, expect, it } from "vitest";
import { describeRequest, isDate, isRawDraft, toDraft, type RawDraft } from "./draft";

const clients = [{ id: "c1", name: "ABC Health Plan" }, { id: "c2", name: "Lakeside Hospital" }];
const members = [{ id: "m1", name: "Sam" }];
const raw: RawDraft = {
  title: " Validate claims ", client: "abc health plan", client_said: "ABC", person: "Sam", person_said: "Sam",
  priority: "high", due_date: "2027-01-01", notes: "",
};

describe("AI drafts", () => {
  it("matches names to real records", () => {
    expect(toDraft(raw, clients, members)).toEqual({
      title: "Validate claims", client_id: "c1", assignee_id: "m1", priority: "high", due_date: "2027-01-01", notes: "", questions: [],
    });
  });
  it("leaves unknown names and impossible dates empty and asks", () => {
    const draft = toDraft({ ...raw, client: "Acme", client_said: "Acme", person: null, person_said: "Jo", due_date: "2027-02-30" }, clients, members);
    expect(draft).toMatchObject({ client_id: null, assignee_id: null, due_date: null });
    expect(draft.questions).toHaveLength(3);
  });
  it("does not ask about an owner or date nobody mentioned", () => {
    const draft = toDraft({ ...raw, person: null, person_said: null, due_date: null }, clients, members);
    expect(draft.questions).toEqual([]);
  });
  it("gives the model weekdays that match the calendar", () => {
    const text = describeRequest("x", "2026-12-27", clients, members);
    expect(text).toContain("Sunday 2026-12-27 (today)");
    expect(text).toContain("Friday 2027-01-01");
  });
  it("refuses answers in the wrong shape", () => {
    expect(isRawDraft(raw)).toBe(true);
    for (const bad of [null, "text", {}, { ...raw, priority: "asap" }, { ...raw, client: 3 }]) expect(isRawDraft(bad)).toBe(false);
  });
  it("accepts only real dates", () => {
    expect(["2026-12-27", "2027-02-29", "27/12/2026", null].map(isDate)).toEqual([true, false, false, false]);
  });
});
